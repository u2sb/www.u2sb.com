---
title: 快速上手
icon: mdi:rocket-launch-outline
order: 0030
redirectFrom:
  - /OpenSw/SbModbus/SbBitConverter/BitConverter.html
---

# 快速上手

从空目录到一次完整的编码、解码。

```bash
dotnet new console -n Demo
cd Demo
dotnet add package SbBitConverter
```

## 写一个协议结构体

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

偏移是字节偏移，从 0 开始。模式写在特性参数里，作为默认值。

## 编码

```csharp
var frame = new SensorFrame { Temperature = 25, Humidity = 60 };
byte[] encoded = frame.ToByteArray();

Console.WriteLine(Convert.ToHexString(encoded));
// 0019003C
```

`CDAB` 作用在 2 字节字段上就是大端：25 写成 `00 19`，60 写成 `00 3C`。

## 解码

```csharp
var decoded = new SensorFrame(encoded);
Console.WriteLine($"{decoded.Temperature}, {decoded.Humidity}");
// 25, 60
```

字节不够 4 个，构造器抛 `InvalidArrayLengthException`，消息里带期望长度和实际长度。

## 换字节序

不必改结构体，调用时传模式：

```csharp
int value = 0x12345678;

byte[] big = value.ToByteArray(BigAndSmallEndianEncodingMode.ABCD);    // 12 34 56 78
byte[] little = value.ToByteArray(BigAndSmallEndianEncodingMode.DCBA); // 78 56 34 12

int back = big.AsSpan().ToT<int>(BigAndSmallEndianEncodingMode.ABCD);
```

四种模式的完整字节表在[编码模式](encoding-modes.md)。

## 定长数组

寄存器表这种“同类型、固定个数”的数据，用数组容器：

```csharp
[SbBitConverterArray(typeof(int), 4, BigAndSmallEndianEncodingMode.ABCD)]
public partial struct Int4 { }
```

```csharp
var regs = default(Int4);
regs[0] = 1;
regs[1] = 2;
regs[2] = 3;
regs[3] = 4;

byte[] raw = regs.ToByteArray();
// 00000001 00000002 00000003 00000004
```

`regs.AsSpan()` 拿到 `Span<int>`，指向容器自身内存，不复制。改它就等于改容器。

## 复用缓冲

`ToByteArray` 每次分配一个新数组。高频路径改成写进已有缓冲：

```csharp
Span<byte> buffer = stackalloc byte[16];
regs.WriteTo(buffer);
```

缓冲不够同样抛 `InvalidArrayLengthException`。

## 不抛异常的路径

打开扩展 API：

```csharp
[SbBitConverterArray(typeof(int), 4, GenerateExtendedApi = true)]
public partial struct Int4Ex { }
```

```csharp
if (Int4Ex.TryRead(raw, out var value))
{
    // 长度够才进这里
}
```

还有 `TryWriteTo`、`ToPooledBytes`、零拷贝的 `View`。见[扩展 API](extended-api.md)。

## 下一步

- [结构体容器](struct-container.md)：字段规则、重叠、只读视图
- [数组容器](array-container.md)：单锚点、ElementSize
- [排障](troubleshooting.md)：编译不过、字段读到 0
