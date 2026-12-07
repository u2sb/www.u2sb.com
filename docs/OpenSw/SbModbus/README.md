---
title: 沙比 Modbus
icon: mdi:lan-connect
order: 0010
dir:
  order: 0010
---

# 沙比 Modbus

Modbus 帧的构造、校验和请求-响应配对。TCP、串口、管道各自成包，协议层只认传输接口。

[NuGet](https://www.nuget.org/packages/SbModbus/)

## 装什么

```bash
dotnet add package SbModbus
dotnet add package SbModbus.TcpStream          # 以太网
dotnet add package SbModbus.SerialPortStream   # 串口
dotnet add package SbModbus.PipeStream         # 命名管道 / 匿名管道
```

主包加至少一个传输包。四个包必须同版本，混版本能编译，运行时报 `TypeLoadException`。

## 三十秒示例

```csharp
using System.Net;
using SbModbus.Protocol.Modbus.ModbusClient;
using SbModbus.TcpStream;

var transport = new TcpClientTransport
{
    RemoteAddress = IPAddress.Parse("192.168.1.101"),
    RemotePort = 502
};

transport.Init();                     // 先 Init
if (!await transport.ConnectAsync())   // 失败返回 false，不抛
{
    throw new InvalidOperationException("连接失败");
}

using var client = new ModbusTcpClient(transport) { RetryCount = 3 };

var registers = await client.ReadHoldingRegistersAsync(1, 0, 10);  // 大端字节
var coils = await client.ReadCoilsAsync(1, 0, 16);                 // BitMemory
await client.WriteSingleRegisterAsync(1, 0, (ushort)0x1234);
```

## 支持范围

| 组合 | 传输 | 客户端 |
|---|---|---|
| Modbus RTU | 串口 | `ModbusRtuClient` |
| RTU over TCP | TCP | `ModbusRtuClient` |
| Modbus TCP | TCP | `ModbusTcpClient` |

| 功能码 | 客户端 | 服务端 |
|---|---|---|
| 01 / 02 / 03 / 04 / 05 / 06 / 15 / 16 | 有 | 有 |
| 07 / 20 / 21 / 22 / 23 / 24 | 仅枚举 | 回 `IllegalFunction` |

不支持 Modbus ASCII。

## 包

| 包 | 内容 |
|---|---|
| `SbModbus` | 协议、`ITransport` 抽象 |
| `SbModbus.TcpStream` | TCP / UDP / UDS |
| `SbModbus.SerialPortStream` | 串口 |
| `SbModbus.PipeStream` | 命名管道、匿名管道 |

`SbModbus.Tool` 是调试助手，源码在仓库里，不随包发布。

## 目标框架

主包 `netstandard2.0` / `netstandard2.1` / `net6.0` / `net8.0` / `net10.0` / `net11.0`，传输包多一个 `net462`。

## 性能

8 字节 RTU 请求帧解析 85 ns，CRC16 计算 3.4 ns，均不分配。链路才是瓶颈：9600 波特率下一帧光传输就 8 ms 以上。数字和方法见[性能](performance.md)。

## 文档

- [快速上手](getting-started.md)
- [客户端](client.md) / [服务端](server.md) / [监听](monitor.md)
- [协议](protocol.md) / [传输](transports.md)
- [配置与排障](operations.md) / [调试助手](tool.md)

## 状态

仍在开发，接口可能调整。1.x 的 `IModbusStream` 体系已经换成 `ITransport`，同步方法删掉了，具体实现拆成三个传输包。
