---
title: 单例与锁
icon: mdi:lock-outline
order: 0080
---

# 单例与锁

`[Singleton]` 给 `partial class` 补一个 `Instance`，顺带两个锁。没有反射，也不需要继承基类。

```csharp
using Sb.Extensions.Singletons;

[Singleton]
public sealed partial class ConfigService
{
    private ConfigService() { }

    public int TimeoutSeconds { get; set; } = 30;
}

var config = ConfigService.Instance;
```

## 目标类型

- `partial class`
- 非泛型、非嵌套、非 `static` / `abstract` / `record`
- 有可访问的无参构造器（可以是 `private`）

不满足会报 SBSNG 系列诊断，不会生成半成品。

## 生成的东西

| 成员 | 说明 |
|---|---|
| `Instance` | 线程安全入口 |
| `Locker` | 同步锁；net9+ 是 `System.Threading.Lock`，以下是 `object` |
| `AsyncLocker` | `AsyncLock`，配 `await using` |

`sealed` 类型上两个锁属性是 `private`，非 `sealed` 是 `protected`。每实例只分配一次。锁是给类型自己用的，外部代码访问不到；要在外部加锁，包一个公开方法。

## 参数

```csharp
[Singleton(Lazy = true, GenerateLocks = true)]
```

- `Lazy`：默认 `true`，首次访问 `Instance` 时构造，构造异常被缓存并重抛
- `GenerateLocks`：默认 `true`，关掉就不生成 `Locker` / `AsyncLocker`

`Lazy = false` 用静态字段直接持有实例。构造失败后类型永久 faulted，后续访问都是 `TypeInitializationException`。构造一定成功、又在意那一点开销时再用。

## 用锁

```csharp
[Singleton]
public sealed partial class Counter
{
    private Counter() { }

    private int _value;

    public void Increment()
    {
        lock (Locker)
        {
            _value++;
        }
    }

    public async ValueTask<int> ReadAsync(CancellationToken ct)
    {
        await using (await AsyncLocker.LockAsync(ct))
        {
            return _value;
        }
    }
}
```

`AsyncLock` 可重入，但必须 LIFO 释放。乱序或跨上下文释放抛 `SynchronizationLockException`。每次获取有一次装箱分配，高频短临界区优先用 `lock`。

## 冲突

自己或基类已有 `Instance`、`Locker`、`AsyncLocker` 时，生成器报 SBSNG0007。旧的 `Singleton<T>` 基类就属于这种情况，换写法时把基类去掉：

```csharp
// 旧
public sealed class ConfigService : Singleton<ConfigService> { }

// 新
[Singleton]
public sealed partial class ConfigService { ... }
```

## 线程与缓冲

锁的搭配、环形缓冲、位视图的线程安全边界，见[缓冲与线程](buffers-threading.md)。
