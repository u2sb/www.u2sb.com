---
title: 结构体容器
icon: mdi:code-braces
order: 0050
---

# 结构体容器

字段和偏移都已经由协议定死时，用 `[SbBitConverterStruct]`。生成器逐个字段读写，不整体复制。

## 声明

```csharp
[StructLayout(LayoutKind.Explicit)]
[SbBitConverterStruct(BigAndSmallEndianEncodingMode.CDAB)]
public partial struct SensorFrame
{
    [FieldOffset(0)] public short Temperature;
    [FieldOffset(2)] public ushort Humidity;
}
```

四条要求：

| 要求 | 违反的后果 |
|---|---|
| `partial struct` | SBBIT0010，不生成 |
| `[StructLayout(LayoutKind.Explicit)]` | 字段上 CS0636 |
| 至少一个 `[FieldOffset]` | SBBIT0003，什么都不生成 |
| 不与数组特性混用 | SBBIT0011 |

`record struct` 支持；`ref struct`、泛型、嵌套类型不行。

## 哪些字段会被跳过

生成器只处理“尺寸固定且可写”的字段。下面这些会被跳过，报 SBBIT0002：

- 引用类型、数组、`int?`
- 指针、函数指针
- `static`、`const`
- `readonly`
- 只有 getter 的属性
- `decimal`（尺寸不在支持集合）

跳过不是写 0。那一段字节保持原样，解码后字段是默认值。看到 SBBIT0002 就别放着不管。

`char` 和 `bool` 能用，但报 SBBIT0001：C# 的 `char` 是 2 字节，和 C 的 1 字节不是一回事。

自动属性也能用，偏移标在后备字段上：

```csharp
[field: FieldOffset(4)] public int Pressure { get; set; }
```

标在属性本身上无效，生成器只看字段。

## 生成的成员

```csharp
public SensorFrame(ReadOnlySpan<byte> data, BigAndSmallEndianEncodingMode mode = 特性模式);
public byte[] ToByteArray(BigAndSmallEndianEncodingMode mode = 特性模式);
public void WriteTo(Span<byte> span, BigAndSmallEndianEncodingMode mode = 特性模式);
public void ReadFromBytes(ReadOnlySpan<byte> data, BigAndSmallEndianEncodingMode mode = 特性模式);
```

长度检查用 `Unsafe.SizeOf<T>()`，不够抛：

```
Invalid array length. Expected: 4, Actual: 2
```

`ToByteArray` 分配数组；`WriteTo` 不分配。热路径用后者。

`readonly struct` 不生成 `ReadFromBytes`。

## 字段重叠

显式布局天然支持重叠，生成器照 `[FieldOffset]` 原样读写：

```csharp
[StructLayout(LayoutKind.Explicit)]
[SbBitConverterStruct]
public partial struct Word
{
    [FieldOffset(0)] public uint Raw;
    [FieldOffset(0)] public ushort Low;
    [FieldOffset(2)] public ushort High;
}
```

三个字段都参与序列化，编码时后写的覆盖先写的。适合“一个 32 位值拆高低字”，别拿它做别的类型双关。

## 名字冲突

这几个名字生成器要用：`ToByteArray`、`WriteTo`、`ReadFromBytes`。开了扩展 API 还有 `TryRead`、`TryWriteTo`、`ToPooledBytes`、`View`、`ReadOnlyView`。自己再定义就报 SBBIT0014。

## 扩展 API

加 `GenerateExtendedApi = true` 后多出不抛异常和零拷贝入口：

```csharp
if (SensorFrame.View.TryCreate(buffer, out var view))
{
    view.Temperature = 26;
}
```

`View` 是 `ref struct`，不能跨 `await`。细节见[扩展 API](extended-api.md)。
