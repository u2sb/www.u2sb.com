---
title: 示例：Pmc400 状态帧
icon: mdi:engine-outline
order: 0140
redirectFrom:
  - /OpenSw/SbModbus/SbBitConverter/Examples/Pmc400Status.html
---

# 示例：Pmc400 状态帧

某型号电机控制器通过 TCP 周期上报状态帧，上位机要把字节流还原成各轴数据。用[结构体容器](struct-container.md)定义帧布局、[数组容器](array-container.md)定义“4 个一组”的字段，声明完就直接解析。

::: warning
本页代码按 0.9 API 整理。随版本更新，生成器产物可能有差异。
:::

## 定义结构体

先按通信协议把结构体写出来：偏移、Pack 都照协议抄。每个 `Int32Array4` 表示“4 轴各一个 int”，每个 `Int16Array4` 表示“4 轴各一个 short”。

```cs title="Pmc400StatusStruct.cs"
using System.Diagnostics.CodeAnalysis;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using Sb.Extensions.System;
using SbBitConverter.Attributes;

namespace SbBitConverter.Demo.Pmc;

[StructLayout(LayoutKind.Explicit, Pack = 2)]
[SbBitConverterStruct]
public partial struct Pmc400StatusStruct
{
  /// <summary>各轴初速度</summary>
  [FieldOffset(0)] public Int32Array4 StartSpeed;

  /// <summary>各轴加速度</summary>
  [FieldOffset(12)] public Int32Array4 AccSpeed;

  /// <summary>各轴终速度</summary>
  [FieldOffset(24)] public Int32Array4 FinalSpeed;

  /// <summary>各轴当前位置：已发出</summary>
  [FieldOffset(36)] public Int32Array4 CurrentPosition;

  /// <summary>各轴当前位置：反馈</summary>
  [FieldOffset(48)] public Int32Array4 PositionEncode;

  /// <summary>各轴的宏观运动状态： 正向，负向，回0，运动完成，无状态</summary>
  [FieldOffset(60)] public Int16Array4 Is_MoveCommand;

  /// <summary>输入信号</summary>
  [FieldOffset(66)] public short IO_IN;

  /// <summary>输出信号</summary>
  [FieldOffset(68)] public short IO_OUT;

  /// <summary>各轴当前移动状态</summary>
  [FieldOffset(70)] public Int16Array4 Is_Stopped;

  /// <summary>各轴当前位置：待发出脉冲</summary>
  [FieldOffset(76)] public Int32Array4 Pulse_Remaining;

  /// <summary>各轴细分数</summary>
  [FieldOffset(88)] public Int16Array4 MicroSteps;

  /// <summary>各轴丝杆导程，单位：nm</summary>
  [FieldOffset(94)] public Int32Array4 ScrewLead;

  /// <summary>各轴转速比，光栅尺走1mm（或1°）需要丝杆转动的圈数, 最后三位10进制为小数</summary>
  [FieldOffset(106)] public Int32Array4 SpeedRatio;

  /// <summary>各轴电流</summary>
  [FieldOffset(118)] public Int32Array4 Electric_Current;

  /// <summary>各轴光栅尺分辨率，单位：脉冲数/毫米（脉冲数/度）</summary>
  [FieldOffset(130)] public Int32Array4 Resolution_Ratio;

  /// <summary>各轴绝对位置</summary>
  [FieldOffset(142)] public Int32Array4 Dest_PositionEncode;

  /// <summary>各轴ORG,+/-EL等状态</summary>
  [FieldOffset(154)] public int XYZU_EL_ORG;

  /// <summary>当前程序运行行数</summary>
  [FieldOffset(158)] public int PROGRAM_LINE_NUM;

  /// <summary>各轴运动距离</summary>
  [FieldOffset(162)] public Int32Array4 MoveDistance_Read;

  /// <summary>指令的截止数目</summary>
  [FieldOffset(174)] public int PROGRAM_LINE_NUM_JP;

  /// <summary>序列号</summary>
  [FieldOffset(178)] public int Ver;

  /// <summary>IP地址</summary>
  [FieldOffset(182)] public int IP;

  /// <summary>子网掩码</summary>
  [FieldOffset(186)] public int NM;

  /// <summary>网关</summary>
  [FieldOffset(190)] public int GW;

  /// <summary>闭环到位标志</summary>
  [FieldOffset(194)] public int Arrival;

  /// <summary>CRC, 包括PMC400_PROGRAM_LINE_NUM_JP在内，结构体之前的所有数据的和</summary>
  [FieldOffset(198)] public int CRC_SUM;


  /// <summary>尝试按本机字节序解析</summary>
  public static bool TryParse(byte[] data, [NotNullWhen(true)] out Pmc400StatusStruct? status, int offset = 0,
    int size = 0)
  {
    if (size == 0) size = data.Length;

    if (Unsafe.SizeOf<Pmc400StatusStruct>() != size)
    {
      status = null;
      return false;
    }

    status = MemoryMarshal.Read<Pmc400StatusStruct>(data.AsSpan(offset, size));
    return true;
  }

  /// <summary>尝试按大端（ABCD）解析</summary>
  public static bool TryParseWithBigEndianness(byte[] data, [NotNullWhen(true)] out Pmc400StatusStruct? status,
    int offset = 0, int size = 0)
  {
    if (size == 0) size = data.Length;

    if (Unsafe.SizeOf<Pmc400StatusStruct>() != size)
    {
      status = null;
      return false;
    }

    status = new Pmc400StatusStruct(data.AsSpan(offset, size), BigAndSmallEndianEncodingMode.ABCD);
    return true;
  }
}

[StructLayout(LayoutKind.Explicit, Size = 16)]
[SbBitConverterArray(typeof(int), 4)]
public partial struct Int32Array4
{
  [FieldOffset(0)] public int X;
  [FieldOffset(4)] public int Y;
  [FieldOffset(8)] public int Z;
  [FieldOffset(12)] public int U;
}

[StructLayout(LayoutKind.Explicit, Size = 8)]
[SbBitConverterArray(typeof(short), 4)]
public partial struct Int16Array4
{
  [FieldOffset(0)] public short X;
  [FieldOffset(2)] public short Y;
  [FieldOffset(4)] public short Z;
  [FieldOffset(6)] public short U;
}
```

数组容器带了自定义字段时，必须自己写 `[StructLayout(LayoutKind.Explicit, Size = 长度 × 元素大小)]`（见[数组容器](array-container.md#自己写-structlayout)），X/Y/Z/U 只是同一块内存的别名。

## 解析

```cs
// 设备是小端：直接按本机序读
if (Pmc400StatusStruct.TryParse(buffer, out var status))
{
    var speed = status.StartSpeed[0];   // 0 轴初速度
}

// 设备是大端：走生成器按 ABCD 解码
if (Pmc400StatusStruct.TryParseWithBigEndianness(buffer, out var status2))
{
    var speed2 = status2.StartSpeed[0];
}

// 回发：整帧编码
byte[] bytes = status2.ToByteArray(BigAndSmallEndianEncodingMode.ABCD);
```

数组字段用索引器或 `AsSpan()` 访问，也可以继续用 X/Y/Z/U：

```cs
status2.StartSpeed.X = 3000;   // 等价于 status2.StartSpeed[0] = 3000
```

## 会自动生成

::: details Pmc400StatusStruct.g.cs（0.9 实际产物）

```cs
// <auto-generated/>
#nullable disable
#pragma warning disable CS1591
using System;
using System.Runtime.CompilerServices;
using Sb.Extensions.System;
using static Sb.Extensions.System.SbBitConverter;
using static Sb.Extensions.System.SpanExtension;
namespace SbBitConverter.Demo.Pmc
{
partial struct Pmc400StatusStruct
{
  public Pmc400StatusStruct(ReadOnlySpan<byte> data, Sb.Extensions.System.BigAndSmallEndianEncodingMode mode = (Sb.Extensions.System.BigAndSmallEndianEncodingMode)0)
  {
    CheckLength(data, Unsafe.SizeOf<Pmc400StatusStruct>());
    this.StartSpeed = default; this.StartSpeed.ReadFromBytes(data.Slice(0, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.AccSpeed = default; this.AccSpeed.ReadFromBytes(data.Slice(12, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.FinalSpeed = default; this.FinalSpeed.ReadFromBytes(data.Slice(24, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.CurrentPosition = default; this.CurrentPosition.ReadFromBytes(data.Slice(36, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.PositionEncode = default; this.PositionEncode.ReadFromBytes(data.Slice(48, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Is_MoveCommand = default; this.Is_MoveCommand.ReadFromBytes(data.Slice(60, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int16Array4>()), mode);
    this.IO_IN = data.Slice(66, 2).ToT<short>(mode);
    this.IO_OUT = data.Slice(68, 2).ToT<short>(mode);
    this.Is_Stopped = default; this.Is_Stopped.ReadFromBytes(data.Slice(70, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int16Array4>()), mode);
    this.Pulse_Remaining = default; this.Pulse_Remaining.ReadFromBytes(data.Slice(76, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.MicroSteps = default; this.MicroSteps.ReadFromBytes(data.Slice(88, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int16Array4>()), mode);
    this.ScrewLead = default; this.ScrewLead.ReadFromBytes(data.Slice(94, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.SpeedRatio = default; this.SpeedRatio.ReadFromBytes(data.Slice(106, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Electric_Current = default; this.Electric_Current.ReadFromBytes(data.Slice(118, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Resolution_Ratio = default; this.Resolution_Ratio.ReadFromBytes(data.Slice(130, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Dest_PositionEncode = default; this.Dest_PositionEncode.ReadFromBytes(data.Slice(142, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.XYZU_EL_ORG = data.Slice(154, 4).ToT<int>(mode);
    this.PROGRAM_LINE_NUM = data.Slice(158, 4).ToT<int>(mode);
    this.MoveDistance_Read = default; this.MoveDistance_Read.ReadFromBytes(data.Slice(162, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.PROGRAM_LINE_NUM_JP = data.Slice(174, 4).ToT<int>(mode);
    this.Ver = data.Slice(178, 4).ToT<int>(mode);
    this.IP = data.Slice(182, 4).ToT<int>(mode);
    this.NM = data.Slice(186, 4).ToT<int>(mode);
    this.GW = data.Slice(190, 4).ToT<int>(mode);
    this.Arrival = data.Slice(194, 4).ToT<int>(mode);
    this.CRC_SUM = data.Slice(198, 4).ToT<int>(mode);

  }

  [MethodImpl(MethodImplOptions.AggressiveInlining)]
  public byte[] ToByteArray(Sb.Extensions.System.BigAndSmallEndianEncodingMode mode = (Sb.Extensions.System.BigAndSmallEndianEncodingMode)0)
  {
    var data = new byte[Unsafe.SizeOf<Pmc400StatusStruct>()];
    WriteTo(data, mode);
    return data;
  }

  [MethodImpl(MethodImplOptions.AggressiveInlining)]
  public void WriteTo(Span<byte> span, Sb.Extensions.System.BigAndSmallEndianEncodingMode mode = (Sb.Extensions.System.BigAndSmallEndianEncodingMode)0)
  {
    CheckLength(span, Unsafe.SizeOf<Pmc400StatusStruct>());
    this.StartSpeed.WriteTo(span.Slice(0, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.AccSpeed.WriteTo(span.Slice(12, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.FinalSpeed.WriteTo(span.Slice(24, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.CurrentPosition.WriteTo(span.Slice(36, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.PositionEncode.WriteTo(span.Slice(48, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Is_MoveCommand.WriteTo(span.Slice(60, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int16Array4>()), mode);
    this.IO_IN.WriteTo<short>(span.Slice(66, 2), mode);
    this.IO_OUT.WriteTo<short>(span.Slice(68, 2), mode);
    this.Is_Stopped.WriteTo(span.Slice(70, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int16Array4>()), mode);
    this.Pulse_Remaining.WriteTo(span.Slice(76, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.MicroSteps.WriteTo(span.Slice(88, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int16Array4>()), mode);
    this.ScrewLead.WriteTo(span.Slice(94, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.SpeedRatio.WriteTo(span.Slice(106, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Electric_Current.WriteTo(span.Slice(118, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Resolution_Ratio.WriteTo(span.Slice(130, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Dest_PositionEncode.WriteTo(span.Slice(142, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.XYZU_EL_ORG.WriteTo<int>(span.Slice(154, 4), mode);
    this.PROGRAM_LINE_NUM.WriteTo<int>(span.Slice(158, 4), mode);
    this.MoveDistance_Read.WriteTo(span.Slice(162, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.PROGRAM_LINE_NUM_JP.WriteTo<int>(span.Slice(174, 4), mode);
    this.Ver.WriteTo<int>(span.Slice(178, 4), mode);
    this.IP.WriteTo<int>(span.Slice(182, 4), mode);
    this.NM.WriteTo<int>(span.Slice(186, 4), mode);
    this.GW.WriteTo<int>(span.Slice(190, 4), mode);
    this.Arrival.WriteTo<int>(span.Slice(194, 4), mode);
    this.CRC_SUM.WriteTo<int>(span.Slice(198, 4), mode);

  }

  [MethodImpl(MethodImplOptions.AggressiveInlining)]
  public void ReadFromBytes(ReadOnlySpan<byte> data, Sb.Extensions.System.BigAndSmallEndianEncodingMode mode = (Sb.Extensions.System.BigAndSmallEndianEncodingMode)0)
  {
    CheckLength(data, Unsafe.SizeOf<Pmc400StatusStruct>());
    this.StartSpeed.ReadFromBytes(data.Slice(0, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.AccSpeed.ReadFromBytes(data.Slice(12, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.FinalSpeed.ReadFromBytes(data.Slice(24, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.CurrentPosition.ReadFromBytes(data.Slice(36, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.PositionEncode.ReadFromBytes(data.Slice(48, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Is_MoveCommand.ReadFromBytes(data.Slice(60, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int16Array4>()), mode);
    this.IO_IN = data.Slice(66, 2).ToT<short>(mode);
    this.IO_OUT = data.Slice(68, 2).ToT<short>(mode);
    this.Is_Stopped.ReadFromBytes(data.Slice(70, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int16Array4>()), mode);
    this.Pulse_Remaining.ReadFromBytes(data.Slice(76, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.MicroSteps.ReadFromBytes(data.Slice(88, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int16Array4>()), mode);
    this.ScrewLead.ReadFromBytes(data.Slice(94, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.SpeedRatio.ReadFromBytes(data.Slice(106, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Electric_Current.ReadFromBytes(data.Slice(118, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Resolution_Ratio.ReadFromBytes(data.Slice(130, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.Dest_PositionEncode.ReadFromBytes(data.Slice(142, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.XYZU_EL_ORG = data.Slice(154, 4).ToT<int>(mode);
    this.PROGRAM_LINE_NUM = data.Slice(158, 4).ToT<int>(mode);
    this.MoveDistance_Read.ReadFromBytes(data.Slice(162, Unsafe.SizeOf<SbBitConverter.Demo.Pmc.Int32Array4>()), mode);
    this.PROGRAM_LINE_NUM_JP = data.Slice(174, 4).ToT<int>(mode);
    this.Ver = data.Slice(178, 4).ToT<int>(mode);
    this.IP = data.Slice(182, 4).ToT<int>(mode);
    this.NM = data.Slice(186, 4).ToT<int>(mode);
    this.GW = data.Slice(190, 4).ToT<int>(mode);
    this.Arrival = data.Slice(194, 4).ToT<int>(mode);
    this.CRC_SUM = data.Slice(198, 4).ToT<int>(mode);

  }

}
}
#pragma warning restore CS1591
```

:::

::: details Int32Array4.g.cs（0.9 实际产物）

```cs
// <auto-generated/>
#nullable disable
#pragma warning disable CS1591
using System;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using Sb.Extensions.System;
using static Sb.Extensions.System.SbBitConverter;
using static Sb.Extensions.System.SpanExtension;
namespace SbBitConverter.Demo.Pmc
{
partial struct Int32Array4
{
  public Int32Array4(ReadOnlySpan<byte> data, Sb.Extensions.System.BigAndSmallEndianEncodingMode mode = (Sb.Extensions.System.BigAndSmallEndianEncodingMode)0)
  {
    CheckLength(data, Unsafe.SizeOf<Int32Array4>());
    ReadBulk(data, CreateSpan(ref _item0, 4), 4, mode);
  }

  [FieldOffset(0)]private int _item0;

  [MethodImpl(MethodImplOptions.AggressiveInlining)]
  public byte[] ToByteArray(Sb.Extensions.System.BigAndSmallEndianEncodingMode mode = (Sb.Extensions.System.BigAndSmallEndianEncodingMode)0)
  {
    var data = new byte[Unsafe.SizeOf<Int32Array4>()];
    WriteTo(data, mode);
    return data;
  }

  [MethodImpl(MethodImplOptions.AggressiveInlining)]
  public void WriteTo(Span<byte> span, Sb.Extensions.System.BigAndSmallEndianEncodingMode mode = (Sb.Extensions.System.BigAndSmallEndianEncodingMode)0)
  {
    CheckLength(span, Unsafe.SizeOf<Int32Array4>());
    WriteBulk<int>(AsSpan(), span, 4, mode);
  }

  [MethodImpl(MethodImplOptions.AggressiveInlining)]
  public void ReadFromBytes(ReadOnlySpan<byte> data, Sb.Extensions.System.BigAndSmallEndianEncodingMode mode = (Sb.Extensions.System.BigAndSmallEndianEncodingMode)0)
  {
    CheckLength(data, Unsafe.SizeOf<Int32Array4>());
    ReadBulk(data, AsSpan(), 4, mode);
  }

  public int Length => 4;
  public int Count => 4;

  public ref int this[int index]
  {
    [MethodImpl(MethodImplOptions.AggressiveInlining)]
    get
    {
      return ref AsSpan()[index];
    }
  }

  [MethodImpl(MethodImplOptions.AggressiveInlining)]
  public Span<int> AsSpan()
  {
    return CreateSpan(ref _item0, 4);
  }

  [MethodImpl(MethodImplOptions.AggressiveInlining)]
  public Span<int> Slice(int start, int length)
  {
    return AsSpan().Slice(start, length);
  }

}
}
#pragma warning restore CS1591
```

:::

`Int16Array4` 产物同构，只是元素类型和长度不同，略。
