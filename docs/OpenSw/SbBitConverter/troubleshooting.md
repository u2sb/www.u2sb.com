---
title: 排障
icon: mdi:lifebuoy
order: 0120
---

# 排障

## 先看症状

| 症状 | 原因 | 动作 |
|---|---|---|
| CS0636 / CS0625 | 缺 `[StructLayout(LayoutKind.Explicit)]` | 补上 |
| 编译通过，成员不存在 | 泛型 / 嵌套 / 非 partial | 改成普通 partial struct |
| 字段读出来是 0 | 字段被跳过（SBBIT0002） | 改成可写定长字段 |
| 帧长多一截 | `char` 当 1 字节用了 | 换 `byte` |
| `AsSpan()` 越界 | `ElementSize` 与元素尺寸不符 | 对齐两者 |
| 传 `true` 后模式不对 | 落到旧 `ToByteArray(bool)` | 传枚举 |
| 低目标上调 `Locker` 的 `Lock` 专有 API 编译不过 | `Locker` 在旧目标是 `object` | 只用 `lock` 语句，或升 net9+ |
| 一直抛 `TypeInitializationException` | `Lazy = false` 且构造失败 | 查第一次构造异常 |

## 编译报 CS0636

`[FieldOffset]` 必须在显式布局里。生成器对结构体容器不补布局：

```csharp
[StructLayout(LayoutKind.Explicit)]
[SbBitConverterStruct]
public partial struct Frame { ... }
```

数组容器由生成器补。自己写了就必须带 `Size`。

## 成员没生成

构建零错误，调用处 CS1061。三种情况：

1. 泛型、嵌套、`file` 局部类型，生成器在命名空间级造了个同名类型（SBBIT0010）
2. 漏 `partial`，一般伴随 CS0260
3. 没有任何 `[FieldOffset]` 字段（SBBIT0003）

打开 `<EmitCompilerGeneratedFiles>true</EmitCompilerGeneratedFiles>`，去 `obj/.../generated/` 看有没有 `.g.cs`，最快。

## 字段总是 0

SBBIT0002。生成器跳过该字段，一个字节都不写。常见：`readonly`、只有 getter、引用类型、`decimal`。

## 长度异常

```
Invalid array length. Expected: 4, Actual: 2
```

缓冲比结构体短。协议层常把“寄存器数”当“字节数”传，一个寄存器 2 字节。

## 奇数长度

`BADC` / `CDAB` 要求偶数长度，否则 `ArgumentException`。`DCBA` / `ABCD` 没限制。

## decimal 解不回来

只支持 `DCBA`。其他模式会把 `flags` / `scale` 打乱。跨端先转定点整数。

## View 崩了

`View` 是 `ref struct`，指向的缓冲失效后不能再用。检查是否跨了 `await`、缓冲是否被池回收、是否在视图外改了容器。

## readonly struct 没有 ReadFromBytes

只生成只读路径。要就地解码，改成可写容器。

## 还是找不到

提 issue 时给三样：`EmitCompilerGeneratedFiles` 生成的 `.g.cs`、结构体声明、完整错误列表。比描述现象有用。
