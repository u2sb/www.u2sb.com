---
title: 安装与生成器
icon: mdi:package-variant
order: 0020
redirectFrom:
  - /OpenSw/SbModbus/SbBitConverter/SourceGenerator/SbModbusStructAttribute.html
  - /OpenSw/SbModbus/SbBitConverter/SourceGenerator/SbModbusArrayAttribute.html
---

# 安装与生成器

## 装包

```bash
dotnet add package SbBitConverter
```

一个包解决。不要找 `Sb.Extensions`，它不是独立包。

## 包里有什么

```
lib/{tfm}/SbBitConverter.dll        特性
lib/{tfm}/Sb.Extensions.dll         运行时（转换、位视图、缓冲、锁）
lib/{tfm}/*.xml                     XML 注释
analyzers/dotnet/roslyn5.12/cs/     生成器，对应 Roslyn ≥ 5.12
analyzers/dotnet/roslyn4.8/cs/      生成器，对应 4.8 – 5.12
analyzers/dotnet/roslyn4.3/cs/      生成器，对应 4.3 – 4.8
build/SbBitConverter.targets        按宿主编译器挑一份
docs/                               随包文档
```

## 为什么有三份生成器

生成器跑在宿主 Roslyn 里，版本不兼容会直接加载失败。所以打包时按 Roslyn 版本拆成三层，`targets` 在读宿主 `Microsoft.Build.Tasks.CodeAnalysis.dll` 的版本后只保留一份。

| 宿主 Roslyn | 使用 |
|---|---|
| ≥ 5.12 | `roslyn5.12` |
| 4.8 – 5.12 | `roslyn4.8` |
| 4.3 – 4.8 | `roslyn4.3` |
| < 4.3 | 全部移除，警告 |

太老的编译器只会得到一条警告：

```
SBBITCONVERTER0001: SbBitConverter 源生成器已被禁用，因为需要 Roslyn 4.3 及以上版本。
```

特性仍然存在，`ToByteArray` 这些成员不会生成，调用处 CS1061。

## 目标框架

| TFM | 备注 |
|---|---|
| `netstandard2.0` | 依赖补齐包最多 |
| `netstandard2.1` | |
| `net6.0` | |
| `net8.0` | `[Singleton]` 的 `Locker` 是 `object` |
| `net10.0` | |
| `net11.0` | |

`net9.0` 是分水岭：往上 `Locker` 是 `System.Threading.Lock`，往下是 `object`。两者都能 `lock`，写业务代码时不用区分。

## 语言版本

基础生成代码是普通 C# 7.3 语法，不依赖 `preview`。开启 `GenerateExtendedApi` 时 View / ReadOnlyView 用了范围运算符（C# 8），对应目标需要语言版本 8 以上。

## 运行时依赖

`CommunityToolkit.HighPerformance` 全目标都需要；`netstandard2.0` 额外带一串 BCL 补齐包，`netstandard2.1` 带 `System.Runtime.CompilerServices.Unsafe`。restore 时自动处理，不用手工装。

## 下一步

装完看[快速上手](quickstart.md)。
