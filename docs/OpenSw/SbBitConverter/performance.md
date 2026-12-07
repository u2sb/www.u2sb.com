---
title: 性能实测
icon: mdi:speedometer
order: 0110
---

# 性能实测

环境：i5-12400、32 GB、Windows 10.0.26300、.NET 10.0.15 x64、Workstation GC、Release、单线程。

方法：每个操作跑 100 万或 1000 万次，预热 10%，5 轮取中位数。耗时用 `Stopwatch`，分配用 `GC.GetAllocatedBytesForCurrentThread()`。

## 数字

| 操作 | 次数 | 耗时 | 分配 |
|---|---|---|---|
| 4 字节结构体 `ToByteArray` | 100 万 | 3.5 ns | 32 B |
| 4 字节结构体 `WriteTo` | 1000 万 | 0.9 ns | 0 |
| `new SensorFrame(bytes)` | 1000 万 | 1.6 ns | 0 |
| 16 字节数组容器 `ToByteArray` | 100 万 | 35 ns | 40 B |
| 16 字节数组容器 `WriteTo` | 1000 万 | 1.4 ns | 0 |
| `new Int4(bytes)` | 1000 万 | 7.5 ns | 0 |
| `Int4.AsSpan()` | 1000 万 | 0.5 ns | 0 |
| `int.ToByteArray(ABCD)` | 100 万 | 6 ns | 32 B |
| `span.ToT<int>(ABCD)` | 1000 万 | 2.5 ns | 0 |

分配量和数组头对得上：4 字节数组 32 B，16 字节数组 40 B，都是对象头加负载再对齐。

## 结论

- 编码的瓶颈是 `new byte[]`，不是字节操作。`ToByteArray` 和 `WriteTo` 差 4 到 25 倍。
- 解码不分配，纯栈上构造。
- 热路径用 `WriteTo`，或者用 `View` 直接在缓冲上读写。
- 结构体容器逐字段处理，字段多时比数组容器的批量路径慢，但都远低于一次分配的代价。

## 波动

同机重复跑，单行有 10%–30% 的波动。这张表用来看量级，不要拿去做跨库对比。要认真比，用 BenchmarkDotNet。

## 自己测

```csharp
static (double ns, long bytes) Measure(int n, Action loop)
{
    for (var i = 0; i < n / 10; i++) loop();

    var samples = new double[5];
    long alloc = 0;
    for (var r = 0; r < 5; r++)
    {
        GC.Collect();
        GC.WaitForPendingFinalizers();
        GC.Collect();

        var before = GC.GetAllocatedBytesForCurrentThread();
        var sw = Stopwatch.StartNew();
        for (var i = 0; i < n; i++) loop();
        sw.Stop();

        alloc = GC.GetAllocatedBytesForCurrentThread() - before;
        samples[r] = sw.Elapsed.TotalMilliseconds * 1_000_000 / n;
    }

    Array.Sort(samples);
    return (samples[2], alloc / n);
}
```

被测对象用[快速上手](quickstart.md)里的两个容器。编译加 `-c Release`。

没覆盖：多线程争用、Native AOT、ARM64、环形缓冲和 `AsyncLock` 的开销。
