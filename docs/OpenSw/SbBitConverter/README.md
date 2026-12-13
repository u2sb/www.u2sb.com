---
title: 沙比 BitConverter
icon: mdi:swap-horizontal
order: 0010
dir:
  order: 0020
redirectFrom:
  - /OpenSw/SbModbus/SbBitConverter/README.html
---

# 沙比 BitConverter

把 C# 的 struct 按你指定的字节序写出去、读回来。特性标一次，剩下由源生成器在编译期补齐，运行时不碰反射。

独立包，和 Modbus 没有依赖关系。

## 装包

```bash
dotnet add package SbBitConverter
```

`Sb.Extensions` 已经打进这个包，不要再单独装。

## 一个能跑的片段

```csharp
using System.Runtime.InteropServices;
using Sb.Extensions.System;
using SbBitConverter.Attributes;

[SbBitConverterStruct(BigAndSmallEndianEncodingMode.CDAB)]
[StructLayout(LayoutKind.Explicit)]
public partial struct SensorFrame
{
    [FieldOffset(0)] public short Temperature;
    [FieldOffset(2)] public ushort Humidity;
}
```

```csharp
var frame = new SensorFrame { Temperature = 25, Humidity = 60 };

byte[] bytes = frame.ToByteArray();   // 00 19 00 3C
var back = new SensorFrame(bytes);

Console.WriteLine($"{back.Temperature} {back.Humidity}");   // 25 60
```

三个条件同时成立才行：`partial struct`、显式布局、字段带 `[FieldOffset]`。缺显式布局会在字段上报 CS0636。

## 能做什么

| 需求 | 入口 |
|---|---|
| 协议字段表 → 结构体 | `[SbBitConverterStruct]` |
| 定长数组、寄存器表 | `[SbBitConverterArray]` |
| 基元值转字节 | `ToByteArray` / `ToT<T>` |
| 位、线圈 | `BitSpan` / `BitMemory` |
| 环形缓冲 | `SpscRingBuffer<T>` 及一组外壳 |
| 单例与锁 | `[Singleton]`、`AsyncLock` |

## 适用范围

- 目标框架：`netstandard2.0`、`netstandard2.1`、`net6.0`、`net8.0`、`net10.0`、`net11.0`
- 生成器要求宿主 Roslyn ≥ 4.3；低于这个版本构建会报 `SBBITCONVERTER0001`
- 生成的代码按 C# 7.3 语法输出，项目不用开 `preview`；开启 `GenerateExtendedApi` 时 View / ReadOnlyView 用了 C# 8 范围语法

## 性能

i5-12400、.NET 10、Release、单线程：4 字节结构体编码约 4 ns（分配 32 B），写进已有缓冲不到 1 ns，解码约 1.6 ns。16 字节数组容器编码约 35 ns。详见[性能实测](performance.md)。

## 从这里开始

- [安装与生成器](install.md)
- [快速上手](quickstart.md)
- [编码模式](encoding-modes.md)
- [结构体容器](struct-container.md) / [数组容器](array-container.md)
- [扩展 API](extended-api.md) / [单例](singleton.md)
- [缓冲与线程](buffers-threading.md)
- [API 与诊断](reference.md)
- [性能实测](performance.md) / [排障](troubleshooting.md) / [迁移](migration.md)
- 实战示例：[Pmc400 状态帧](pmc400-status.md) / [RT300 电源设置](rt300-setting.md) / [Unity Float3](unity-float3.md)
