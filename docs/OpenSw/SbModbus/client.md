---
title: 客户端
icon: mdi:download-network-outline
order: 0030
---

# 客户端

## 三种组合

| 组合 | 传输 | 客户端类 |
|---|---|---|
| Modbus RTU | `SerialPortTransport` | `ModbusRtuClient` |
| RTU over TCP | `TcpClientTransport` | `ModbusRtuClient` |
| Modbus TCP | `TcpClientTransport` | `ModbusTcpClient` |

一个传输可以挂多个客户端。客户端 `Dispose` 只退订事件，不断开连接。

## 读写

```csharp
BitMemory coils = await client.ReadCoilsAsync(1, 0, 16);                     // FC01
BitMemory inputs = await client.ReadDiscreteInputsAsync(1, 0, 16);          // FC02
ReadOnlyMemory<byte> regs = await client.ReadHoldingRegistersAsync(1, 0, 10); // FC03
ReadOnlyMemory<byte> ins = await client.ReadInputRegistersAsync(1, 0, 10);    // FC04
```

线圈返回位视图，寄存器返回大端字节。写：

```csharp
await client.WriteSingleCoilAsync(1, 4, true);                       // FC05
await client.WriteSingleRegisterAsync(1, 0, (ushort)0x1234);         // FC06
await client.WriteMultipleCoilsAsync(1, 0, 16, packedBytes);         // FC15
await client.WriteMultipleRegistersAsync(1, 0, registerBytes);       // FC16
```

FC15 的 `packedBytes` 是 LSB0 打包后的字节，16 个线圈 2 字节。数量、字节数、地址要对上。

`WriteMultipleRegistersAsync` 还有泛型重载，按 `SbBitConverter` 默认模式编码。设备要别的字节序时自己先编码。

## 参数顺序的坑

```csharp
ValueTask WriteSingleRegisterAsync(int unitIdentifier, int startingAddress, ushort value,
    bool useBigEndianMode = true, CancellationToken ct = default);
```

`ct` 前面有 `useBigEndianMode`。写成 `(1, 0, 0x1234, ct)` 会去匹配字节重载，编译不过。用 `ct: ct` 命名参数。`WriteMultipleRegistersAsync<T>` 同理。

## 配置

| 属性 | 默认 | 说明 |
|---|---|---|
| `RetryCount` | 3 | 总尝试次数，含首次；0 或负数按 1 |
| `RetryOnCrcError` | `false` | CRC 错重发，仅 RTU 有效 |
| `ReadTimeout` | 2000 ms | 等响应 + 等锁；0 不限 |
| `WriteTimeout` | 2000 ms | 单次发送 |
| `DiffSidIntervalTime` | 0 | 同一客户端多站号轮询的最小间隔 |

超时在构造客户端时从传输复制一次。之后改传输属性不影响已建客户端。

## 并发

每次交换都会拿传输锁。同一个传输上，不管多少客户端、多少线程，同一时刻只有一个请求在飞。

- 多客户端共享 485 总线：靠轮询，不靠并行
- 同客户端多线程：也会排队
- 等锁时间计入 `ReadTimeout`，请求多、超时短时后来者可能还没发就超时

## 请求复用

轮询同一地址时，`ModbusRequest` 可以建一次反复发：

```csharp
var request = ModbusRequest.CreateReadHoldingRegisters(0, 10, slaveId: 1);

while (!ct.IsCancellationRequested)
{
    await using (var locked = await request.LockAsync(ct))
    {
        ModbusResponse response = await locked.SendAsync(client, ct);
        if (response.IsSucceed)
        {
            Consume(response.Data);
        }
    }

    await Task.Delay(100, ct);
}
```

每次发送都会重新校验、重置响应缓冲。省的是对象分配，不是校验。

响应字段：`Status`、`Data`、`ReceivedQuantity`、`ReceivedByteCount`、`ExceptionCode`、`IsSucceed`、`IsBreakdown`。

## 错误

- `Not Connected`：传输没连上
- `Timeout occurred after 2000 milliseconds`：等响应超时
- `Retry more than 3 times`：重试耗尽

`ExceptionCode = 255` 表示本地错误。`IsRetryable` 区分链路噪声和协议异常。要原始帧字节，用传输层的 `OnDataReceived` / `OnDataSent` 事件。

协议异常（非法地址、设备故障）从不重试，`RetryOnCrcError` 也管不到它们。

## 事件

协议层帧事件：`OnFrameReceived` / `OnFrameReceivedAsync`、`OnFrameSent` / `OnFrameSentAsync`。抓原始字节用传输层的 `OnDataReceived` / `OnDataSent`。

`OnConnectStateChanged` 来自共享传输，所有客户端同时收到。

## 释放

```csharp
client.Dispose();
await transport.DisconnectAsync();
transport.Dispose();
```

监听模式有额外顺序要求，见[监听](monitor.md)。
