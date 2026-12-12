---
title: 配置与排障
icon: mdi:wrench-outline
order: 0080
---

# 配置与排障

## 版本必须一致

`SbModbus` 和三个传输包同版本。主库通过 `InternalsVisibleTo` 把内部类型暴露给传输包，是二进制耦合；NuGet 的依赖是 `>=`，拦不住混用。

混版本的典型现象：编译通过，运行时 `TypeLoadException`。

## 配置总表

客户端：

| 属性 | 默认 |
|---|---|
| `RetryCount` | 3 |
| `RetryOnCrcError` | `false` |
| `ReadTimeout` | 2000 ms |
| `WriteTimeout` | 2000 ms |
| `DiffSidIntervalTime` | 0 |

传输（TCP 客户端）：`ConnectTimeoutMs` 3000、`WriteTimeoutMs` 30000、`ReceiveCapacity` 64 KB、`BufferSize` 8192、`NoDelay` / `KeepAlive` 均开。

服务端：`ResponseTimeoutMs` 5000，帧队列 64，`UnitIdentifier` 默认 `{ 1 }`。

监听：`PendingRequestTtlMs` 500，`UseLengthHint` 开。

## 日志

默认空操作。接 Microsoft.Extensions.Logging：

```csharp
using var factory = LoggerFactory.Create(b => b.AddConsole());
SbLogger.Instance.Initialize(factory.CreateLogger("SbModbus"));
```

三个传输包共用同一个 `SbLogger`。初始化之前的日志会丢。

排障时开 `Debug`，能看到帧十六进制、重试、超时、队列丢弃、会话变化。

## 常见故障

### 连不上

`ConnectAsync` 返回 `false`，不抛。先看返回值，再查地址、端口、防火墙、串口占用、线序。

`ArgumentNullException` 通常是 `RemoteAddress` / `SocketPath` / `PipeName` 没赋值。

### Not Connected

传输没连上就发请求。每步都判断 `ConnectAsync` 的返回值。

### 超时

```
Timeout occurred after 2000 milliseconds
```

两种来源：设备没回，或者等传输锁超时。多客户端共用一个传输时，后者很常见。

`ReadTimeout` 同时约束等锁时间，调大或减少并发客户端。

### 从站在线但不回包

站号没注册。`UnitIdentifier` 在 `StartAsync` 时快照，之后再加无效。未注册的站号静默丢弃。

### 广播写没响应

广播（0）只对写功能码执行，且按协议不回帧。要确认结果，写完后单独读一次。

### 偶发 CRC 错

先查终端电阻、接地、波特率、线长。软件补偿：

```csharp
var client = new ModbusRtuClient(transport) { RetryOnCrcError = true, RetryCount = 3 };
```

协议异常不会因此重试。

### 突发流量下超时

服务端队列 64，满了丢最旧。日志里搜 `frame queue full`。有这条说明处理不过来，查写处理器是否阻塞。

### 帧解析不出来

未知功能码默认按 6 字节成帧并回 `IllegalFunction`。设备不标准时可以开：

```csharp
FrameParser.ResyncUnknownFunctionCodes = true;
```

这是进程级静态开关，影响所有客户端。

配套的姊妹开关是 `ProtocolFrameValidation.Strict`：默认对 CRC 错、TCP 协议标识非法、byteCount 不匹配只警告并跳帧；置 `true` 后改为抛协议异常。严格模式适合在测试里把坏帧暴露出来，现场长期跑别开。

## 最小配置

```csharp
var transport = new TcpClientTransport
{
    RemoteAddress = IPAddress.Parse("192.168.1.101"),
    RemotePort = 502,
    ReadTimeout = 1000,
    WriteTimeout = 1000
};

transport.Init();
if (!await transport.ConnectAsync(ct))
{
    return;
}

using var client = new ModbusTcpClient(transport) { RetryCount = 2, ReadTimeout = 1000 };
```
