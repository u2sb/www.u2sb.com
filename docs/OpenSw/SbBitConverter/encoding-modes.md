---
title: 编码模式
icon: mdi:swap-horizontal-bold
order: 0040
---

# 编码模式

四种模式，决定一个值按什么顺序落进内存。低地址在前。

## 4 字节值

以 `int 0x12345678` 为例：

| 模式 | 字节 | 解释 |
|---|---|---|
| `DCBA` | `78 56 34 12` | 小端 |
| `ABCD` | `12 34 56 78` | 大端 |
| `BADC` | `34 12 78 56` | 每个 2 字节单元内部对调 |
| `CDAB` | `56 78 12 34` | 2 字节单元之间对调 |

## 2 字节值

`short` / `ushort` 只有一个单元，`BADC` 和 `CDAB` 退化成：

| 模式 | `0x0019` |
|---|---|
| `DCBA` | `19 00` |
| `ABCD` | `00 19` |
| `BADC` | `19 00` |
| `CDAB` | `00 19` |

做 Modbus 寄存器时记住这一行：`CDAB` 等价大端，`BADC` 等价小端。两者名字容易记反。

## 默认值

`[SbBitConverterStruct]` 和 `[SbBitConverterArray]` 的 `mode` 参数默认 `DCBA`。

每次调用都能覆盖：

```csharp
frame.ToByteArray();                                  // 用特性上的
frame.ToByteArray(BigAndSmallEndianEncodingMode.ABCD); // 这次用大端
new SensorFrame(bytes, BigAndSmallEndianEncodingMode.ABCD);
frame.WriteTo(span, BigAndSmallEndianEncodingMode.ABCD);
```

## 原地转换的前提

`span.ApplyEndianness(mode)` 是原地变换，它假设缓冲区当前是**本机字节序**：

```csharp
Span<byte> native = stackalloc byte[4];
MemoryMarshal.Write(native, 0x12345678);
native.ApplyEndianness(BigAndSmallEndianEncodingMode.ABCD);   // 转成目标模式
```

把已经是目标模式的数据再喂进去，结果没有意义。只读解释用 `ToT<T>(mode)`，它不要求本机序。

`ToByteArray` / `WriteTo` / `ReadFromBytes` 不受主机字节序影响，同一份代码在 x64 和 ARM64 上产出一样。

## 长度限制

`BADC` / `CDAB` 按 2 字节单元切，缓冲区长度必须是偶数：

```csharp
Span<byte> odd = stackalloc byte[3];
odd.ApplyEndianness(BigAndSmallEndianEncodingMode.CDAB);  // ArgumentException
```

`DCBA` / `ABCD` 是恒等或整段翻转，任意长度都行。

批量接口 `ApplyEndiannessPerElement` 再细一层：

| elementSize | 行为 |
|---|---|
| 1 | 恒等，直接返回 |
| 3、5、7… | `ArgumentException` |
| 偶数 | 逐元素转换 |

## 怎么选

| 场景 | 模式 |
|---|---|
| 和本机内存布局一致 | `DCBA` |
| 网络序、协议文档写大端 | `ABCD` |
| 32 位值拆两个寄存器，低字在前 | 通常是 `CDAB` |
| 32 位值拆两个寄存器，高字在前 | 通常是 `BADC` |

设备手册的措辞千奇百怪，“低字在前”“字内大端”混着写。抓一帧真实数据，对着表反推，比读手册快。
