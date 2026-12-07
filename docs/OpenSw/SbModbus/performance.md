---
title: 性能实测
icon: mdi:speedometer
order: 0090
---

# 性能实测

环境：i5-12400、Windows 10.0.26300、.NET 10.0.15 x64、Release、单线程。

方法：100 万 / 1000 万次循环，预热 10%，5 轮取中位数。耗时用 `Stopwatch`，分配用 `GC.GetAllocatedBytesForCurrentThread()`。

## 数字

| 操作 | 次数 | 耗时 | 分配 |
|---|---|---|---|
| 解析 8 字节 RTU 请求帧 | 100 万 | 85 ns | 0 |
| CRC16，8 字节 | 1000 万 | 3.4 ns | 0 |

被测帧：

```
01 03 00 00 00 01 84 0A
```

解析不分配，`ModbusFrameMessage` 是 struct，数据域引用原缓冲。

## 和链路比

9600 波特率、8N1，一个字节约 1.04 ms。8 字节光传输就超过 8 ms，85 ns 的解析可以忽略。

百兆以太网一次往返通常 0.1–1 ms，帧处理同样不是瓶颈。

要提速，方向是：

- 合并读取，一次读满 125 个寄存器
- 提高波特率
- 缩短 `ReadTimeout`，让故障快速暴露
- 别在同一传输上堆太多客户端

## 复现

```csharp
using System.Diagnostics;
using SbModbus.Protocol.Modbus;

var frame = Convert.FromHexString("010300000001840A");

for (var i = 0; i < 100_000; i++)
{
    ReadOnlySpan<byte> warm = frame;
    FrameParser.TryParseRtu(null!, ref warm, out _);
}

var samples = new double[5];
for (var r = 0; r < 5; r++)
{
    GC.Collect();
    var sw = Stopwatch.StartNew();
    for (var i = 0; i < 1_000_000; i++)
    {
        ReadOnlySpan<byte> span = frame;
        FrameParser.TryParseRtu(null!, ref span, out _);
    }

    sw.Stop();
    samples[r] = sw.Elapsed.TotalMilliseconds;
}

Array.Sort(samples);
Console.WriteLine($"{samples[2]:F2} ms / 1M 次");
```

`session` 传 `null` 只做解析。实际交换里传会话传输。

没测：真实串口/网络吞吐、并发锁竞争、满队列下的服务端表现。
