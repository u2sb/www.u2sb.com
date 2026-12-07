---
title: 调试助手
icon: mdi:console
order: 0100
redirectFrom:
  - /OpenSw/SbModbus/SbModbus.Tool/README.html
---

# 调试助手

`SbModbus.Tool` 是仓库里的 Avalonia 桌面程序，用来连设备、发请求、看帧。不发布到 NuGet。

```bash
dotnet run -c Release --project SbModbus.Tool
```

需要 .NET 10。

## 页面

| 页面 | 做什么 |
|---|---|
| 连接 | 新建、保存端点；看连接状态 |
| 串口 | 收发原始字节，先确认接线和波特率 |
| Modbus | 客户端读写、周期轮询、响应解析 |
| 服务端 | 起一个从站，配站号和数据区 |
| 帧记录 | 收发帧十六进制记录，可导出 |

## 端点

| 端点 | 场景 |
|---|---|
| `Serial` | RS-232 / 485 |
| `TcpClient` | 连设备或网关 |
| `UdpClient` | UDP 采集 |
| `TcpServer` / `UdpServer` | 工具当服务端 |
| `NamedPipeClient` / `NamedPipeServer` | 本机进程间 |
| `UdsClient` | Unix socket，Windows 不可用 |

端点上再选协议：Modbus TCP 主站、RTU 主站、RTU over TCP 等。只当串口助手用时可以不选。

## 客户端页

- 读：FC01 / 02 / 03 / 04
- 写：FC05 / 06 / 16

寄存器可切换十进制、十六进制、有符号、浮点视图。线圈和离散输入按位显示，点选后可以直接写回。

周期轮询能设间隔，每轮的帧都进帧记录页。

## 服务端页

选端点、设站号、填初值，启动即可。实现了 FC01–06 / 15 / 16，和库的服务端范围一致。

写请求会实时更新数据区，帧记录页能看到完整交互。

## 帧记录

每行一帧：时间、方向、站号、功能码、十六进制、解析结果。可按站号或功能码过滤，支持导出文本。

贴 issue 时用导出的文本，比截图有用。

## 边界

工具是为调试写的，没有做长时间运行的资源回收。抓几小时数据可以，别拿它当生产网关。
