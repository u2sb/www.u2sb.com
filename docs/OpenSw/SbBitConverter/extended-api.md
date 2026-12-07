---
title: 扩展 API
icon: mdi:code-tags
order: 0070
---

# 扩展 API

默认只生成四个核心成员。要池化、要不抛异常、要零拷贝视图，在特性上打开：

```csharp
[SbBitConverterStruct(GenerateExtendedApi = true)]
[StructLayout(LayoutKind.Explicit)]
public partial struct Header { ... }
```

打开后追加 `TryRead`、`TryWriteTo`、`ToPooledBytes`、`View`、`ReadOnlyView`，核心成员不变。

## 不抛异常

```csharp
if (Header.TryRead(data, out var header))
{
    // 长度够
}
```

`TryRead` 是静态方法，长度不足返回 `false`。`TryWriteTo` 是实例方法，目标缓冲不足返回 `false`。两者都只判长度，不校验协议内容。

## 池化

```csharp
using var pooled = frame.ToPooledBytes();
ReadOnlySpan<byte> bytes = pooled;

Console.WriteLine(pooled.Length);
```

几个细节：

- `Length` 是有效负载长度，池给的数组通常更长
- 重复 Dispose、并发 Dispose 都只归还一次
- 默认不清零；敏感数据设 `ClearOnDispose = true`
- 释放后访问 `Span` 抛 `ObjectDisposedException`

## 零拷贝视图

结构体容器按字段：

```csharp
if (SensorFrame.View.TryCreate(buffer, out var view))
{
    view.Temperature = 26;
    short t = view.Temperature;
}
```

`View` 是嵌套 `ref struct`，不是方法。创建只有两条路：

```csharp
static bool TryCreate(Span<byte> buffer, out View view);
static bool TryCreate(Span<byte> buffer, BigAndSmallEndianEncodingMode mode, out View view);
```

不传模式就用特性上的默认值。`ReadOnlyView` 只有 getter。

数组容器按元素：

```csharp
if (Int4.View.TryCreate(buffer, out var view))
{
    view.Set(0, 1234);
    int first = view.Get(0);

    Span<int> native = view.AsNativeSpan();
    view.CopyTo(destination);
    view.CopyFrom(source);
}
```

`AsNativeSpan()` 是重解释，只有“默认模式 + 小端机器”时才正确。其他模式用 `Get` / `Set`。

`CopyTo` 把视图缓冲按模式解码到目标；`CopyFrom` 把本机布局的源编码进视图缓冲。

## 生命周期

`View` / `ReadOnlyView` 都是 `ref struct`：

- 不能存字段
- 不能跨 `await`
- 不能装箱
- 底层缓冲失效后不能再用

要跨异步，用容器本身或 `ToPooledBytes()`。

## 名字冲突

打开后这些名字归生成器：`TryRead`、`TryWriteTo`、`ToPooledBytes`、`View`、`ReadOnlyView`。重名报 SBBIT0014。
