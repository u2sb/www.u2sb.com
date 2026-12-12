---
title: 传输层
icon: mdi:swap-horizontal-circle-outline
order: 0070
---

# 传输层

协议层不关心介质，只认 `ITransport`。

## 三个接口

| 接口 | 管什么 | 成员 |
|---|---|---|
| `ITransportConnection` | 生命周期 | `Init`、`ConnectAsync`、`DisconnectAsync`、`ReconnectAsync`、`IsConnected`、`Name` |
| `ITransportIO` | 收发 | `OnDataReceived`、`OnDataSent`、`ReadAsync`、`WriteAsync` |
| `ITransport` | 事务锁 + 接收环 | `LockAsync`、`OpenReader`、`State`、`BufferedBytes`、`OnStateChanged` |

```csharp
transport.Init();
if (!await transport.ConnectAsync(ct))
{
    // 返回 false，不抛
}
```

## 接收模型

字节先进环形缓冲，协议层主动取，没有回调直接处理的路径。

```csharp
using (var lt = await transport.LockAsync(ct))
{
    var read = await lt.ReadAsync(buffer, ct);
}
```

锁句柄只实现 `IDisposable`，用 `using`，不要 `await using`。

或者用读取器：

```csharp
using var reader = transport.OpenReader();
var window = await reader.PeekAsync(4096, ct);
int consumed = Parse(window);
reader.Advance(consumed);
```

规则：

- 同一时刻只允许一个读取者，`OpenReader` 和 `ReadAsync` 不能混用
- `PeekAsync` 的视图只保证到下一次写入提交前
- 环里有半帧时 `PeekAsync` 立即返回同一段窗口，解析 0 字节后要 `WaitForDataAsync`，否则空转
- 写满覆盖最旧；容量默认 64 KB，连接后改会抛异常

## 状态与重连

`Disconnected` → `Connecting` → `Connected` → `Disconnecting`。状态变化经 `OnStateChanged` 事件广播，`BufferedBytes` 随时可查当前环内字节数。

`ReconnectAsync()` 有单飞仲裁，并发调用只执行一次。`ConnectAsync` / `DisconnectAsync` 没有，会先作废在飞的重连再直接执行。

要自动重连就统一走 `ReconnectAsync`。

## 介质

### TCP

```csharp
var transport = new TcpClientTransport
{
    RemoteAddress = IPAddress.Parse("192.168.1.101"),
    RemotePort = 502
};
transport.Init();
```

`Options` 在 `Init()` 前改：

| 属性 | 默认 |
|---|---|
| `ConnectTimeoutMs` | 3000 |
| `WriteTimeoutMs` | 30000 |
| `IdleTimeoutMs` | 0 |
| `NoDelay` / `KeepAlive` | `true` / `true` |
| `KeepAliveTime` / `Interval` / `Probes` | 30 / 10 / 3 |
| `ReceiveCapacity` | 64 KB |
| `BufferSize` | 8192 |

### UDP

`UdpClientTransport`，无连接语义，适合广播采集，不适合严格顺序的寄存器读写。

### UDS

`UdsClientTransport`，`SocketPath` 指 socket 文件。`net462` / `netstandard2.0` 上是存根，`Init()` 即抛 `PlatformNotSupportedException`。

### 串口

```csharp
var transport = new SerialPortTransport
{
    PortName = "COM3",
    BaudRate = 9600,
    Parity = Parity.None,
    DataBits = 8,
    StopBits = StopBits.One
};
```

还有 `Handshake`、`DtrEnable`、`RtsEnable`、`BreakState`。超时小于等于 0 表示不限。写失败进入故障态，继续写抛 `InvalidOperationException`。

### 管道

| 类型 | 用途 |
|---|---|
| `NamedPipeClientTransport` | 连命名管道 |
| `NamedPipeServerTransport` | 建命名管道服务端 |
| `AnonymousPipeTransport` | 匿名管道 |

匿名管道流关闭后不能重连；`FromConsole()` 在标准流未重定向时抛异常。

## 服务端

| 类型 | 说明 |
|---|---|
| `TcpTransportServer` | TCP 监听 + 帧路由 |
| `UdpTransportServer` | UDP 同上 |
| `UdsTransportServer` | UDS 同上，旧 TFM 直接抛 |
| `SerialPortTransportServer` | 串口 + RTU 解析 |
| `TcpClientTransportServer` / `UdpClientTransportServer` | 作为从站主动连出去，接网关用 |

只要原始连接、不要 Modbus 解析时用 `TcpSessionServer` / `UdpSessionServer`。

## 参数没赋值的表现

TCP / UDP / UDS 的 `Init()` 在必填地址为空时静默返回，`ConnectAsync()` 才抛 `ArgumentNullException`。

命名管道反过来，`Init()` 直接抛。

看到 `ArgumentNullException` 先查 `RemoteAddress`、`SocketPath`、`PipeName`。
