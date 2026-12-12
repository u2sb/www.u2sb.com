---
title: 服务端
icon: mdi:server-network
order: 0040
---

# 服务端

协议服务器和传输服务器分开：前者解析请求、读写数据区；后者监听介质、收帧、按站号路由。

## TCP 从站

```csharp
using System.Net;
using SbModbus.Protocol.Modbus.ModbusServer;
using SbModbus.TcpStream;

var transportServer = new TcpTransportServer(502);
await transportServer.StartAsync();          // 绑定失败抛异常

var server = new ModbusTcpServer();
server.UnitIdentifier.Add(2);                // 默认只有 1

using (var regs = server.HoldingRegisters.Lock())
{
    regs[0] = 100;
    regs[1] = 200;
}

await server.StartAsync(transportServer);
```

串口：

```csharp
var serial = new SerialPortTransport { PortName = "COM3", BaudRate = 9600 };
var transportServer = new SerialPortTransportServer(serial);

await transportServer.StartAsync();

var server = new ModbusRtuServer();
await server.StartAsync(transportServer);
```

## 站号

`UnitIdentifier` 是 `SortedSet<byte>`，默认 `{ 1 }`。`StartAsync` 时一次性注册，启动后再加不生效。

设备发来未注册的站号，服务端静默丢弃，不回异常。现象就是“设备在线，但不回包”。

```csharp
server.UnitIdentifier.Add(1);
server.UnitIdentifier.Add(2);
await server.StartAsync(transportServer);
```

广播地址 0 内部自动注册，不要手工加。

## 广播

- 写功能码：执行，不回帧
- 读功能码：静默忽略

写成功但等不到响应，先确认站号是不是 0。

## 数据区

| 属性 | 类型 | 容量 |
|---|---|---|
| `Coils` | `ModbusCoils` | 65536 位 |
| `DiscreteInputs` | `ModbusCoils` | 65536 位 |
| `HoldingRegisters` | `ModbusRegisters` | 65536 字 |
| `InputRegisters` | `ModbusRegisters` | 65536 字 |

访问都走 `Lock()` + 索引器。业务线程改数据也要拿锁，否则可能读到半边写入的值。

## 写处理器

```csharp
server.AddHandler(new ModbusRegistersWriteHandler(0, 10, args =>
{
    Console.WriteLine($"新值 {args.Data[0]}，旧值 {args.OldData[0]:X2}");
}));
```

处理器在请求线程上同步执行，别做长耗时操作。`Start` / `Count` 是关心的地址区间。

线圈用 `ModbusCoilsWriteHandler`，`OldData` 是 `BitMemory`。不需要的处理器用 `RemoveHandler` 移除。

## 响应字段

`ModbusResponse` 除了数据，还带 `ExceptionCode`、`Message` / `Error`（本地错误时的描述）与 `Status`（`Ready` / `Requesting` / `Success` / `Timeout` / `Exception`）。

## 队列与超时

处理循环只有一个，前面是有界队列，容量 64。满了丢最旧并记 Warning：

```
Modbus server frame queue full (64), dropped oldest unprocessed frame
```

`ResponseTimeoutMs` 默认 5000。单帧处理加写响应超时，就丢弃该响应继续下一帧。防一个假死会话拖垮整个服务。

队列防内存涨，超时防单点卡死，都需要。

## 启动失败的两种语义

- TCP 绑定失败：`StartAsync` 抛异常
- 串口 / 管道：失败只让 `IsListening` 为 `false`，不抛

串口服务端启动后要检查一次 `IsListening`。

## 会话

`Sessions` 是会话快照。TCP / UDP 每连接一个，串口和管道只有一个。

```csharp
transportServer.OnSessionConnected += t => Console.WriteLine($"新会话 {t.Name}");
transportServer.OnSessionDisconnected += t => Console.WriteLine($"断开 {t.Name}");
```

会话断开时半帧丢弃，已入队的完整帧照常处理。

## 释放

先停协议服务器，再停传输服务器。反过来会让协议层在传输关闭后还尝试写响应。传输服务器的 `Dispose` 会连持有的传输一起释放；传输要复用就只 `StopAsync`，最后自己释放。
