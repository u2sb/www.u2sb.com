---
title: 数组容器
icon: mdi:view-array-outline
order: 0060
redirectFrom:
  - /OpenSw/SbModbus/SbBitConverter/Examples/Pmc400Status.html
  - /OpenSw/SbModbus/SbBitConverter/Examples/RT300Setting.html
  - /OpenSw/SbModbus/SbBitConverter/Examples/Unity-Float3.html
---

# 数组容器

定长同类型元素，用 `[SbBitConverterArray]`。生成器把它排成连续内存，编码走批量路径。

## 声明

```csharp
[SbBitConverterArray(typeof(int), 4, BigAndSmallEndianEncodingMode.ABCD)]
public partial struct Int4 { }
```

普通用法不要加字段。生成器只放一个锚点 `_item0`。要重叠视图时见下面的“重叠”一节。

## 成员

| 成员 | 签名 |
|---|---|
| 构造 | `Int4(ReadOnlySpan<byte> data, mode = 特性模式)` |
| 编码 | `byte[] ToByteArray(mode = 特性模式)` |
| 编码到缓冲 | `void WriteTo(Span<byte> span, mode = 特性模式)` |
| 解码 | `void ReadFromBytes(ReadOnlySpan<byte> data, mode = 特性模式)` |
| 长度 | `Length`、`Count` |
| 索引 | `ref int this[int index]` |
| 视图 | `Span<int> AsSpan()` |
| 切片 | `Span<int> Slice(int start, int length)` |

```csharp
var v = default(Int4);
v[0] = 1;
v[1] = 2;
v[2] = 3;
v[3] = 4;

byte[] bytes = v.ToByteArray();
Span<int> native = v.AsSpan();   // 指向容器自身
```

`AsSpan()` 不做字节序转换。它看到的是容器内部的本机布局，`ToByteArray` 才按模式编码。

## 生成出来的布局

```csharp
[StructLayout(LayoutKind.Explicit, Pack = 4, Size = 16)]
partial struct Int4
{
    [FieldOffset(0)] private int _item0;
}
```

`Size` 恒等于 `Length × ElementSize`。总尺寸超过 `Int32` 时生成器报 SBBIT0009，不生成。

## ElementSize

基元类型自动推断。这两种必须手写：

```csharp
[SbBitConverterArray(typeof(NativePoint), 64, ElementSize = 8)]
public partial struct Points { }
```

- 自定义 `struct`：生成器不展开它的布局
- `nint` / `IntPtr` / `UIntPtr`：宽度随平台变，而 `[StructLayout(Size)]` 要求常量

漏写报 SBBIT0006，写错报 SBBIT0007，都不生成。

## 元素类型限制

| 类型 | 结果 |
|---|---|
| unmanaged 值类型 | 可用 |
| `char` / `bool` | 可用，SBBIT0001 提示宽度 |
| `decimal` | 只能 `DCBA`，否则 SBBIT0005 |
| 引用类型 / 可空 / 指针 / `ref struct` | SBBIT0008，不生成 |

`decimal` 的内部布局里有 `flags` 和 `scale`，逐字节翻转得到的是非法位模式，不是“大端小数”。

## 自己写 StructLayout

一般不用。自己写就必须带 `Size`，且等于 `Length × ElementSize`：

```csharp
[StructLayout(LayoutKind.Explicit, Size = 16)]
[SbBitConverterArray(typeof(int), 4)]
public partial struct Quad { }
```

不等就报 SBBIT0012。生成器补发不了，因为类型级特性没法跨分部写。

## 重叠

写了自己的 `StructLayout` 之后，可以挂别名字段：

```csharp
[StructLayout(LayoutKind.Explicit, Size = 8)]
[SbBitConverterArray(typeof(short), 4)]
public partial struct LuLa
{
    [FieldOffset(0)] public int LowWord;
    [FieldOffset(4)] public int HighWord;
}
```

对外仍然是 4 个 `short`。`LowWord` / `HighWord` 只是同一块内存的另一种读法。偏移和总尺寸自己保证，生成器不检查重叠。

## 扩展 API

```csharp
[SbBitConverterArray(typeof(int), 4, GenerateExtendedApi = true)]
public partial struct Int4Ex { }
```

```csharp
if (Int4Ex.View.TryCreate(buffer, out var view))
{
    view.Set(0, 1234);
    int first = view.Get(0);
}
```

数组容器的 `View` 按元素访问，结构体容器的才按字段。见[扩展 API](extended-api.md)。
