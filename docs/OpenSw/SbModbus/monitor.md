---
title: 监听总线
icon: mdi:ear-hearing
order: 0050
---

# 监听总线

`ModbusRtuClient` 能旁听整条 485 总线。自己不发请求，只解析其他主站和设备之间的帧。抓第三方设备、分析现场故障时用。

```csharp
using var client = new ModbusRtuClient(transport);

client.OnFrameObserved += (sender, frame) =>
{
    Console.WriteLine($"{frame.SlaveId} FC{frame.FunctionCode:X2} {(frame.Status == ModbusResponse.ResponseStatus.Requesting ? "请求" : "响应")}");
};

client.StartMonitor();
```

`StartMonitor()` 无参数，传输已经在构造时给过。

## 回调与 Channel

```csharp
client.OnRequestObserved += (s, r) => { };
client.OnResponseObserved += (s, r) => { };
client.OnFrameObserved += (s, r) => { };
```

或者用 Channel：

```csharp
client.StartMonitor();

await foreach (var frame in client.ObservedFrames!.ReadAllAsync(ct))
{
    Console.WriteLine(Convert.ToHexString(frame.Data));
}
```

回调由后台分发循环串行执行，不在接收线程上。要异步处理就写进 Channel 自己消费。Channel 无界，长期不消费会涨内存。

## 过滤

```csharp
client.StationFilter = r => r.SlaveId is 1 or 2;
```

过滤在解析之后、入队之前，被过滤的帧不进回调也不进 Channel。

## 方向判断

总线上没有方向标记，只能推测：

- 功能码最高位置位 → 异常响应
- 读功能码带字节数字段 → 像响应
- 和最近请求配对，`PendingRequestTtlMs` 内有效

| 属性 | 默认 | 作用 |
|---|---|---|
| `PendingRequestTtlMs` | 500 | 请求配对有效期 |
| `UseLengthHint` | `true` | 用字节数辅助识别响应 |

设备不按标准来的时候方向可能判错，调这两个开关。

## 限制

- 只有 `ModbusRtuClient` 支持监听，TCP 点对点不需要
- 总线得有正常的请求-响应流，全是自发帧时配不准
- 监听不参与请求锁，不影响正常客户端

## 停止

```csharp
client.StopMonitor();
client.Dispose();
await transport.DisconnectAsync();
```

顺序不能反。`Dispose` 不会调用 `StopMonitor`，先释放会把订阅留在传输上。

`StopMonitor` 会完成 Channel，正在 `await foreach` 的消费者正常退出。之后 `ObservedFrames` 为 `null`。
