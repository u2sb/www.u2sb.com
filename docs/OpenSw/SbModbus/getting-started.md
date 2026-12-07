---
title: 快速上手
icon: mdi:rocket-launch-outline
order: 0020
---

# 快速上手

## 装包

```bash
dotnet add package SbModbus
dotnet add package SbModbus.TcpStream
```

串口就把第二个换成 `SbModbus.SerialPortStream`。

## 建立连接

TCP：

```csharp
using System.Net;
using SbModbus.TcpStream;

var transport = new TcpClientTransport
{
    RemoteAddress = IPAddress.Parse("192.168.1.101"),
    RemotePort = 502
};

transport.Init();
if (!await transport.ConnectAsync())
{
    throw new InvalidOperationException("连接失败，原因看日志");
}
```

串口：

```csharp
using System.IO.Ports;
using SbModbus.SerialPortStream;

var transport = new SerialPortTransport
{
    PortName = "COM3",          // Linux: /dev/ttyUSB0
    BaudRate = 9600,
    Parity = Parity.None,
    DataBits = 8,
    StopBits = StopBits.One
};

transport.Init();
if (!await transport.ConnectAsync())
{
    throw new InvalidOperationException($"打开 {transport.PortName} 失败");
}
```

两个点容易踩：

- `Init()` 必须在 `ConnectAsync()` 之前
- `ConnectAsync()` 返回 `bool`，失败不抛异常

## 读

```csharp
using SbModbus.Protocol.Modbus.ModbusClient;

using var client = new ModbusTcpClient(transport) { RetryCount = 3 };

var registers = await client.ReadHoldingRegistersAsync(1, 0, 10);
var coils = await client.ReadCoilsAsync(1, 0, 16);
```

寄存器是大端原始字节，一个寄存器 2 字节：

```csharp
ushort first = (ushort)((registers.Span[0] << 8) | registers.Span[1]);
```

线圈是 `BitMemory`，LSB0，`coils[0]` 就是第一个。

## 写

```csharp
await client.WriteSingleCoilAsync(1, 4, true);
await client.WriteSingleRegisterAsync(1, 0, (ushort)0x1234);
```

`WriteSingleRegisterAsync` 的 `ushort` 重载在 `ct` 前还有 `useBigEndianMode`。传取消令牌用命名参数：

```csharp
await client.WriteSingleRegisterAsync(1, 0, (ushort)0x1234, ct: ct);
```

## 收尾

```csharp
client.Dispose();                 // 只退订协议事件
await transport.DisconnectAsync();
transport.Dispose();
```

客户端不拥有连接。一个传输可以给多个客户端共用，谁创建谁释放。

## 出错了

```csharp
try
{
    await client.ReadHoldingRegistersAsync(1, 0, 10);
}
catch (ModbusException ex) when (ex.ExceptionCode == (ModbusExceptionCode)255)
{
    // 本地错误：超时、CRC、未连接
}
```

`ExceptionCode = 255` 是客户端侧问题，其余是从站返回的异常码。

## 下一步

- [客户端](client.md)：配置、并发、请求复用
- [服务端](server.md)：站号、广播、写处理器
- [协议](protocol.md)：帧和 CRC
- [排障](operations.md)
