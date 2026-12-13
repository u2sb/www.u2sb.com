---
title: 缓冲与线程
icon: mdi:memory
order: 0090
---

# 缓冲与线程

## 位视图

`byte` 下面还有位。`BitSpan` 给 `Span<byte>` 加一层位索引，`BitMemory` 换成 `Memory<byte>`，可以跨 `await`。

```csharp
Span<byte> buffer = stackalloc byte[4];
BitSpan bits = buffer.AsBitSpan();

bits[3] = true;
bits.SetAll(false);

uint value = bits.GetUInt32(0, 16, BitOrder.Lsb0);
```

| 类型 | 底层 | 跨 `await` |
|---|---|---|
| `BitSpan` | `Span<byte>` | 否 |
| `ReadOnlyBitSpan` | `ReadOnlySpan<byte>` | 否 |
| `BitMemory` | `Memory<byte>` | 是 |

索引固定 LSB0。`BitOrder` 只影响 `GetUInt32` 这种跨字节组装数值的调用。

## 环形缓冲

核心是 `SpscRingBuffer<T>`：单生产者、无锁、定容、写满覆盖最旧。读端是只读快照语义，多个线程可以同时 `Peek` 观察；推进消费（`Advance`）的仍要单线程，多个消费线程得在外部协调。

其余类型是不同外壳：

| 类型 | 线程安全 | 场景 |
|---|---|---|
| `SpscRingBuffer<T>` | 单写多读，消费单线程 | 采集线程写，多线程观察，单线程消费 |
| `FixedSizeRingBuffer<T>` | 否 | 单线程，要 `IReadOnlyList<T>` |
| `ConcurrentFixedSizeRingBuffer<T>` | `SpinLock` | 多线程，竞争不激烈 |
| `AsyncFixedSizeRingBuffer<T>` | 异步锁 | 读写都要 `await` |

`FixedSizeRingBuffer<byte>` 有 `ReadFromStream` / `WriteToStream` 扩展，其他元素类型没有。

读出来是两段式视图（`RingBufferSpan<T>` / `RingBufferMemory<T>`），环回绕时内存不连续。`RingBufferMemory<T>` 能转 `ReadOnlySequence<T>`。

写满直接丢旧数据，不阻塞生产者。要背压得在外层做。

## 池化

```csharp
using var pooled = frame.ToPooledBytes();
Consume(pooled.Span);

using var writer = new PooledBufferWriter(256);
writer.Write(...);
```

- `SbArrayPool`：数组池，归还时可清零
- `PooledBytes`：租借句柄，重复释放安全
- `PooledBufferWriter`：池化 `IBufferWriter<byte>`

池化省分配，不省拷贝。`ToPooledBytes` 仍然完整编码一次。

## AsyncLock

```csharp
private readonly AsyncLock _lock = new();

await using (await _lock.LockAsync(ct))
{
    // 临界区
}
```

- 可重入
- 释放必须 LIFO
- 每次获取一次装箱分配
- 无竞争时比 `SemaphoreSlim` 轻，但不是零成本

## ReaderWriterLockSlim

```csharp
using (_rw.EnterReadLockScope())
{
    // 读
}

using (_rw.EnterWriteLockScope())
{
    // 写
}
```

`EnterReadLockScope()` / `EnterWriteLockScope()` / `EnterUpgradeableReadLockScope()` 三个作用域，语义和 BCL 一致，另有对应的 `TryEnter...` 变体。

## 怎么选

| 场景 | 选择 |
|---|---|
| 单写多读（消费单线程），覆盖最旧 | `SpscRingBuffer<T>` |
| 单线程按索引访问 | `FixedSizeRingBuffer<T>` |
| 多线程短临界区 | `lock`；单例里用 `Locker` |
| 临界区里有 `await` | `AsyncLock` |
| 读多写少 | `ReaderWriterLockSlim` 扩展 |
| 高频编码 | `WriteTo` + 复用缓冲 |

`BitSpan` / `ReadOnlyBitSpan` 是 `ref struct`，不跨线程。`BitMemory` 能传，但并发写同一块内存仍要自己加锁。
