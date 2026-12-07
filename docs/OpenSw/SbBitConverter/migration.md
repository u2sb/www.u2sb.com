---
title: 从 0.8 升级
icon: mdi:update
order: 0130
---

# 从 0.8 升级

0.9.0 把和 Modbus 无关的部分独立出来，同时调整了位视图参数、锁契约和诊断编号。

## 包变了

| 0.8 | 0.9 |
|---|---|
| `SbModbus` 包里的特性 | `SbBitConverter` 包 |
| `SbModbus.Attributes` | `SbBitConverter.Attributes` |
| `SbModbusStructAttribute` | `SbBitConverterStructAttribute` |
| `SbModbusArrayAttribute` | `SbBitConverterArrayAttribute` |
| 单独引用 `Sb.Extensions` | 不用了，随主包分发 |

```csharp
// 之前
using SbModbus.Attributes;
[SbModbusStruct(BigAndSmallEndianEncodingMode.CDAB)]

// 现在
using SbBitConverter.Attributes;
[SbBitConverterStruct(BigAndSmallEndianEncodingMode.CDAB)]
```

## 结构体要写显式布局

```csharp
[StructLayout(LayoutKind.Explicit)]
```

漏写是 CS0636。数组容器不用手写。

## 位视图参数

```csharp
// 之前
bits.GetUInt32(0, 16, useBigEndianMode: true);

// 现在
bits.GetUInt32(0, 16, BitOrder.Msb0);
```

默认从“大端组装”改成 `Lsb0`。`true` 对应 `Msb0`。

## ApplyEndianness 的长度规则

原来所有模式都要求偶数长度。现在只有 `BADC` / `CDAB` 要求。靠捕获异常判断“能不能转”的代码会静默通过，要自己判长度。

## 缓冲与锁

- 数组池改名 `SbArrayPool`，`Return` 多了清零参数
- `FixedSizeRingBuffer<T>` 改成门面，命名空间扁平化为 `Sb.Extensions.System.Buffers`
- `AsyncLock` 所有权不匹配从静默返回改成抛 `SynchronizationLockException`，释放必须 LIFO

## 诊断编号

旧编号全部作废，按新编号重对。CI 里的 `NoWarn` / `WarningsAsErrors` 要一起改。

## 单例

`Singleton<T>` 基类标记过时，换 `[Singleton]`：

```csharp
[Singleton]
public sealed partial class ConfigService
{
    private ConfigService() { }
}
```

## 构建环境

生成器要求 Roslyn ≥ 4.3。低于这个版本构建报 `SBBITCONVERTER0001`，容器成员不会生成。

## 清单

- [ ] 换 `using` 和特性名
- [ ] 所有结构体容器补 `[StructLayout(LayoutKind.Explicit)]`
- [ ] 位视图改 `BitOrder`
- [ ] 检查奇数长度的 `ApplyEndianness`
- [ ] 数组池类型改名
- [ ] 检查 `AsyncLock` 释放顺序
- [ ] 更新诊断编号
- [ ] `Singleton<T>` 改 `[Singleton]`
- [ ] 确认 Roslyn ≥ 4.3
