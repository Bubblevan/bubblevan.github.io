---
title: "第五章｜Sync（原始聊天）"
weight: 5
description: "Sync 三讲原始讲解、前两讲作答批改与第三讲最终考核题。"
---

> 来源：Go 前五章分享对话及已登录的主对话“开始学习Go基础”。本页保留 Sync 三讲规划、完整讲解、代码、费曼题目、前两讲作答与批改，以及第三讲最终考核题和原始进度。第三讲最终考核在原对话中尚未提交答案，因此不补写答案或评分。第一讲的进入请求位于相邻的[第四章 Channel 原始聊天](/docs/full-stack/languages/golang/raw-chat/04-channel/)末尾。

## 对话一｜学习规划与第一讲：Atomic、Mutex、RWMutex

### 三、第五章 Sync 学习规划

我重新读取了《小林 Coding Golang 面试题》第 37～44 页。原教材第五章共有 13 道题，主要覆盖原子操作、Mutex、Once、WaitGroup 和 sync.Map。

考虑到你之前已经在操作系统中接触过互斥锁、读写锁和信号量，本章不需要重新从操作系统基础开始，而应该重点研究 Go 如何实现这些同步原语。

我决定将 Sync 专项分为三讲：

学习安排

教材章节

知识点

第一讲（本讲）

5.1～5.7

并发保护、Atomic、CAS、Mutex、自旋、饥饿模式

第一讲补充

教材未单独展开

RWMutex 基础与底层原理

第二讲

5.8～5.9

Once、WaitGroup

第三讲

5.10～5.13

sync.Map、新旧实现、适用场景

这里需要提前说明两处教材与现代 Go 实现的区别。

第一，教材中的 sync.Mutex 直接包含 state 和 sema 字段，而我核对的现代官方源码中，公开的 sync.Mutex 已经包装了 internal/sync.Mutex。核心算法依然可以通过这两个字段理解。

第二，教材中关于 sync.Map 的 read、dirty 双 Map 实现属于传统实现。第三讲会像我们之前学习普通 Map 一样，区分版本，不把旧源码当成现代 Go 唯一的实现。

Go 八股整体学习进度

第 5 章 / 11 章

基础

Slice

Map

Channel

Sync

Context

Interface

反射

GMP

内存管理

GC

### 四、Sync 第一讲：Atomic、Mutex 与 RWMutex

#### 5.1 除了 Mutex，还有哪些方式安全读写共享变量？

先回忆你最早学习 Go 时遇到的例子。

Go

```
var count int

func increment() {
    count++
}
```

count++ 看起来只是一行代码，但从逻辑上可以拆成三个步骤：

纯文本

读取 count
计算 count + 1
将结果写回 count

如果两个 Goroutine 同时执行，就可能产生 Lost Update（丢失更新）。

##### 非原子 count++ 的执行时序

Goroutine 1

尚未读取

Goroutine 2

尚未读取

共享变量 count

### 0

初始 count = 0

重置执行下一步

一种可能的竞争时序，实际存在数据竞争的程序不应依赖特定结果。

现在我们已经可以用四种思路解决不同类型的并发控制问题。

机制

核心原理

典型用途

Mutex

互斥访问临界区

订单状态、共享 Map

Channel

通信与状态所有权管理

Worker、任务队列

Semaphore

限制同时访问资源的任务数量

并发请求限流

Atomic

不可分割的原子读写与更新

请求计数器、状态标志

##### 5.1.1 信号量如何限制并发？

假设 EviEpoch 同时收到 100 个记忆抽取请求，但我们希望最多只有 5 个请求同时调用 LLM API。

可以使用容量为 5 的 Channel 模拟信号量。

Go

```
var sem = make(chan struct{}, 5)

func extractMemory() {
    sem <- struct{}{} // 获取一个许可
    defer func() {
        <-sem         // 归还许可
    }()

    callLLM()
}
```

当缓冲区被填满，第六个 Goroutine 的发送操作将阻塞，直到之前的任务释放一个许可。

这里需要注意：

容量为 5 的信号量只能限制并发数量，不能保证五个任务之间互不发生数据竞争。

如果它们同时修改同一个普通 Map，仍然需要额外同步。

#### 5.2 Go 如何实现原子操作？

##### 5.2.1 什么叫原子性？

Atomicity（原子性）意味着某个操作从其他并发执行者的观察角度来看，不会暴露中间执行状态。

例如：

Go

```
var count atomic.Int64

count.Add(1)
```

虽然它在硬件内部也需要完成读取、计算与写入，但整个读改写过程具有原子性。

其他 Goroutine 不能在中途插入另一个冲突的更新，造成之前的 Lost Update。

##### 5.2.2 sync/atomic 的常见 API

教材主要介绍传统函数形式：

Go

```
var count int64

atomic.AddInt64(&count, 1)

value := atomic.LoadInt64(&count)
```

现代 Go 也提供了带类型的 Atomic 对象，通常更方便使用：

Go

```
var count atomic.Int64

count.Add(1)

value := count.Load()
```

方法

功能

返回结果

Load()

原子读取

当前值

Store(v)

原子写入

无

Add(delta)

原子加减

更新后的值

Swap(v)

原子交换

更新前的值

CompareAndSwap(old, new)

比较并交换

是否成功

例如：

Go

```
var n atomic.Int64

n.Store(10)

fmt.Println(n.Add(5))
fmt.Println(n.Swap(20))
fmt.Println(n.Load())
```

输出：

纯文本

15
15
20

注意 Add 返回新值，而 Swap 返回旧值。

Go 的原子操作还具有内存同步语义。标准库提供的 Atomic 操作具有顺序一致性（Sequential Consistency），不能仅仅将其理解成一个普通变量的快速赋值。

Go Packages+1

##### 5.2.3 CAS：Compare-And-Swap

这是本讲最重要的知识点。

CAS 即比较并交换，它需要三个信息：

纯文本

目标变量
期望旧值 old
准备写入的新值 new

其逻辑语义近似于：

Go

```
// 伪代码，不是真正的原子实现
func CAS(p *int, old, new int) bool {
    if *p == old {
        *p = new
        return true
    }

    return false
}
```

但真正的 CAS 会将比较与条件写入作为一个不可分割的原子操作完成。

例如：

Go

```
var state atomic.Int32

state.Store(0)

fmt.Println(state.CompareAndSwap(0, 1))
fmt.Println(state.CompareAndSwap(0, 2))
fmt.Println(state.Load())
```

输出：

纯文本

true
false
1

第二次 CAS 失败，因为当前值已经是 1，不再满足期望值 0。

##### 交互演示：两个 Goroutine 竞争 CAS

##### CAS 唯一获胜者模拟

共享状态 state

### 0

0：尚未取得资格；1 或 2：对应 Goroutine 已取得资格

G1

CAS(0, 1)

尝试 CAS

G2

CAS(0, 2)

尝试 CAS

不论先执行哪一方，都只有一个 Goroutine 能够将初始状态 0 成功修改为自己的状态。

重置竞争

现在回忆上一章的 selectDone。

多个 Channel 可能同时尝试唤醒同一个 select 对应的 Goroutine。它们需要竞争类似于：

Go

```
selectDone.CompareAndSwap(0, 1)
```

只有成功修改状态的那一方能够赢得本次通信。

这就是为什么 CAS 不仅可以实现业务状态控制，也是 Mutex、Channel、WaitGroup 等底层同步机制的重要基础。

#### 5.2.4 CAS 如何实现条件更新？

假设我们在 StablePay 中维护一个进程内并发任务配额。

当前还剩 1 个可用名额，两个 Goroutine 同时尝试获取。

一种看起来正确、实际上有问题的写法是：

Go

```
var remaining atomic.Int64

func acquire() bool {
    if remaining.Load() > 0 {
        remaining.Add(-1)
        return true
    }

    return false
}
```

这里的 Load() 和 Add() 都是原子的，为什么仍然存在问题？

时刻

G1

G2

remaining

T1

Load 得到 1

1

T2

Load 得到 1

1

T3

判断名额充足

判断名额充足

1

T4

Add(-1)

0

T5

Add(-1)

-1

单个操作具有原子性，不代表多个原子操作组成的整体逻辑也具有原子性。

正确做法之一是 CAS 循环：

Go

```
var remaining atomic.Int64

func acquire() bool {
    for {
        old := remaining.Load()

        if old <= 0 {
            return false
        }

        if remaining.CompareAndSwap(old, old-1) {
            return true
        }

        // CAS 失败说明状态可能已变化，
        // 重新读取并判断。
    }
}
```

如果两个 Goroutine 同时读取到 1：

纯文本

G1：CAS(1, 0) → true
G2：CAS(1, 0) → false
G2：重新 Load，发现剩余名额为 0
G2：返回 false

最终不会出现负数。

这与上一章“检查 Channel 是否关闭再发送”的错误属于同一类问题：Check-Then-Act 之间缺少整体同步保护。

区别在于，这里针对单个整数状态，可以通过 CAS 完成条件更新。

##### 5.2.5 CAS 有什么缺点？

CAS 并不是任何情况下都比锁更好。

首先，竞争激烈时可能需要反复重试，消耗 CPU。

其次，CAS 只能直接判断当前值是否等于期望值，不能判断这个值在中间是否发生过变化。

例如：

纯文本

G1 读取到 A
G2 将 A 改成 B
G2 再将 B 改回 A
G1 执行 CAS(A, C)，成功

这就是 ABA 问题。

对于某些简单计数器，中间发生过什么并不重要；但如果业务要求识别状态经历过的每次变化，就可能产生问题。

一种常见的解决思路是给状态附加版本号，并将状态和版本作为一个整体执行原子比较，或者直接使用锁保护整个业务过程。

在本阶段，你只需要理解 ABA 的含义，不必开始学习复杂的无锁数据结构。

#### 5.2.6 Atomic 底层依靠什么实现？

教材第 37 页将 Atomic 描述为编译器转换成 CPU 原子机器指令。

这个核心方向正确，但“所有原子操作都由单条机器指令实现”不够严谨。

我核对了 Go 官方 amd64 和 arm64 的实现：

CPU 架构

典型实现方式

x86-64

带 LOCK 前缀的 XADD、CMPXCHG 等

ARM64

支持 LSE 时使用相应原子指令，否则可能使用独占读写与重试循环

在常见的 x86-64 实现中，原子加法通过类似 LOCK XADD 的方式实现；ARM64 则可能需要多条指令组成的原子操作序列。

go.dev+1

关于 LOCK 前缀，也不要简单背成“锁住整条总线，让其他 CPU 什么都不能访问”。

现代处理器通常依赖缓存一致性协议等硬件机制，协调目标内存位置上的原子操作。具体实现与硬件、内存类型及地址对齐情况有关。

Atomic 不需要为每次普通计数更新进入操作系统内核申请一把 Mutex，但并不意味着它没有硬件同步成本。

多个 CPU 核心如果不断竞争修改同一个 Atomic 变量，仍然可能产生明显的缓存一致性流量。

#### 5.3 原子操作与锁有什么区别？

这是实际面试中非常常见的一道对比题。

维度

Atomic

Mutex

基本保护范围

支持的单个原子状态或值

一段临界区

典型机制

CPU 原子指令、CAS

原子状态、自旋、等待与唤醒

竞争失败

CAS 可能需要重试

可能自旋或挂起等待

复杂业务一致性

实现难度较高

更容易保证

典型场景

计数、简单状态转换

Map、多个字段联合更新

性能

简单操作通常较低开销

与竞争程度、临界区长度有关

考虑一个订单状态更新操作：

Go

```
type Order struct {
    Status  string
    Paid    bool
    Version int
}
```

一次支付成功，需要同时修改：

Go

```
order.Status = "paid"
order.Paid = true
order.Version++
```

即使我们能将每个字段的读写分别做成原子操作，也不能自动保证其他 Goroutine 不会看到部分字段已经更新、部分字段尚未更新的中间状态。

这时更自然的做法是使用一把 Mutex：

Go

```
type SafeOrder struct {
    mu      sync.Mutex
    status  string
    paid    bool
    version int
}

func (o *SafeOrder) MarkPaid() {
    o.mu.Lock()
    defer o.mu.Unlock()

    o.status = "paid"
    o.paid = true
    o.version++
}
```

读取这些字段的代码，也需要使用同一套同步保护。

你可以将这个问题与之前学习的 MySQL 事务原子性联系起来理解：如果一次业务状态转换需要修改多个相关数据，就不能任由其他执行者观察不一致的中间状态。

但 Mutex 只是进程内并发控制机制，不具有数据库事务的持久性，也不会在异常发生时自动回滚修改。

### 五、Mutex 基础与底层实现

对应教材 5.4～5.7。这是 Sync 第一讲的核心内容。

#### 5.4 Go 的 Mutex 底层是怎么实现的？

##### 5.4.1 Mutex 的基本使用

Go

```
var mu sync.Mutex
var count int

func increment() {
    mu.Lock()
    defer mu.Unlock()

    count++
}
```

它的主要作用是保证同一时刻最多只有一个执行者进入这把锁保护的临界区。

在使用 Mutex 时，有几个基础规则必须掌握：

规则

说明

零值可用

var mu sync.Mutex 不需要 make

使用后不能复制

否则可能复制内部锁状态，破坏同步关系

不支持可重入

同一个 Goroutine 再次获取尚未释放的同一把锁也会阻塞

解锁未加锁的 Mutex

运行时 fatal error

不绑定 Goroutine 所有权

Go 允许一个 Goroutine 加锁、另一个 Goroutine 解锁

TryLock

尝试获取锁，立即返回成功或失败

最后两条容易出现在面试中。

Go 的 Mutex 并不记录一个只能由原持有者解锁的 Goroutine ID。虽然允许跨 Goroutine 解锁，但普通业务通常还是应该让加锁与解锁出现在清晰、配对的控制流中。

##### 5.4.2 为什么 Mutex 放在结构体中时通常使用指针接收者？

你在之前的 Map 章节已经看到过这种写法：

Go

```
type Counter struct {
    mu sync.Mutex
    n  int
}
```

错误示例：

Go

```
func (c Counter) Inc() {
    c.mu.Lock()
    defer c.mu.Unlock()

    c.n++
}
```

这里 c 是值接收者，相当于复制了一份 Counter。

结果是：

-

修改的是 n 的副本。

-

获取的是被复制出来的 Mutex。

-

不同调用甚至可能使用不同的锁副本。

正确写法：

Go

```
func (c *Counter) Inc() {
    c.mu.Lock()
    defer c.mu.Unlock()

    c.n++
}
```

这里复制的是指向 Counter 的指针，各个调用访问同一个 Counter 和同一把锁。

这正好复用第一章的值传递与指针知识。

实际工程可以通过 go vet 的 copylocks 等检查发现部分误复制锁的问题。

#### 5.4.3 Mutex 的底层结构

教材第 38 页使用下面的结构表示 Mutex：

Go

```
type Mutex struct {
    state int32
    sema  uint32
}
```

在我核对的现代 Go 源码中，公开的 sync.Mutex 包装了内部 Mutex，实际执行算法的 internal/sync.Mutex 仍然维护这两个核心字段。

go.dev+1

所以你仍然可以按照教材的结构进行理解。

##### state 的位布局

state 并不是简单地记录 0 和 1，它在一个 32 位整数中编码了多种状态。

##### Mutex.state 位布局

字段或状态

作用

mutexLocked

表示普通的锁定状态

mutexWoken

协调唤醒，避免不必要的重复唤醒

mutexStarving

是否处于饥饿模式

mutexWaiterShift

等待者计数从第 3 位开始

sema

用于 Runtime 信号量等待与唤醒

为什么将这些状态集中编码到一个整数？

因为 Runtime 可以对整个 state 执行一次 CAS，从而在某些路径中同时更新多个相关状态。

这也是原子操作在 Mutex 内部的直接应用。

##### sema 究竟是什么？

不要把 sema 理解为另一个保存全部等待 Goroutine 的队列。

它是 Runtime 信号量机制使用的一个字段。Runtime 根据它的地址等信息定位相关等待关系，并通过信号量获取和释放操作协调 Goroutine 的挂起与唤醒。

因此：

-

state 主要负责记录和协调锁的状态。

-

sema 参与实现等待与唤醒。

这两者相互配合，构成 Mutex 的核心。

#### 5.4.4 Mutex.Lock()：Fast Path 与 Slow Path

Go 的 Mutex 为了减少无竞争场景的开销，采用快路径和慢路径设计。

##### Fast Path：锁没有竞争

假设初始：

纯文本

state = 0

G1 调用 Lock()，Runtime 尝试：

Go

```
atomic.CompareAndSwapInt32(
    &m.state,
    0,
    mutexLocked,
)
```

成功则代表取得锁，可以直接返回。

在这个路径中，不需要进入等待队列，不需要挂起 Goroutine，也不需要进行一次操作系统级锁等待。

##### Slow Path：锁已经被占用

现在 G1 已经持有锁，G2 也调用 Lock()。

G2 的快路径 CAS 无法成功，于是进入 lockSlow()。

慢路径主要负责：

-

判断是否满足有限自旋的条件。

-

尝试获取锁，或者更新等待状态。

-

如果仍无法取得锁，通过 Runtime 信号量挂起。

-

被唤醒后，根据锁当前处于正常模式还是饥饿模式决定如何取得锁。

调用 Mutex.Lock()

CAS 尝试 state：0 → Locked

成功 · Fast Path

立即取得锁。

失败 · Slow Path

进入竞争处理流程。

满足条件时有限自旋、尝试获取

仍然失败：更新等待状态，信号量挂起

被唤醒后竞争或接受所有权移交

简化主流程；实际源码通过循环和 CAS 协调状态，并非固定执行每一步。

这里你应该已经产生了熟悉感。

上一章我们学习 Channel 时：

纯文本

无法发送 → sudog 入队 → gopark

这一章学习 Mutex 时：

纯文本

无法加锁 → 信号量等待 → Goroutine 挂起

虽然两者使用的等待数据结构和具体算法不同，但核心目标一样：让暂时无法执行的 Goroutine 进入等待状态，避免一直占用执行资源。

##### 5.4.5 Mutex.Unlock() 又是怎样实现的？

在普通无竞争情况下，Unlock 通过原子操作清除锁定标记，就可以完成解锁。

如果存在等待者或其他需要处理的状态，则进入慢路径。

此时 Runtime 根据当前模式决定：

-

是否需要唤醒某个等待者。

-

唤醒之后是否仍需要竞争锁。

-

是否直接向等待者移交锁的所有权。

这就引出了 Mutex 的两个模式。

### 六、Mutex 的正常模式与饥饿模式

#### 5.5 为什么需要两种模式？

首先理解两个性能指标。

Throughput（吞吐量）：单位时间内能完成多少次操作。

Tail Latency（尾延迟）：最慢的一部分请求需要等待多久，例如 P99。

对于后端系统，不能只关注总吞吐量而忽略个别请求的长时间等待。

假设某个缓存更新操作只需要很短时间持有锁，而多个 Goroutine 都在访问这个缓存。

如果每次锁释放时，都必须等已经休眠的 Goroutine 被调度执行之后才能继续，可能会增加调度成本。

但如果永远允许正在 CPU 上运行的新 Goroutine 优先竞争，旧的等待者又可能长时间拿不到锁。

Go 的 Mutex 因此采用两种模式，在吞吐量与公平性之间进行动态权衡。

#### 5.5.1 正常模式（Normal Mode）

这是 Mutex 默认的工作模式。

假设当前：

纯文本

G1：持有锁
G2：已经阻塞等待
G3：已经阻塞等待
G4：刚刚到达，正在运行

当 G1 调用 Unlock 时，Runtime 可以唤醒 G2。

但 G2 被唤醒只意味着它变为 Runnable，并不意味着马上开始执行。

这时已经在 CPU 上运行的 G4，可能先于 G2 成功获取锁。

##### 正常模式：被唤醒不等于获得锁

G4 抢先获得锁只是可能的结果，并不是规定的新请求优先。

正常模式的特征是：

等待者通常按照队列机制获得唤醒机会，但被唤醒的等待者仍需要与其他竞争者争夺锁。如果被唤醒后竞争失败，还可能重新加入队列前部。

优势是吞吐量通常更好。

缺点是可能出现某个等待者多次竞争失败，造成较长的尾延迟。

#### 5.5.2 饥饿模式（Starvation Mode）

如果一个 Goroutine 持续等待很久，正常模式的竞争机制可能使它不断被其他 Goroutine 抢先。

Go 为这种情况设计了饥饿模式。

当前源码采用的等待时间判断阈值为：

Go

```
starvationThresholdNs = 1e6
```

即 1 毫秒。

go.dev

但这里必须纠正一个常见八股表述：

等待超过 1ms，并不意味着 Mutex 一定在这个精确时刻立即切换到饥饿模式。

它没有一个专门定时器在 1ms 到达时修改锁状态。

实际上，等待者在慢路径中被唤醒、检查等待时间、继续处理竞争时，可能根据超过阈值且锁仍被占用等条件，通过 CAS 推动 Mutex 进入饥饿模式。

进入饥饿模式后：

-

新到达的 Goroutine 不再采用正常模式下的自旋抢锁方式。

-

它们进入等待队列。

-

解锁时，所有权向队列中的下一个等待者移交。

-

普通的竞争式抢锁受到限制。

##### 饥饿模式：锁所有权移交

##### 5.5.3 什么时候退出饥饿模式？

当接收锁所有权的等待者发现：

-

自己是最后一个等待者；或者

-

自己等待时间不足 1ms。

就可以推动 Mutex 退出饥饿模式，恢复正常的竞争机制。

这体现了 Go Mutex 的设计取舍：

饥饿模式不是默认模式，也不应该长时间无条件保持，因为直接移交所有权可能增加调度与交接开销。

当前官方实现中，正常与饥饿模式的切换、队列前插和信号量所有权移交，都在慢路径中完成。

go.dev+1

##### 两种模式对比

比较维度

Normal Mode

Starvation Mode

默认模式

是

否

新到达者能否参与竞争

可以

受到限制

能否自旋

满足条件时可以

不采用正常自旋抢锁

已唤醒等待者

可能需要重新竞争

接受所有权移交

设计目标

较高吞吐量

缓解长期等待

是否保证严格 FIFO

不保证

更接近队列移交，但不是 API 级绝对公平保证

这里不要像教材一样直接背诵“饥饿模式绝对公平”。饥饿模式解决的是病态长时间等待，不是对每个 Goroutine 的实际执行时间作出绝对保证。

#### 5.6 Mutex 上的自旋会浪费 CPU 吗？

##### 5.6.1 什么叫自旋（Spinning）？

假设 G1 正在持有 Mutex，但它可能马上就会释放。

此时 G2 有两种选择。

直接挂起

避免持续占用 CPU，但具有挂起和重新调度成本。

短暂自旋

短时间占用 CPU，可能省去一次挂起与唤醒过程。

自旋的本质就是：暂时不挂起 Goroutine，而是执行有限的处理器等待指令并重试。

如果锁马上释放，自旋就可能比休眠再唤醒更划算。

如果锁需要等待很久，自旋则会浪费 CPU。

##### 5.6.2 Go 为什么不无限自旋？

Go 的 Runtime 会结合多种条件判断是否适合自旋，包括：

条件

原因

自旋次数未达到限制

防止无休止重试

存在多核并行条件

其他执行者才有机会同时释放锁

GOMAXPROCS 允许并行执行

单个执行资源上自旋通常价值较低

还有其他正在运行的 P

锁持有者可能正在其他执行资源上运行

本地运行队列没有待执行任务

避免自旋耽误其他 Goroutine

Mutex 未处于饥饿模式

避免破坏等待者的所有权移交

这里的 P 可以暂时理解为 Runtime 用于执行 Go 代码的逻辑调度资源，完整 GMP 模型留到第九章。

官方 Runtime 中的 runtime_canSpin 正是通过这些条件进行保守判断。

go.dev

需要纠正教材第 39～40 页的一处表述：Goroutine 的挂起与重新调度不必然意味着操作系统内核线程发生上下文切换。Go Runtime 本身就能进行许多 Goroutine 层面的调度操作。

##### 5.6.3 自旋与上一章的 Busy Loop 有什么区别？

你已经学习过：

Go

```
for {
    select {
    case v := <-ch:
        process(v)
    default:
    }
}
```

这是一种可能无限持续的业务层忙循环。

而 Mutex 自旋是 Runtime 内部受条件和次数约束的优化。

特征

Mutex 自旋

空 default 忙循环

谁负责控制

Runtime

业务代码

次数是否有限

有限

可能无限

是否考虑调度状态

考虑

通常不考虑

主要目的

避免短暂锁竞争的挂起成本

非阻塞轮询

是否消耗 CPU

是

是，可能持续大量消耗

所以面试时不要回答“自旋不会消耗资源”。

准确答案是：自旋确实消耗 CPU，但 Go 对自旋条件与次数进行限制，希望用少量短期 CPU 开销减少不必要的挂起与唤醒。

#### 5.7 Mutex 释放后，谁优先获得锁？

这个问题现在已经可以直接回答。

##### 模拟 Mutex 释放后的竞争

正常模式饥饿模式

当前 Mutex 状态

#### G1 持有

G2

等待中

G3

等待中

G4

新到达者

G1 持有锁，G2、G3 已经进入等待队列，G4 刚刚到达。执行 G1.Unlock()正常模式仅演示一种可能时序；实际由运行时状态和调度决定。

面试时用下面这个版本就足够：

正常模式下，队列中的等待者获得唤醒机会，但被唤醒后仍需参与竞争，新到达的 Goroutine 可能抢先取得锁。若等待者长期竞争失败，Mutex 可能进入饥饿模式，解锁时将所有权移交给等待者，限制新请求插队，以缓解尾延迟问题。

这就是教材 5.4～5.7 的完整知识链条。

### 七、补充专项：RWMutex 读写锁

这部分原教材没有单独展开，但它在真实 Go 后端面试中很重要，而且你已经在 Map 专项中多次使用过 RWMutex，因此我将它补入本讲。

#### 7.1 为什么已经有 Mutex，还需要 RWMutex？

假设 StablePay 有一个商品报价缓存。

平时大量请求只是查询商品价格，少量请求会更新商品价格。

如果使用普通 Mutex：

Go

```
func (c *Cache) Get(key string) int {
    c.mu.Lock()
    defer c.mu.Unlock()

    return c.data[key]
}
```

即使多个 Goroutine 都只是读取数据，它们也必须依次获取锁。

但实际上，在不存在写操作的情况下，多个 Goroutine 可以安全地同时读取同一个 Map。

于是我们希望：

-

读与读之间可以并行。

-

读与写之间必须互斥。

-

写与写之间必须互斥。

这就是 RWMutex（Read-Write Mutex）的设计目的。

普通 Mutex

即使全部是读操作，也需要排队。

RWMutex

没有写者阻止时，允许多个读者并行。

#### 7.2 RWMutex 的基本使用

Go

```
type PriceCache struct {
    mu   sync.RWMutex
    data map[string]int
}
```

初始化：

Go

```
func NewPriceCache() *PriceCache {
    return &PriceCache{
        data: make(map[string]int),
    }
}
```

读操作：

Go

```
func (c *PriceCache) Get(key string) (int, bool) {
    c.mu.RLock()
    defer c.mu.RUnlock()

    v, ok := c.data[key]
    return v, ok
}
```

写操作：

Go

```
func (c *PriceCache) Set(key string, price int) {
    c.mu.Lock()
    defer c.mu.Unlock()

    c.data[key] = price
}
```

删除操作：

Go

```
func (c *PriceCache) Delete(key string) {
    c.mu.Lock()
    defer c.mu.Unlock()

    delete(c.data, key)
}
```

方法

含义

RLock()

获取读锁

RUnlock()

释放读锁

Lock()

获取写锁

Unlock()

释放写锁

TryRLock()

非阻塞尝试获取读锁

TryLock()

非阻塞尝试获取写锁

兼容关系如下：

##### 读写锁兼容矩阵

已持有 ↓ / 新请求 →

读锁

写锁

读锁

兼容

互斥

写锁

互斥

互斥

读读兼容还需要考虑是否已有等待写者，下面会详细解释。

#### 7.3 RWMutex 是读优先还是写优先？

这是 RWMutex 最值得理解的考点。

假设：

纯文本

R1：已经持有读锁
R2：已经持有读锁
W1：准备获取写锁
R3：新到达的读者

如果只根据前面的读读兼容规则，你可能会认为 R3 也可以马上进入。

但 Go 的 RWMutex 并不是这样设计的。

一旦写者成功登记了等待写入的状态，后续到达的读者就需要等待。

否则，如果业务一直源源不断地产生新的读请求，写者可能永远等不到所有读者退出。

##### RWMutex 防止写者饥饿的过程

R1 · 旧读者

执行

R2 · 旧读者

执行

W1 · 写者

尚未到达

R3 · 新读者

尚未到达

临界区

#### R1 + R2

R1、R2 同时持有读锁。当前没有写者阻止新的读取。

上一步下一步

假设不存在其他竞争者，并按图示顺序完成调度。

这就是为什么通常说 Go 的 RWMutex 具有防止写者饥饿的设计，或者具有一定的写者优先倾向。

但不要进一步推导出所有等待写者都必然优先于所有等待读者。写锁释放时，已经等待的读者也会得到唤醒机会。

#### 7.4 RWMutex 的底层结构

现在正式进入源码层面。

官方源码中的核心结构如下，保留本讲相关字段：

Go

```
type RWMutex struct {
    w           Mutex
    writerSem   uint32
    readerSem   uint32
    readerCount atomic.Int32
    readerWait  atomic.Int32
}
```

字段

作用

w

协调多个写者之间的互斥

writerSem

用于阻塞和唤醒等待旧读者退出的写者

readerSem

用于阻塞和唤醒被写者挡住的读者

readerCount

编码读者数量与写者等待状态

readerWait

当前写者还需要等待多少个旧读者退出

你现在已经能看懂这里的所有技术元素：

-

Mutex。

-

Atomic。

-

Runtime 信号量。

-

Goroutine 的等待与唤醒。

这就是为什么我们要先学习 Mutex，再学习 RWMutex。

##### 7.4.1 RLock 如何工作？

如果没有写者等待，可以将其理解为：

Go

```
readerCount.Add(1)
```

多个读者分别增加计数，然后进入读取临界区。

当存在已登记的等待写者时，readerCount 会通过负数状态表示这个事实。

简化代码：

Go

```
func (rw *RWMutex) RLock() {
    if rw.readerCount.Add(1) < 0 {
        // 使用 readerSem 等待
    }
}
```

为什么要设计负数？

因为 Runtime 希望利用同一个原子整数同时记录读者数量和写者是否正在阻止新读者进入。

##### 7.4.2 Lock 如何工作？

先理解一个常量：

Go

```
const rwmutexMaxReaders = 1 << 30
```

即：

M=230M=2^{30}M=230

当写者想要获得写锁时，首先：

Go

```
rw.w.Lock()
```

保证同时只有一个写者负责与读者协调。

然后：

Go

```
r := rw.readerCount.Add(-M) + M
```

这一步有两个作用：

-

将 readerCount 转入负数编码状态，阻止新读者进入。

-

计算当前还有多少个旧读者需要退出。

假设现在已经有两个读者：

纯文本

readerCount = 2

写者登记后：

纯文本

readerCount = 2 - M

并需要等待两个旧读者结束。

这里的减法并不意味着真的有负十亿个读者，它是一种状态编码技巧。

##### 7.4.3 RUnlock 如何唤醒写者？

如果没有等待写者，读者退出时只需要相应减少读者计数。

如果写者正在等待旧读者退出，那么 RUnlock() 还会推进 readerWait。

当最后一个需要退出的旧读者释放读锁：

纯文本

readerWait → 0

Runtime 就可以通过 writerSem 唤醒写者。

##### 7.4.4 Unlock 如何唤醒等待读者？

写者执行完毕之后，通过原子操作将 readerCount 恢复到正常的非负计数范围：

Go

```
r := rw.readerCount.Add(M)
```

随后释放相应的读者信号量，让被挡住的读者恢复执行，最后释放内部写者 Mutex w。

这些流程均与官方 sync/rwmutex.go 的实现一致。

go.dev+1

##### 7.4.5 完整推演 readerCount 与 readerWait

假设：

纯文本

M = 1 << 30

且所有步骤按照指定顺序完成，没有额外竞争者。

##### RWMutex 内部计数变化

令 M = 2³⁰，按指定时序操作

初始化

readerCount

### 0

readerWait

### 0

没有读者，没有写者。

上一步下一步

尤其注意第四个阶段到第五个阶段的区别：

R3 虽然还没有真正进入读临界区，但它已经增加了 readerCount。

而 readerWait 不包含这个新来的阻塞读者，因为 W1 只需要等待之前已经取得读锁的 R1 和 R2。

这就是两个计数器必须分别存在的原因。

#### 7.5 RWMutex 的几个常见陷阱

##### 陷阱一：持有读锁，再申请写锁

Go

```
mu.RLock()

mu.Lock() // 问题出在这里

mu.Unlock()
mu.RUnlock()
```

这通常会导致自我死锁。

因为写锁需要等待现有读者退出，但当前 Goroutine 自己就是尚未退出的读者。

它卡在 Lock() 上，永远无法执行后面的 RUnlock()。

Go 的 RWMutex 不支持原子地将读锁升级为写锁，也不支持将写锁降级为读锁。

##### 陷阱二：同一个 Goroutine 反复获取读锁

你可能认为读读兼容，所以：

Go

```
mu.RLock()
mu.RLock()
```

一定安全。

实际上，如果两次 RLock 之间刚好有写者登记了等待状态，第二次 RLock 就可能阻塞。

而写者正在等待第一次 RLock 释放，于是形成循环等待。

因此不要依赖 RWMutex 的递归读锁行为。

##### 陷阱三：读取 Map 中的指针后就解锁

Go

```
type Product struct {
    Stock int
}

type Cache struct {
    mu   sync.RWMutex
    data map[string]*Product
}
```

假设：

Go

```
func (c *Cache) Get(key string) *Product {
    c.mu.RLock()
    defer c.mu.RUnlock()

    return c.data[key]
}
```

这个 Get 对 Map 查询进行了同步保护。

但返回的是共享 Product 对象的指针。

随后调用者执行：

Go

```
p := cache.Get("apple")
p.Stock--
```

此时 Get 的读锁早就释放了。

如果其他 Goroutine 也在修改同一个 Product，就仍然可能产生数据竞争。

这与你在 Channel 专项回答过的指针传递问题完全相同：

容器内部的并发安全，不自动扩展到容器引用的外部可变对象。

一种解决方式是直接在锁保护的函数中完成库存更新，而不是把共享对象暴露出去。

##### 陷阱四：RWMutex 一定比 Mutex 快

不一定。

RWMutex 需要维护更多的读者状态和信号量，而且每次读锁操作本身也具有同步成本。

业务特征

通常优先考虑

简单计数器

Atomic

临界区极短、写操作较多

Mutex

读多写少，读取临界区具有一定开销

RWMutex

任务所有权与生命周期协调

Channel

限制同时进行的 API 请求数量

Semaphore

不能仅凭“读操作占比达到多少”就断言 RWMutex 性能一定更好。实际项目最好通过 Benchmark、锁竞争 Profile 和业务延迟指标验证。

### 八、实际后端业务综合应用

现在将本讲所有知识放进一个简化版 StablePay 库存服务。

假设需要同时满足四项要求：

业务需求

使用机制

统计请求次数

Atomic

限制并发库存查询

Semaphore

查询库存

RWMutex 读锁

检查并扣减库存

RWMutex 写锁

代码如下：

Go

```
type InventoryService struct {
    requests atomic.Int64

    mu    sync.RWMutex
    stock map[string]int

    sem chan struct{}
}

func NewInventoryService() *InventoryService {
    return &InventoryService{
        stock: make(map[string]int),
        sem:   make(chan struct{}, 10),
    }
}
```

查询库存：

Go

```
func (s *InventoryService) GetStock(
    productID string,
) (int, bool) {
    s.requests.Add(1)

    s.sem <- struct{}{}
    defer func() {
        <-s.sem
    }()

    s.mu.RLock()
    defer s.mu.RUnlock()

    n, ok := s.stock[productID]
    return n, ok
}
```

检查并预扣库存：

Go

```
func (s *InventoryService) Reserve(
    productID string,
    quantity int,
) bool {
    s.requests.Add(1)

    if quantity <= 0 {
        return false
    }

    s.mu.Lock()
    defer s.mu.Unlock()

    n, ok := s.stock[productID]

    if !ok || n < quantity {
        return false
    }

    s.stock[productID] = n - quantity
    return true
}
```

查看统计指标：

Go

```
func (s *InventoryService) RequestCount() int64 {
    return s.requests.Load()
}
```

##### InventoryService 同步机制分工

这个例子里最值得关注的是 Reserve()：

Go

```
s.mu.Lock()
defer s.mu.Unlock()

if s.stock[productID] < quantity {
    return false
}

s.stock[productID] -= quantity
```

必须将检查库存与扣减库存放在同一个临界区。

如果检查时加读锁、检查结束后释放读锁，然后再获取写锁扣减，中间就可能发生其他请求抢先修改库存的问题。

这正是你已经学过多次的 Check-Then-Act 竞态。

工程边界： 以上是为了教学构造的进程内库存案例，并非 StablePay 仓库现有代码。实际分布式库存需要数据库条件更新、事务等跨进程一致性机制。进程内 Mutex 只能保护当前进程中的共享对象，不能解决多个服务实例同时扣减数据库库存的问题。另外，给这种极短的内存查询增加 Semaphore 主要是教学演示，生产环境未必有必要。

### 九、本讲面试速记

高频考点

必须掌握的关键词

并发保护方式

Mutex、Channel、Semaphore、Atomic

原子操作

Load、Store、Add、Swap、CAS

CAS

比较旧值、条件更新、失败重试

ABA

值相同不代表期间未变化

Atomic 局限

多个原子操作不自动构成原子业务

Mutex 结构

state、sema

state 位布局

Locked、Woken、Starving、Waiter Count

Fast Path

CAS 获取空闲锁

Slow Path

自旋、登记等待、信号量挂起

正常模式

被唤醒后重新竞争，吞吐量优先

饥饿模式

所有权移交，缓解长期等待

1ms 阈值

慢路径判断条件，不是定时器强制切换

自旋

有限次数、依赖调度条件

RWMutex

读读兼容，读写互斥，写写互斥

写者等待

阻止后续新读者加入

RWMutex 结构

w、readerSem、writerSem、readerCount、readerWait

读写锁限制

不支持递归依赖、原子升级或降级

锁使用边界

使用后不可复制，保护范围要覆盖完整业务逻辑

从整个知识体系来看：

CPU 原子指令与内存同步

CAS、原子加减、原子读写

Runtime 调度与信号量

等待、挂起、唤醒、状态协调

Mutex

Channel

RWMutex

Once

WaitGroup

并发容器

概念依赖关系示意，不代表所有组件都直接调用图中上一层的每个组件。

你会发现，后面的 Sync、GMP 和内存管理并不完全是新的知识。它们会反复利用 CAS、状态标志、信号量、等待队列以及调度机制。

### 十、Sync 第一讲费曼考核

本轮满分 100 分，共六道题。

本次重点考查 原子操作的保护边界、Mutex 的竞争时序、RWMutex 的内部计数变化。

暂时不考 Once、WaitGroup 的底层实现或 sync.Map。

题目

分值

考核内容

Q1

15

Atomic 基础与操作返回值

Q2

20

CAS、Check-Then-Act、ABA

Q3

15

Mutex 底层结构与快慢路径

Q4

20

正常模式、饥饿模式、自旋

Q5

20

RWMutex 底层实现与时序

Q6

10

实际业务中的并发保护

合计

100

第五章 · Sync 第一讲考核

6 / 6

1

2

3

4

5

6

##### Q6 · 真实后端业务并发保护

10 分

type Cache struct {
mu sync.RWMutex
data map[string]*Product
}

func (c *Cache) Get(key string) *Product {
c.mu.RLock()
defer c.mu.RUnlock()
return c.data[key]
}

// 调用方
p := cache.Get("apple")
p.Stock--

① Get 已经使用了读锁，为什么调用者修改 p.Stock 仍可能存在数据竞争？
② 如何设计一个并发安全的库存检查与扣减方法？请说明为什么检查和扣减需要处于同一个临界区。
③ 如果一个包含 Mutex 的结构体使用值接收者而不是指针接收者，会有什么风险？
④ 如果服务部署了多个进程，每个进程都有自己的 Mutex，能否仅依靠它保证数据库中的库存不被超卖？

上一题0 / 6 已作答提交批改

未回答题目按零分计，请检查漏答。检查漏答

### 十一、当前 Go 专项成绩记录

##### 已完成章节成绩

- 基础: 最终成绩 84.5%

- Slice: 最终成绩 74%

- Map: 最终成绩 96.5%

- Channel: 最终成绩 95%

第一章 Go 基础

84.5 分

第二章 Slice

74 分

第三章 Map

96.5 分

第四章 Channel

95 分

第五章 Sync

第一讲待考核

第六章 Context

待学习

第七章 Interface

待学习

第八章 反射

待学习

第九章 GMP

待学习

第十章 内存管理

待学习

第十一章 GC

待学习

基础章按原始总分换算；Slice 包含一道未回答的 20 分题；Map 与 Channel 均采用两讲等权平均。

下一讲：sync.Once 与 WaitGroup。

这两个组件其实比本讲的 Mutex 和 RWMutex 简单不少，因为它们的底层机制会大量复用你已经学习的原子状态、Mutex 和信号量。

其中 Once 最值得关注的是：为什么不能简单地用一次 CAS 就保证初始化正确完成？WaitGroup 最值得关注的则是 Add、Done、Wait 之间的并发时序，以及为什么计数归零能够唤醒所有等待者。

本轮先把 CAS 和两种锁真正掌握，不需要提前背诵后面的源码。

## 对话二｜第一讲费曼作答、批改与第二讲：Once、WaitGroup

**你：**

这是我的 Go 第五章 Sync 专项第一讲（5.1～5.7及RWMutex补充）的费曼测试答案，满分100分。请按后端初学者标准严格逐题评分，区分概念错误、知识遗漏和表达问题，重点检查 Atomic、CAS、Mutex 快慢路径、正常与饥饿模式、自旋条件、RWMutex 内部计数和并发时序。无论是否通过，不补考，直接进入第五章第二讲（5.8～5.9）：sync.Once、WaitGroup 的使用方式、底层原理、错误使用方式和真实后端业务场景。先核对教材并讲解基础概念与代码实例，再进行费曼考核，不考尚未讲过的知识。

Q1 · Atomic 基础与硬件实现（15分）
代码或场景：
var n atomic.Int64

n.Store(10)
fmt.Println(n.Add(5))
fmt.Println(n.Swap(20))
fmt.Println(n.CompareAndSwap(15, 30))
fmt.Println(n.Load())
题目：① 写出四行完整输出。
② 为什么普通 count++ 不是原子的，而 atomic.Add 可以避免丢失更新？
③ Go Atomic 主要依靠什么硬件机制？所有架构都必须使用单条机器指令吗？
④ Atomic 和 Mutex 在保护范围与竞争处理方面有什么区别？
我的回答：① 写出四行完整输出。
四行依次输出的是：15、15、false、20。具体过程是：n.Store(10) 把 n 设为 10；n.Add(5) 把 n 变成 15 并返回新值 15；n.Swap(20) 把 n 改成了 20，但返回的是被换出来的旧值 15；紧接着 n.CompareAndSwap(15, 30) 想检查 n 是不是 15，可此时 n 已经是 20 了，所以比较失败返回 false（n 保持 20 不变）；最后 n.Load() 读出 20。
② 为什么普通 count++ 不是原子的，而 atomic.Add 可以避免丢失更新？
普通的 count++ 虽然代码只有一行，但 CPU 执行时会拆成**“读取旧值 → 计算加 1 → 写回内存”**三个独立步骤，两个 Goroutine 同时跑时完全可能都读到同一个旧值 0、各自算完 1 再先后写回，导致其中一次更新被覆盖丢失（Lost Update）。而 atomic.Add 通过硬件级原子指令把整个“读-改-写”捆绑成一个不可分割的整体动作，在它完成之前其他 CPU 核心无法插手修改同一块内存，因此每次累加都不会丢。
③ Go Atomic 主要依靠什么硬件机制？所有架构都必须使用单条机器指令吗？
Go 的 Atomic 底层依靠的是 CPU 提供的硬件级原子指令与多核缓存一致性协议（而不是进操作系统内核加一把软件锁）。但并不是所有 CPU 架构都必须靠单条机器指令实现：在常见的 x86-64 架构上，通常使用带 LOCK 前缀的单条指令（如 LOCK XADD、LOCK CMPXCHG）配合缓存一致性协议来保证多核同步；而在 ARM64 等架构上，如果未启用对应的单指令原子扩展（LSE），运行时则会通过“独占加载 + 条件存储”的多条指令循环组合来实现同样的原子效果。
④ Atomic 和 Mutex 在保护范围与竞争处理方面有什么区别？
在保护范围上，Atomic 只能保护单个基本数值或指针的独立原子读写与更新（如请求计数器、状态标志位），即便多个字段各自用 Atomic，也无法保证它们整体同步更新；而 Mutex 保护的是一整段临界区代码块，能把修改多个字段或操作 Map 等复杂逻辑打包保证整体一致性。在竞争处理上，Atomic 遇到并发冲突（如 CAS 失败）时只在用户态返回失败或由代码循环重试，不会主动挂起协程；而 Mutex 抢锁失败时会先短暂自旋，还拿不到就会通过信号量把 Goroutine 挂起休眠，等锁释放后再唤醒。

Q2 · CAS 与条件更新（20分）
代码或场景：
var remaining atomic.Int64

// 假设 remaining 初始值为 1
func acquire() bool {
if remaining.Load() > 0 {
remaining.Add(-1)
return true
}
return false
}
题目：① 假设 G1、G2 同时调用 acquire，remaining 是否可能变成 -1？请写出具体执行时序。
② 为什么两个原子操作组成的业务逻辑仍然可能出现竞态？
③ 请使用 CAS 循环修复 acquire 函数，解释 CAS 失败后为什么需要重新读取和判断。
④ 什么是 ABA 问题？CAS 循环在高竞争情况下有什么缺点？
我的回答：完全可能变成 -1。具体出错时序是：初始 remaining = 1；时刻 T1，G1 执行 remaining.Load() 读到 1，判断 1 > 0 成立，正准备往下走；时刻 T2，G2 也执行 remaining.Load() 读到 1，同样判断 1 > 0 成立；时刻 T3，G1 执行 remaining.Add(-1) 把值扣成 0 并返回 true；时刻 T4，已经通过了 if 检查的 G2 接着执行 remaining.Add(-1)，在 0 的基础上再减 1，最终导致 remaining 变成 -1，而且 G1 和 G2 两个人都以为自己抢到了那唯一的一个名额
因为 Load() 自己是原子的、Add(-1) 自己也是原子的，但“先 Load() 判断、再 Add(-1) 扣减”这两步合在一起并不是原子的。它们俩之间存在时间缝隙，其他协程完全可以在你刚检查完 > 0、还没来得及执行扣减的瞬间插进来修改同一个变量——这就是典型的 Check-Then-Act（先检查再操作）竞态问题，单个步骤有原子性保护，不代表把它们拼起来的整段业务逻辑也天然具备原子性
修复方法是用 for 循环配合 CompareAndSwap（代码见下方）：每次先读出当前值 old，如果已经 <= 0 直接放弃返回 false，否则用 CompareAndSwap(old, old-1) 尝试原子抢占，成功就返回 true。之所以 CAS 失败后必须回到循环开头重新读取和判断，是因为 CAS 失败意味着在你刚才读出 old 之后、执行交换之前，已经有别的协程抢先改掉了 remaining 的值——它现在可能已经变成 0（名额没了）或者变成了其他数，此时旧的 old 已经彻底过期，必须重新 Load() 最新值并再检查一次 old <= 0，才能既保证不死循环，又保证名额归零后立刻收手、绝不超卖
func acquire() bool {
for {
old := remaining.Load()
if old <= 0 {
return false
}
if remaining.CompareAndSwap(old, old-1) {
return true
}
}
}
ABA 问题指的是：G1 读到某个变量的旧值是 A，但在它准备执行 CAS(A, C) 之前，另一个协程 G2 先把值从 A 改成了 B，紧接着又把 B 改回了 A；等到 G1 执行 CAS(A, C) 时，只看见当前值还是 A 便直接修改成功了，完全察觉不到中间其实经历过 A → B → A 的变化（如果业务在乎“期间是否被别人动过”，通常会把版本号和值打包一起做 CAS，或者直接加锁）。而 CAS 循环在高竞争下的主要缺点是：当大量协程同时争抢同一个变量时，每次只有一个能成功，其余失败的协程会在 for 循环里不停空转重试，不仅白白消耗大量 CPU 资源，还会引发频繁的多核缓存一致性通信，这种情况下性能反而不如用 Mutex 把抢不到的协程挂起休眠

Q3 · Mutex 底层结构与快慢路径（15分）
代码或场景：
var mu sync.Mutex

// G1
mu.Lock()
// 执行临界区

// G2
mu.Lock()
题目：假设 G1 已取得锁，G2 随后申请锁。
① Mutex 的核心 state 与 sema 分别有什么作用？state 中编码了哪些信息？
② 解释 G1 无竞争时的 Fast Path，以及 G2 竞争失败后的 Slow Path。
③ 为什么说 Mutex 底层是原子操作与信号量的协作？
④ Mutex 等待时必须一直占用 OS 线程吗？为什么？
我的回答：state（一个 32 位整数）负责记录和协调锁的实时状态，Runtime 巧妙地把 4 项信息打包编码进了这同一个整数里：最低位 mutexLocked 表示锁是否已被占用；第 1 位 mutexWoken 表示是否有等待者已被唤醒（避免解锁时重复多叫醒人）；第 2 位 mutexStarving 表示锁当前是否处于饥饿模式；从第 3 位开始的高 29 位则用来统计当前正在排队等待的 Goroutine 数量（这样一次 CAS 就能同时修改多个状态）。而 sema（无符号 32 位整数）则是配合 Runtime 信号量机制使用的字段，负责在抢锁彻底失败时把 Goroutine 挂起休眠，以及在解锁时唤醒排队的 Goroutine。
当锁没人用（state == 0）时，G1 调用 Lock() 会走 Fast Path（快路径）：直接用一次原子操作 CAS(&m.state, 0, mutexLocked) 把锁定位置 1，成功就瞬间拿到锁直接返回，全程零排队、零挂起开销。而当 G1 已经拿着锁、G2 随后调用 Lock() 时，快路径的 CAS 必然失败，G2 便会掉进 Slow Path（慢路径）：它先看自己符不符合条件短暂自旋几下，试着等 G1 马上解锁就顺手抢过来；如果自旋完依然拿不到锁，G2 就会用 CAS 把 state 里的等待者计数加 1，然后通过信号量 sema 把自己挂起休眠，直到将来被唤醒后，再根据锁当时是正常模式还是饥饿模式来重新竞争或直接接管锁的所有权。
因为两者在 Mutex 里各司其职、缺一不可：**原子操作（CAS）**负责用极低的成本在用户态完成抢锁，以及安全地更新 state 里的各种标志位和排队计数（没有竞争或者短暂自旋能解决的场景，光靠 CAS 就能搞定）；但如果彻底抢不到锁，只靠 CAS 循环自旋就会把 CPU 烧干，这时候就必须交由 Runtime 信号量（sema） 出面，把抢不到锁的 Goroutine 放进等待队列挂起休眠、让出 CPU，等到持锁方 Unlock 时再通过信号量把休眠者唤醒——原子操作管“快抢与记账”，信号量管“休眠与叫醒”，共同撑起了整把锁。
不需要一直占用 OS 线程。 当 G2 抢锁失败进入 sema 信号量挂起时，Go Runtime 会把处于等待状态的 Goroutine（G） 与它原本所在的那条 操作系统线程（M） 彻底解绑并让出 CPU；这条操作系统线程不会傻站着陪 G2 一起等锁，而是立刻去运行队列里拉取其他可运行的 Goroutine 继续干活，直到将来 G1 释放锁并唤醒 G2 时，调度器才会再重新给 G2 安排空闲的 OS 线程继续执行。

Q4 · 正常模式、饥饿模式与自旋（20分）
代码或场景：
G1：当前持有 Mutex
G2：已经阻塞在等待队列中
G3：已经阻塞在等待队列中
G4：刚刚到达，正在 CPU 上执行

现在 G1 调用 Unlock()。
题目：① 正常模式下 G2 被唤醒之后，G4 是否可能抢先获得锁？为什么？
② 饥饿模式下，锁所有权如何移交？新到达者如何处理？
③ 等待超过 1ms 是否意味着 Mutex 会立即切换到饥饿模式？什么时候可能退出饥饿模式？
④ 什么是自旋？Go 为什么限制自旋次数以及适用条件？
⑤ Mutex 自旋与 for + select 空 default 的忙循环有什么区别？
我的回答：完全可能。因为在正常模式下，G1 调用 Unlock() 唤醒 G2，只是把 G2 从休眠队列里捞出来变成 Runnable（可运行）状态去等调度，并不会直接把锁交给 G2，G2 醒来后还得自己再通过 CAS 去抢锁；而此刻刚到达的 G4 正在 CPU 上热乎乎地运行着，不用经历任何“唤醒→等调度上 CPU”的延迟，顺手一个 CAS 往往比刚睡醒的 G2 更快一步把锁抢走（如果 G2 这次没抢过 G4，会被重新放回等待队列的最前面）。
进入饥饿模式后，G1 调用 Unlock() 时会直接把锁的所有权手递手移交给等待队列队头的等待者（也就是 G2），G2 被唤醒后无需再参与抢锁竞争，直接就持有了这把锁；与此同时，所有新到达的 Goroutine（如 G4）即便此时正跑在 CPU 上且锁看起来刚要释放，也绝不允许在饥饿模式下自旋或插队抢锁，必须老老实实把自己挂到等待队列的末尾去排队休眠。
并不会在 1ms 到达的那一刻“立即”切换。Go Runtime 内部并没有一个专门的定时器在 1ms 一到就自动改写锁状态；所谓的 1ms 只是一个检查条件——只有当某个等待者（比如 G2）在慢路径里被唤醒、再次尝试抢锁或处理状态时，发现自己累计等待时间已经超过了 1ms（且锁仍被占用等条件满足），它才会顺手通过 CAS 推动 Mutex 切入饥饿模式。而当某个等待者最终拿到锁并发现以下任一情况时，就会退出饥饿模式恢复正常模式：第一，自己已经是等待队列里的最后一个等待者（后面没人排队了）；或者第二，自己这次等待的时间还不足 1ms。
自旋（Spinning）是指协程在抢锁失败时，先不急着调用信号量把自己挂起休眠，而是在原地执行极短的空转等待并重试抢锁，赌的是“持锁者马上就会解锁”，从而省去一次挂起和唤醒的调度开销。但因为自旋会实打实地消耗 CPU，如果赌输了只会白烧资源，所以 Go 对自旋做了极其保守的限制：不仅严格限制了最多自旋次数，还要求必须同时满足多核并行条件（如 GOMAXPROCS > 1 且还有其他正在运行的 P，说明持锁者才可能真的在另一个核上干活并马上放锁）、当前本地运行队列为空（不会耽误其他排队的协程）、且 Mutex 未处于饥饿模式等条件，才允许自旋。
两者虽然都会占用 CPU，但本质完全不同：Mutex 自旋是 Go Runtime 在底层可控范围内的短暂优化，它有严格的最大次数上限，并且会主动感知多核调度负载，只要几次之内抢不到锁就立刻收手挂起休眠，用一点点可控的 CPU 成本去换掉昂贵的协程挂起开销；而业务代码里写的 for + select 带空 default 是无休止的死循环（Busy Loop），既没有次数上限也不看调度器脸色，只要 Channel 一直没数据，协程就会死霸着 CPU 疯狂空转，极易把整台服务的 CPU 跑满。

Q5 · RWMutex 底层实现与计数时序（20分）
代码或场景：
令 M = 1 << 30
初始 readerCount = 0
初始 readerWait = 0

步骤 1：R1 获取 RLock
步骤 2：R2 获取 RLock
步骤 3：W1 申请 Lock，登记等待状态
步骤 4：R3 申请 RLock
步骤 5：R1 执行 RUnlock
步骤 6：R2 执行 RUnlock
步骤 7：W1 取得写锁并执行 Unlock
步骤 8：R3 最终执行 RUnlock
题目：假设各步骤的相关状态更新均已完成，且没有额外竞争者。
① RWMutex 中 w、readerCount、readerWait、readerSem、writerSem 分别有什么作用？
② 请逐步写出上述八个步骤完成后的 readerCount 和 readerWait。
③ R3 为什么不能在步骤 4 直接进入读临界区？它是否会增加 readerWait？
④ 谁负责唤醒 W1？谁负责唤醒 R3？
⑤ RWMutex 为什么不能直接从读锁升级为写锁？
我的回答：w 是一把普通的 sync.Mutex，用来保证同一时间最多只能有 1 个写者进来与读者协调（实现写写互斥）；readerCount 是一个身兼两职的原子计数器，正数时记录当前读者人数，写者到来时减去 M 变成负数用来拦截后续新读者；readerWait 专门记录写者到达时“还需要等多少个在它之前就已经拿到读锁的旧读者退出”；readerSem 是专门用来挂起和唤醒被写者拦住的新读者的信号量；writerSem 则是专门用来挂起和唤醒正在等旧读者退出的写者的信号量。
初始为 0, 0；步骤 1（R1 读锁）：readerCount = 1, readerWait = 0；步骤 2（R2 读锁）：readerCount = 2, readerWait = 0；步骤 3（W1 申请写锁，减去 M 并把当时 2 个旧读者记入等待）：readerCount = 2 - M, readerWait = 2；步骤 4（R3 申请读锁，加 1 发现仍为负于是阻塞）：readerCount = 3 - M, readerWait = 2；步骤 5（R1 释放读锁，两个计数各减 1）：readerCount = 2 - M, readerWait = 1；步骤 6（R2 释放读锁，两个计数各减 1）：readerCount = 1 - M, readerWait = 0；步骤 7（W1 干完活解锁，加上 M 恢复正数）：readerCount = 1, readerWait = 0；步骤 8（R3 被唤醒读完后最终释放读锁）：readerCount = 0, readerWait = 0
R3 不能在步骤 4 直接进去，是因为步骤 3 里 W1 已经把 readerCount 减去了 M，R3 执行 readerCount.Add(1) 后看到的结果是 3 - M（依然 < 0），说明已经有写者在排队等了，必须把 R3 拦下来挂在 readerSem 上等待，否则如果源源不断有新读者插队，写者 W1 就会被永远饿死。同时，R3 绝对不会增加 readerWait，因为 readerWait 只统计 W1 到达之前就已经拿到锁的旧读者（R1 和 R2）；如果把后来被拦住的 R3 也算进 readerWait，那 R3 在等 W1 放行、W1 又在等 R3 退出，两人就会直接互相死锁。
最后一个退出的旧读者 R2 负责唤醒 W1——因为在步骤 6 中 R2 调用 RUnlock() 时把 readerWait 从 1 减到了 0，说明挡在 W1 前面的旧读者已经全部清场，于是 R2 会通过 writerSem 把 W1 叫醒；而 写者 W1 负责唤醒 R3——在步骤 7 中 W1 干完活调用 Unlock()，把 readerCount 加上 M 恢复成正数 1 后，发现有 1 个被自己挡在门外的等待读者，于是通过 readerSem 把 R3 唤醒。
因为不释放读锁就直接申请写锁会导致自我死锁。如果当前 Goroutine 已经拿着 RLock() 还没放手，紧接着又去调用 Lock() 申请写锁，写锁逻辑会把当前这个 Goroutine 自己也算作一个“尚未退出的旧读者”（导致 readerWait 至少为 1），于是它就会通过 writerSem 把自己挂起休眠，苦苦等待那个旧读者去调用 RUnlock()；可那个旧读者就是它自己，此刻正死死卡在 Lock() 这一行动弹不得，永远走不到后面的 RUnlock()，从而彻底死锁

Q6 · 真实后端业务并发保护（10分）
代码或场景：
type Cache struct {
mu sync.RWMutex
data map[string]*Product
}

func (c *Cache) Get(key string) *Product {
c.mu.RLock()
defer c.mu.RUnlock()
return c.data[key]
}

// 调用方
p := cache.Get("apple")
p.Stock--
题目：① Get 已经使用了读锁，为什么调用者修改 p.Stock 仍可能存在数据竞争？
② 如何设计一个并发安全的库存检查与扣减方法？请说明为什么检查和扣减需要处于同一个临界区。
③ 如果一个包含 Mutex 的结构体使用值接收者而不是指针接收者，会有什么风险？
④ 如果服务部署了多个进程，每个进程都有自己的 Mutex，能否仅依靠它保证数据库中的库存不被超卖？
我的回答：因为 Get() 里的 RLock() 和 RUnlock() 只保护了“去 c.data 这个 Map 里查出指针”的那一瞬间，一旦 Get() 返回，读锁就已经释放了；而且它返回的是指向堆上共享 Product 对象的指针，多个调用方完全可以同时拿到指向同一个 Product 实例的指针，随后大家在没有任何锁保护的外部代码里一起执行 p.Stock--，就会同时读写同一块内存地址，直接引发数据竞争和库存丢失更新完了
正确的做法是不把裸指针暴露给外部随意修改，而是直接在结构体上提供一个封装好的扣减方法（如 Deduct），在方法内部用写锁 c.mu.Lock() 把“查找商品 → 判断库存是否足够 → 扣减库存”整个流程全部包进同一把锁的临界区里（见下方代码）。之所以检查和扣减必须处于同一个临界区，是为了防止经典的 Check-Then-Act 竞态：如果先加读锁检查完库存够了就解锁，再重新申请写锁去扣减，在两次加锁之间的缝隙里完全可能有另一个请求抢先一步把库存扣光，导致你的请求接着进来把库存强行扣成负数、造成超卖对
func (c *Cache) Deduct(key string, n int) bool {
if n <= 0 {
return false
}
c.mu.Lock()
defer c.mu.Unlock()

p, ok := c.data[key]
if !ok || p.Stock < n {
return false
}
p.Stock -= n
return true
}
使用值接收者（比如 func (c Cache) Deduct()）在每次调用方法时，都会把整个结构体连同里面的 sync.Mutex 按值完整复制出一份全新的副本。这会带来两个严重后果：第一，方法里修改的只是临时副本的字段，调用方原结构体的数据根本没变；第二，更致命的是锁也被复制成了另一把毫无关系的临时锁，不同协程各自锁着各自手里的新副本，完全起不到互斥保护的作用——而且 Go 明确禁止复制已经使用过的 Mutex，复制内部带有锁状态的 Mutex 还会破坏同步状态机导致异常
绝对不能。sync.Mutex、sync.RWMutex 和 atomic 全都是单机进程内的内存同步原语，进程 A 里的 Mutex 只能拦住进程 A 自己的 Goroutine，对进程 B 或另一台机器上的进程 C 毫无约束力；当多台实例同时收到请求、各自通过了本地锁去读写同一个数据库时，依然会出现经典的跨进程并发超卖。在多进程或分布式部署场景下，必须依靠数据库自身的原子条件更新（例如 UPDATE ... SET stock = stock - ? WHERE id = ? AND stock >= ?）、数据库行锁事务或 Redis 分布式锁等跨进程协调机制来保证库存不超卖你

显示更多


**ChatGPT：**

### 一、Sync 第一讲费曼考核评分

第五章 Sync · 第一讲

### 94 / 100

后端初学者标准 · 严格评分

优秀

Q1 Atomic 基础

14/15

Q2 CAS 与条件更新

20/20

Q3 Mutex 快慢路径

14/15

Q4 Mutex 模式与自旋

18/20

Q5 RWMutex 内部实现

20/20

Q6 业务并发保护

8/10

这次整体表现很好。尤其值得肯定的是，你已经不只是会背 Atomic、Mutex 的定义，而是能够把 CAS、等待队列、Goroutine 调度、RWMutex 的计数变化联系起来进行推演。

#### Q1 · Atomic 基础与硬件实现：14/15

概念正确，扣 1 分用于纠正硬件实现的表达。

四行输出完全正确：

纯文本

15
15
false
20

四个 API 的返回值也没有混淆。

关于硬件机制，你已经知道 x86-64 和 ARM64 的实现差异，属于比较扎实的回答。

需要纠正的是：

在它完成之前其他 CPU 核心无法插手修改同一块内存。

这个说法略显绝对。

Atomic 保证的是特定原子操作的不可分割性，以及相应的内存同步语义，并不是把整块内存冻结，也不阻止其他 Goroutine 执行其他操作。

尤其要记住：

Go

```
atomic.AddInt64(&n, 1)
n++ // 不要混合使用普通非原子访问
```

如果其他 Goroutine 对同一个变量进行不受同步保护的普通读写，依然可能产生数据竞争。

#### Q2 · CAS 与条件更新：20/20

满分

这道题完全正确。

你准确构造了：

纯文本

G1 Load → 1
G2 Load → 1
G1 Add(-1) → 0
G2 Add(-1) → -1

CAS 修复也完全正确：

Go

```
func acquire() bool {
    for {
        old := remaining.Load()

        if old <= 0 {
            return false
        }

        if remaining.CompareAndSwap(old, old-1) {
            return true
        }
    }
}
```

尤其是你能够解释 CAS 失败之后为什么必须重新读取，而不是继续使用旧值。

ABA 和高竞争下的缓存一致性开销也回答得很好。

这里不扣分。

#### Q3 · Mutex 底层结构与快慢路径：14/15

整体正确。

你准确解释了：

-

state 的四种编码信息。

-

sema 的等待与唤醒作用。

-

Fast Path 的 CAS。

-

Slow Path 的有限自旋、等待者登记、信号量挂起。

-

Atomic 和 Runtime Semaphore 的分工。

扣 1 分在第四问的措辞：

G 与它原本所在的 M 彻底解绑。

更准确的理解是：

G 进入等待状态后，不再占用原来执行它的 M；M 可以继续执行其他 Goroutine。等 G 被唤醒后，它会重新进入可运行状态，由调度器安排到可用的 P/M 上继续执行。

不应理解成 G 必须重新绑定一条全新的 OS 线程，也不保证恢复执行时仍然使用原来的 M。

#### Q4 · 正常模式、饥饿模式与自旋：18/20

你的正常模式和饥饿模式时序推演非常准确。

特别是以下几点：

-

G2 被唤醒不代表已经获得锁。

-

G4 可能抢先获得锁。

-

正常模式下竞争失败的旧等待者可能重新插入等待队列前部。

-

饥饿模式下通过所有权移交减少插队。

-

1ms 是判断阈值，不是定时器自动切换。

-

自旋必须考虑调度状态。

扣 2 分主要有两个细节：

第一，自旋条件的表达还可以更准确。

不仅是 GOMAXPROCS > 1、其他 P 正在运行和本地运行队列为空，还需要考虑没有空闲 P、没有其他 M 正在自旋等 Runtime 条件，以及自旋次数上限。

第二，业务层 Busy Loop 并不是完全无法被 Go 调度器抢占。

Go 运行时具有异步抢占机制，因此不能说它必然永远霸占一条 OS 线程。真正的问题是它会持续消耗 CPU，造成无意义的调度与计算开销。

#### Q5 · RWMutex 底层实现与计数时序：20/20

满分

这是本轮最出色的一题。

你的计数推演全部正确：

步骤

readerCount

readerWait

初始

0

0

R1 获取读锁

1

0

R2 获取读锁

2

0

W1 登记写锁

2 − M

2

R3 等待读锁

3 − M

2

R1 释放读锁

2 − M

1

R2 释放读锁

1 − M

0

W1 释放写锁

1

0

R3 释放读锁

0

0

你也正确解释了：

-

readerCount 为什么使用负数编码写者等待状态。

-

R3 为什么不能直接进入读临界区。

-

R3 为什么不计入 readerWait。

-

最后一个旧读者如何通过 writerSem 唤醒 W1。

-

W1 如何通过 readerSem 唤醒 R3。

-

为什么读锁升级会自我死锁。

这已经达到可以在面试中解释 RWMutex 核心源码的水平。

#### Q6 · 真实后端业务并发保护：8/10

前三个问题基本正确，第四个问题完全正确。

但有一个值得认真纠正的工程问题。

你写的 Deduct() 内部使用写锁是正确的：

Go

```
func (c *Cache) Deduct(key string, n int) bool {
    if n <= 0 {
        return false
    }

    c.mu.Lock()
    defer c.mu.Unlock()

    p, ok := c.data[key]
    if !ok || p.Stock < n {
        return false
    }

    p.Stock -= n
    return true
}
```

但是，你原来的 Get() 仍然返回裸指针：

Go

```
func (c *Cache) Get(key string) *Product {
    c.mu.RLock()
    defer c.mu.RUnlock()

    return c.data[key]
}
```

这意味着外部仍然可以：

Go

```
p := cache.Get("apple")
p.Stock--
```

因此，Deduct() 内部的写锁不能保证整个 Product 对象的并发安全。

真正完整的解决方案应该同时修改 Get：

Go

```
func (c *Cache) Get(key string) (Product, bool) {
    c.mu.RLock()
    defer c.mu.RUnlock()

    p, ok := c.data[key]
    if !ok {
        return Product{}, false
    }

    return *p, true // 返回副本
}
```

这样外部修改得到的 Product 副本，就不会影响缓存里的共享对象。

如果业务需要修改库存，则只能调用封装好的 Deduct()。

这是本题最重要的遗漏，扣 2 分。

#### 本轮薄弱点总结

领域

当前状态

后续安排

Atomic、CAS

扎实

暂不单独补课

Mutex Fast/Slow Path

扎实

后续结合 WaitGroup

Mutex 正常/饥饿模式

基本扎实

记住精确切换条件

RWMutex 内部计数

扎实

无需补考

Goroutine 与 M 的调度关系

有轻微表达问题

GMP 章节再深化

共享指针逃逸与锁保护范围

需要注意

后端业务题继续强化

第一讲正式结束，不补考。

下面按照你的学习规划，直接进入第五章第二讲。

### 二、教材核对：第五章第二讲 5.8～5.9

我已经重新读取《Golang 面试题 _ 小林coding.pdf》第 40～42 页，没有直接沿用上一讲的记忆。

本讲严格对应教材的两个知识点：

教材编号

题目

核心知识

5.8

sync.Once 的作用及底层实现

done 标志位、Mutex、原子操作、双重检查

5.9

WaitGroup 怎样实现协程等待

Add、Done、Wait、原子计数器、信号量

教材第 40～41 页重点讲 Once 的原子快速检查和 Mutex 慢路径；第 41～42 页重点讲 WaitGroup 的 64 位状态和信号量。

Golang面试题 _ 小林coding.pdf

另外，我核对了当前 Go 官方文档和源码，发现有两处版本差异值得提前说明：

-

教材的 Once 结构使用 done uint32，当前 Go 1.27.5 源码使用 done atomic.Bool，并增加了 noCopy。核心算法没有改变。

GitHub+1

-

教材将 WaitGroup 的状态描述为高 32 位计数器、低 32 位等待者数量。当前实现仍保留这两个核心计数，但额外使用一个 bit 记录 synctest bubble 关联状态。

GitHub

接下来先掌握教材内容，再补充这些现代实现差异。

### 三、5.8 sync.Once：为什么一个函数只能执行一次？

#### 5.8.1 Once 解决什么问题？

假设我们正在开发 EviEpoch Agent Memory 服务。

系统启动时，需要初始化一个全局的记忆检索引擎：

Go

```
func InitSearchEngine() {
    // 加载配置
    // 初始化 Embedding Client
    // 初始化 BM25 检索器
    // 初始化 Reranker
}
```

这个初始化过程可能比较昂贵。

如果多个 HTTP 请求同时到达，并且都发现检索引擎还没有初始化，就可能发生：

纯文本

G1：发现没有初始化 → 开始初始化
G2：发现没有初始化 → 开始初始化
G3：发现没有初始化 → 开始初始化

最终初始化三次，浪费资源，甚至可能产生多个不一致的全局实例。

我们希望实现：

无论多少个 Goroutine 同时请求初始化，初始化函数只执行一次，而且所有调用者都必须等初始化完成之后才能继续使用初始化结果。

这就是 sync.Once。

基本使用：

Go

```
var once sync.Once

func Init() {
    once.Do(func() {
        fmt.Println("Initialize")
    })
}
```

无论调用多少次：

Go

```
Init()
Init()
Init()
```

只会打印一次：

纯文本

Initialize

注意，Once 保证的是每个 Once 实例只执行一次，而不是整个程序中的每个函数只执行一次。

例如：

Go

```
var onceA sync.Once
var onceB sync.Once

onceA.Do(init)
onceB.Do(init)
```

这里 init 仍然可能执行两次，因为它们属于两个不同的 Once 实例。

如果同一个 Once 被传入不同函数：

Go

```
var once sync.Once

once.Do(initA)
once.Do(initB)
```

只有第一次调用对应的函数会执行，第二个函数不会执行。

官方文档也明确说明了这一点。

Go Packages

#### 5.8.2 Once 的基本使用方式

结合我们的业务，写一个简单的检索引擎初始化器：

Go

```
type SearchEngine struct {
    // Dense Retriever
    // BM25 Retriever
}

var (
    once   sync.Once
    engine *SearchEngine
)

func GetSearchEngine() *SearchEngine {
    once.Do(func() {
        engine = &SearchEngine{}
        fmt.Println("Search Engine Initialized")
    })

    return engine
}
```

这样，即使多个 HTTP Handler 同时调用：

Go

```
engine := GetSearchEngine()
```

也只有一个 Goroutine 会真正执行初始化函数。

其他 Goroutine 会等待第一次初始化完成。

这里有一个重要的同步保证：

第一次调用 Do 中的初始化函数执行完成，发生在其他调用 Do 的 Goroutine 返回之前。

因此其他 Goroutine 不会在初始化尚未完成时，就通过 Once 返回并使用未初始化的结果。

这不只是一个执行次数限制，也是一个并发初始化安全机制。

Go Packages+1

#### 5.8.3 Once 底层结构

先看教材给出的简化结构：

Go

```
type Once struct {
    done uint32
    m    Mutex
}
```

它只有两个核心字段：

字段

作用

done

标记初始化是否完成

m

保证初始化过程只被一个 Goroutine 执行

这里的 done：

纯文本

0：尚未完成
1：已经完成

你应该能看出来，它和上一讲学习的 Mutex 有非常直接的关系。

但为什么既需要原子操作，又需要 Mutex？

这是 Once 最重要的地方。

#### 5.8.4 Fast Path 与 Slow Path

Once 的实现分为两个路径。

##### Once.Do 执行流程

调用 once.Do(f)

原子读取 done

Fast Path

done == 1

初始化已经完成，直接返回，不需要获取 Mutex。

Slow Path

done == 0

进入 doSlow，获取 Mutex，再次检查 done。

如果 done 仍为 0，执行 f()

f() 完成后，原子设置 done = 1

释放 Mutex，其他 Goroutine 可以返回

##### 第一阶段：Fast Path

Go

```
if !o.done.Load() {
    o.doSlow(f)
}
```

如果 done 已经为 true：

Go

```
o.done.Load() == true
```

直接返回。

为什么这里使用 Atomic，而不是每次都获取 Mutex？

因为 Once 在初始化完成之后，绝大多数调用都是读取 done 然后返回。

如果每次调用都需要：

Go

```
o.m.Lock()
o.m.Unlock()
```

就会产生没有必要的锁竞争。

因此它采用原子读取实现无锁快速路径。

##### 第二阶段：Slow Path

如果发现：

Go

```
o.done.Load() == false
```

并不意味着当前 Goroutine 一定是第一个调用者。

也可能是：

纯文本

G1：刚刚进入初始化过程
G2：也读取到 done == false
G3：也读取到 done == false

因此需要进入慢路径：

Go

```
func (o *Once) doSlow(f func()) {
    o.m.Lock()
    defer o.m.Unlock()

    if !o.done.Load() {
        defer o.done.Store(true)
        f()
    }
}
```

这里有一个非常重要的细节：

获取 Mutex 之后，必须再次检查 done。

这就是 Double-Checked Locking（双重检查锁定）。

我们按照实际时序推演。

##### 三个 Goroutine 同时调用 Once.Do

-

G1 读取 done = false

进入慢路径，获取 Mutex。

-

G2 读取 done = false

也进入慢路径，但是 Mutex 已经被 G1 持有，因此阻塞等待。

-

G3 读取 done = false

同样进入慢路径，等待 Mutex。

-

G1 再次检查 done

仍然为 false，开始执行初始化函数。

-

G1 初始化完成

将 done 原子设置为 true，然后释放 Mutex。

-

G2 获得 Mutex

再次检查 done，发现已经为 true，不再执行初始化函数。

-

G3 同理

检查 done 后直接跳过初始化。

最终只执行一次 f()

这就是 Once 的双重检查。

如果不进行第二次检查，就可能有多个 Goroutine 依次进入临界区并重复初始化。

##### 第三阶段：为什么 done 必须在 f() 完成之后设置？

这是整个 Once 实现最值得记住的一点。

假设我们错误地写成：

Go

```
func (o *Once) Do(f func()) {
    if o.done.CompareAndSwap(false, true) {
        f()
    }
}
```

表面上看，完全没有问题：

-

G1 CAS 成功。

-

G2 CAS 失败。

-

G1 执行初始化。

-

G2 不执行初始化。

但是有一个严重问题。

假设初始化函数需要 5 秒：

纯文本

T1：G1 CAS(false, true) 成功
T2：G1 开始执行 f()，初始化尚未完成
T3：G2 CAS 失败，直接返回 Do()
T4：G2 开始使用全局 SearchEngine
T5：G1 还在初始化中

错误实现

G2 虽然没有重复初始化，却可能在初始化完成之前就开始使用对象。

因此，CAS 抢占执行资格并不能单独满足 Once 的完整语义。

Once 不仅要保证 f 只执行一次，还必须保证其他调用者返回时，f 已经执行完成。

所以真正的实现需要：

-

Atomic 负责快速判断是否已经完成。

-

Mutex 负责协调正在初始化的多个调用者。

-

初始化完成之后才设置 done。

-

其他调用者获取 Mutex 后重新检查 done。

这也是官方源码专门指出的错误 CAS 实现及其原因。

GitHub

#### 5.8.5 Once 的几个高频陷阱

##### 陷阱一：初始化函数 panic 之后会怎样？

这是很容易被忽略的问题。

例如：

Go

```
var once sync.Once

func initConfig() {
    panic("config error")
}
```

第一次调用：

Go

```
once.Do(initConfig)
```

会触发 panic。

但之后再次调用：

Go

```
once.Do(initConfig)
```

不会重新执行 initConfig。

为什么？

当前实现将：

Go

```
defer o.done.Store(true)
```

放在初始化函数执行之前。

即使 f() 发生 panic，Go 也会执行 defer，因此 done 仍然会被设置为 true。

官方文档明确规定：如果 f panic，Once 会认为它已经返回，后续调用不再执行 f。

GitHub+1

所以 Once 不适合直接实现需要自动重试的初始化逻辑。

##### 陷阱二：Do 内部再次调用同一个 Once

Go

```
var once sync.Once

func initConfig() {
    once.Do(func() {
        fmt.Println("Nested")
    })
}

func main() {
    once.Do(initConfig)
}
```

这会发生什么？

-

外层 Do 已经获取 Mutex。

-

外层开始执行 initConfig。

-

内层 Do 发现 done 仍然为 false。

-

内层进入慢路径，尝试获取同一把 Mutex。

-

但是 Mutex 不支持重入。

于是形成死锁。

##### 陷阱三：复制 Once

Go

```
var once1 sync.Once

once1.Do(initConfig)

once2 := once1
```

不允许在首次使用之后复制 Once。

原因和 Mutex 一样：内部状态涉及已经建立的同步关系，复制会破坏其一致性。

当前源码也包含 noCopy，辅助 go vet 发现这种问题。

GitHub

##### 陷阱四：初始化失败需要重试

考虑真实业务：

Go

```
var (
    once   sync.Once
    client *Client
    initErr error
)

func GetClient() (*Client, error) {
    once.Do(func() {
        client, initErr = NewClient()
    })

    return client, initErr
}
```

如果 NewClient() 第一次因为网络错误失败，那么后续调用依然不会重新执行。

因此所有调用者都会得到同一个初始化错误。

这在某些业务里是合理的，例如配置加载失败后整个服务应该停止工作。

但如果你希望网络短暂失败后可以自动重试，就不应该直接使用 Once 实现重试机制，而应该设计可重试的状态机或互斥保护的初始化流程。

### 四、5.9 WaitGroup：怎样等待一组 Goroutine 全部结束？

#### 5.9.1 WaitGroup 解决什么问题？

回到 EviEpoch 的记忆检索业务。

一个 Search 请求可能同时需要：

-

Dense Retriever：向量检索。

-

BM25 Retriever：关键词检索。

两个检索任务之间没有严格的先后依赖。

如果顺序执行：

Go

```
denseHits := searchDense(query)
bm25Hits := searchBM25(query)

fuse(denseHits, bm25Hits)
```

总耗时近似：

T=Tdense+Tbm25T=T_{dense}+T_{bm25}T=Tdense​+Tbm25​

如果两个任务并行执行，则理想情况下：

T≈max⁡(Tdense,Tbm25)T\approx\max(T_{dense},T_{bm25})T≈max(Tdense​,Tbm25​)

但并行之后，主 Goroutine 如何知道两个任务都完成了？

不能直接这样写：

Go

```
go searchDense(query)
go searchBM25(query)

fuse(denseHits, bm25Hits)
```

因为主 Goroutine 可能还没有等到结果，就已经执行 fuse 了。

我们需要一个同步机制：

启动一组 Goroutine，等它们全部执行完毕，再继续往下走。

这就是 sync.WaitGroup。

#### 5.9.2 三个核心 API

Go

```
var wg sync.WaitGroup
```

WaitGroup 的零值可以直接使用，不需要初始化。

方法

作用

Add(delta)

增加或减少任务计数

Done()

将任务计数减 1

Wait()

阻塞等待任务计数归零

最经典的使用方式：

Go

```
var wg sync.WaitGroup

wg.Add(3)

for i := 0; i < 3; i++ {
    go func(id int) {
        defer wg.Done()

        process(id)
    }(i)
}

wg.Wait()

fmt.Println("All tasks finished")
```

执行逻辑：

纯文本

Add(3)
│
├── G1 执行任务，Done()
│
├── G2 执行任务，Done()
│
└── G3 执行任务，Done()
│
▼
计数归零
│
▼
Wait 返回
│
▼
All tasks finished

这里有一个必须记住的等价关系：

Go

```
wg.Done()
```

等价于：

Go

```
wg.Add(-1)
```

而：

Go

```
wg.Add(2)
```

表示增加两个待完成的任务。

Wait() 不关心这些任务是谁，也不关心它们的执行顺序，只关心计数什么时候归零。

#### 5.9.3 WaitGroup 的底层结构

教材给出的结构是：

Go

```
type WaitGroup struct {
    noCopy noCopy

    state atomic.Uint64

    sema uint32
}
```

这三个字段是本题重点。

字段

作用

noCopy

辅助静态检查，避免首次使用后复制 WaitGroup

state

保存任务计数和等待者数量

sema

通过 Runtime 信号量实现 Goroutine 挂起与唤醒

其中最重要的是 state。

##### 64 位 state 如何编码？

教材中的简化理解：

##### WaitGroup.state（教材版本）

举个例子：

纯文本

counter = 3
waiterCount = 2

意味着：

-

还有三个任务没有完成。

-

已经有两个 Goroutine 调用 Wait 并阻塞。

为什么要将两个计数放进一个 64 位原子变量？

因为 Runtime 需要同时协调任务完成数量与等待者数量，避免两个计数器分开更新时产生复杂的同步竞态。

##### 当前 Go 实现的补充

当前 Go 1.27.5 实现仍使用 atomic.Uint64 和 sema，但增加了一个用于 testing/synctest 的关联标志位。

因此当前布局可以理解为：

-

高 32 位：任务计数器。

-

中间 1 位：synctest bubble 标志。

-

低 31 位：等待者计数。

这只是源码实现细节，不影响你对教材中两个核心计数的理解。

GitHub+1

#### 5.9.4 WaitGroup.Wait() 底层如何工作？

假设：

Go

```
wg.Add(3)
wg.Wait()
```

此时还有三个任务没有完成。

Wait 的主要工作可以简化为：

-

原子读取 state。

-

检查任务计数是否为 0。

-

如果不为 0，就通过 CAS 增加等待者计数。

-

调用 Runtime 信号量，将当前 Goroutine 挂起。

-

等待任务计数归零后被唤醒。

-

返回。

注意：它不会在循环里一直检查计数、疯狂占用 CPU。

这与我们前面学习的 Mutex 和 Channel 一样，都会利用 Runtime 的挂起与唤醒机制。

#### 5.9.5 Done 如何唤醒所有等待者？

现在三个任务都完成：

纯文本

初始 counter = 3

G1 Done → 2
G2 Done → 1
G3 Done → 0

当最后一个 Done 把计数减为 0 时，Runtime 会检查是否存在等待者。

如果有两个 Goroutine 正在 Wait：

纯文本

Waiter Count = 2

就会通过信号量释放两个等待者，使它们都能够恢复执行。

##### WaitGroup 最后一次 Done 的唤醒过程

counter = 1

最后一个任务正在运行

wg.Done()

原子计数器减 1

counter = 0

所有任务已经完成

检查 waiterCount

G1

Wait 返回

G2

Wait 返回

这里要特别注意：

WaitGroup 不负责等待某一个指定 Goroutine，而是等待计数器归零，并唤醒所有正在等待的 Goroutine。

底层源码中，最后一个 Done 会根据等待者数量释放相应次数的信号量，而不是只唤醒其中一个。

GitHub

#### 5.9.6 用 WaitGroup 完成 EviEpoch 并行检索

现在回到真正的后端业务。

我们希望并行执行：

-

Dense 向量检索。

-

BM25 关键词检索。

然后融合结果。

Go

```
func Search(query string) ([]Hit, error) {
    var wg sync.WaitGroup

    var denseHits []Hit
    var bm25Hits []Hit

    var denseErr error
    var bm25Err error

    wg.Add(2)

    go func() {
        defer wg.Done()

        denseHits, denseErr = searchDense(query)
    }()

    go func() {
        defer wg.Done()

        bm25Hits, bm25Err = searchBM25(query)
    }()

    wg.Wait()

    if denseErr != nil {
        return nil, denseErr
    }

    if bm25Err != nil {
        return nil, bm25Err
    }

    return fuse(denseHits, bm25Hits), nil
}
```

这里有几个值得注意的细节：

第一，为什么 Add(2) 放在 go 语句之前？

因为必须保证主 Goroutine 开始 Wait 之前，任务计数已经增加。

否则可能发生主 Goroutine 先看到计数为 0，直接返回，而两个检索任务甚至还没有登记。

第二，为什么使用 defer Done？

因为无论检索函数正常返回，还是在执行过程中通过 return 退出，都会执行 defer。

避免忘记调用 Done，导致主 Goroutine 永远阻塞。

第三，为什么可以在 Wait 之后直接读取两个结果？

因为 WaitGroup 的同步语义保证：解除 Wait 的 Done 调用，与 Wait 返回之间建立了同步关系。

因此两个检索 Goroutine 在 Done 之前写入的结果，可以在 Wait 返回后读取。

Go Packages+1

第四，WaitGroup 不会自动收集错误。

这里的 denseErr 和 bm25Err 需要自己保存。

如果希望同时支持错误传播和取消其他任务，后面可以学习 errgroup 与 Context。现在只需要知道 WaitGroup 本身没有这些功能。

### 五、WaitGroup 的常见错误

这一部分非常重要，真实后端项目里比背诵内部字段更实用。

#### 错误一：Add 放进 Goroutine 内部

错误写法

Go

```
var wg sync.WaitGroup

go func() {
    wg.Add(1)
    defer wg.Done()

    task()
}()

wg.Wait()
```

可能发生：

纯文本

T1：主 Goroutine 启动子 Goroutine
T2：主 Goroutine 执行 Wait()
T3：counter == 0，Wait 直接返回
T4：子 Goroutine 执行 Add(1)
T5：主任务已经认为所有工作结束

正确写法：

Go

```
var wg sync.WaitGroup

wg.Add(1)

go func() {
    defer wg.Done()
    task()
}()

wg.Wait()
```

当计数器为 0 时，正数 Add 必须发生在 Wait 之前。

如果 WaitGroup 已经有未完成的任务，正数 Add 可以在计数仍大于 0 时发生，但必须保证整个任务集合的生命周期设计正确。

Go Packages

#### 错误二：忘记 Done

Go

```
wg.Add(1)

go func() {
    task()
}()

wg.Wait()
```

计数器一直是 1。

主 Goroutine 永远阻塞。

正确写法：

Go

```
go func() {
    defer wg.Done()
    task()
}()
```

#### 错误三：Done 次数超过 Add

Go

```
var wg sync.WaitGroup

wg.Add(1)

wg.Done()
wg.Done()
```

第一次 Done：

纯文本

counter = 0

第二次 Done：

纯文本

counter = -1

会触发运行时 panic：

纯文本

sync: negative WaitGroup counter

#### 错误四：复制已经使用过的 WaitGroup

Go

```
var wg sync.WaitGroup

wg.Add(2)

wg2 := wg
```

这会破坏原本的计数与等待关系。

和 Mutex、Once 一样，WaitGroup 使用后不能复制。官方实现中的 noCopy 用于帮助 go vet 检查。

GitHub

#### 错误五：WaitGroup 不能实现超时与取消

考虑：

Go

```
wg.Add(1)

go func() {
    defer wg.Done()
    slowTask()
}()

wg.Wait()
```

如果 slowTask() 永远不返回，那么 Wait 就会永远等待。

WaitGroup 不会主动杀死 Goroutine，也不提供内置超时机制。

它只负责等待。

取消与超时需要通过任务自身的协作机制处理，这部分将在 Context 专项展开。

#### 错误六：WaitGroup 重复使用时机错误

假设第一批任务还没有完全结束：

Go

```
wg.Add(5)
```

等待：

Go

```
wg.Wait()
```

第一批任务全部结束后，第二批可以重新使用同一个 WaitGroup。

但必须保证上一轮所有 Wait 都已经返回，再开始新一轮计数。

不能在上一轮 Wait 还没有完全结束时，就随意开始下一轮独立任务集合。

Go Packages

#### 5.9.7 现代 Go 补充：WaitGroup.Go

这里有一个教材没有覆盖的新 API。

从 Go 1.25 开始，WaitGroup 增加了：

Go

```
wg.Go(f)
```

它将启动 Goroutine 和任务计数管理封装在一起。

例如：

Go

```
var wg sync.WaitGroup

wg.Go(func() {
    task1()
})

wg.Go(func() {
    task2()
})

wg.Wait()
```

不再需要手动：

Go

```
wg.Add(1)

go func() {
    defer wg.Done()
    task()
}()
```

不过有两个注意事项：

-

WaitGroup.Go 中的函数不能 panic。

-

如果 WaitGroup 当前为空，必须先调用 Go，再调用 Wait。

另外，旧版本 Go 不支持 WaitGroup.Go，因此面试和兼容性较强的项目中，仍然需要熟练掌握 Add、Done、Wait 三件套。

Go Packages+1

本讲以教材的 Add、Done、Wait 为主，WaitGroup.Go 作为现代 Go 的补充，不单独考核。

### 六、Once、WaitGroup、Channel、Mutex 的区别

你已经学过四个非常容易混淆的并发组件，现在把它们放在一起。

组件

核心职责

解决的问题

Mutex

互斥访问

共享变量并发修改

RWMutex

读写分离

读多写少的共享数据

Channel

通信与同步

Goroutine 之间传递任务或结果

Once

一次性执行

全局初始化、单例

WaitGroup

生命周期等待

等待一组任务完成

Atomic

原子状态操作

计数器、状态转换

尤其注意：

-

Once 不负责等待任意任务，只负责一次性执行指定函数。

-

WaitGroup 不负责传递任务结果，只负责等待任务完成。

-

Channel 不会自动保证业务处理成功或持久化。

-

Mutex 不会自动限制 Goroutine 数量。

-

WaitGroup 也不会自动限制并发数量。

例如，启动 1000 个 Goroutine：

Go

```
var wg sync.WaitGroup

for i := 0; i < 1000; i++ {
    wg.Add(1)

    go func() {
        defer wg.Done()
        task()
    }()
}

wg.Wait()
```

这只是等待 1000 个任务结束，并没有限制它们同时执行的数量。

如果希望最多只有 10 个并发任务，需要额外使用 Semaphore 或 Worker Pool。

这正好复用了 Channel 专项的知识。

### 七、Sync 第二讲面试速记

面试题

必须记住的答案

Once 是什么？

一个 Once 实例只执行一次指定函数

Once 如何实现？

Atomic Fast Path + Mutex Slow Path + Double Check

为什么不能只用 CAS？

CAS 获胜者执行 f，失败者可能提前返回

done 何时设置？

f 执行完成之后

f panic 后会重试吗？

不会，Once 认为该次调用已经完成

Once 可以重入吗？

同一个 Once 递归 Do 会死锁

Once 可以复制吗？

首次使用后不能复制

WaitGroup 是什么？

用于等待一组任务完成的计数同步机制

Add 是什么？

增加或减少任务计数

Done 是什么？

Add(-1)

Wait 是什么？

等待计数归零

WaitGroup 底层是什么？

原子状态 + Runtime 信号量

为什么 Add 在 go 前？

防止 Wait 在计数仍为 0 时提前返回

Done 太多会怎样？

计数为负，panic

WaitGroup 能取消任务吗？

不能

WaitGroup 能限制并发吗？

不能

WaitGroup 能复制吗？

首次使用后不能复制

WaitGroup.Go 是什么？

Go 1.25+ 提供的启动并登记任务的便捷方法

### 八、Sync 第二讲费曼考核

正式考核 · 100 分

本轮共六道题，严格对应教材 5.8～5.9。

按照你的学习要求，只提供一个统一答案输入框，你按 Q1～Q6 作答即可。

题目

分数

考核内容

Q1

15

Once 基础语义与并发调用

Q2

20

Once 双重检查与底层实现

Q3

15

Once 的异常、重入与工程陷阱

Q4

15

WaitGroup 基本使用与执行时序

Q5

20

WaitGroup 底层实现与 Add/Wait 竞态

Q6

15

后端并行任务与 WaitGroup 工程应用

#### Q1 · Once 基础语义（15分）

代码：

Go

```
var once sync.Once

func initConfig() {
    fmt.Println("Initialize Config")
}

func main() {
    for i := 0; i < 5; i++ {
        go func() {
            once.Do(initConfig)
        }()
    }

    time.Sleep(time.Second)
}
```

题目：

-

initConfig() 最多执行多少次？为什么？

-

如果五个 Goroutine 同时调用 Do，其他四个 Goroutine 会发生什么？

-

Once 是限制函数执行一次，还是限制整个 Once 实例只能调用一次？

-

如果使用同一个 Once 分别调用 initConfig 和 initDB，两者会执行几次？

-

Once 如何保证其他调用者不会在初始化完成之前返回？

#### Q2 · Once 底层实现（20分）

代码：

Go

```
func (o *Once) Do(f func()) {
    if !o.done.Load() {
        o.doSlow(f)
    }
}

func (o *Once) doSlow(f func()) {
    o.m.Lock()
    defer o.m.Unlock()

    if !o.done.Load() {
        defer o.done.Store(true)
        f()
    }
}
```

题目：

-

为什么 Do 需要 Fast Path 和 Slow Path 两条路径？

-

为什么进入 Slow Path 后还要再次检查 done？

-

请构造 G1、G2 同时进入 Slow Path 的执行时序，解释为什么 f 只会执行一次。

-

为什么不能简单使用 CompareAndSwap(false, true)，成功者执行 f，失败者直接返回？

-

为什么 done 必须在 f 执行完成之后设置？请结合初始化数据的可见性解释。

#### Q3 · Once 工程陷阱（15分）

代码：

Go

```
var once sync.Once

func initEngine() {
    once.Do(func() {
        fmt.Println("Nested Init")
    })
}

func main() {
    once.Do(initEngine)
    once.Do(initEngine)
}
```

题目：

-

这段代码会发生什么？为什么？

-

如果第一次执行 f() 时发生 panic，下一次调用 Do 是否会重新执行 f？

-

如果初始化失败是一个可恢复的网络错误，Once 是否适合实现自动重试？为什么？

-

为什么 Once 首次使用后不能复制？

-

在 Agent Memory 后端中，请设计一个适合使用 Once 的初始化场景，并解释为什么。

#### Q4 · WaitGroup 基本使用（15分）

代码：

Go

```
var wg sync.WaitGroup

for i := 0; i < 3; i++ {
    wg.Add(1)

    go func(id int) {
        defer wg.Done()
        process(id)
    }(i)
}

wg.Wait()

fmt.Println("All Finished")
```

题目：

-

Add、Done、Wait 分别负责什么？

-

假设三个任务完成顺序为 G2、G1、G3，请写出 counter 的变化。

-

All Finished 是否保证在三个任务全部返回之后才打印？为什么？

-

如果三个 Goroutine 都调用 Wait，最后一次 Done 会怎样处理这些等待者？

-

WaitGroup 能否保证三个任务按照启动顺序完成？

#### Q5 · WaitGroup 底层实现与并发时序（20分）

代码：

Go

```
var wg sync.WaitGroup

// G1
wg.Add(2)

// G2
wg.Wait()

// G3
wg.Done()

// G4
wg.Done()
```

题目：

-

WaitGroup 的 noCopy、state、sema 分别有什么作用？

-

教材中 64 位 state 的高 32 位和低 32 位分别保存什么？

-

如果 counter 为 2，两个 Goroutine 同时 Wait，state 中的两个计数分别如何变化？

-

当最后一个 Done 将 counter 变为 0 时，Runtime 如何唤醒所有 Wait 者？

-

为什么下面的代码存在竞态？

Go

```
go func() {
    wg.Add(1)
    defer wg.Done()
    task()
}()

wg.Wait()
```

6. 如果 Done 被多调用一次会发生什么？WaitGroup 可以在前一批 Wait 尚未全部返回时开始下一批 Add 吗？

#### Q6 · 真实后端业务应用（15分）

场景：

EviEpoch 收到一个 Memory Search 请求，需要并行执行 Dense Search 和 BM25 Search，等两个任务都完成之后再做 RRF 融合。

题目：

-

请写出使用 WaitGroup 实现并行检索的 Go 代码。

-

为什么必须在启动 Goroutine 之前完成 wg.Add(2)？

-

如何保证两个检索任务的结果在 Wait 返回之后可以安全读取？

-

如果 Dense Search 永远阻塞，WaitGroup 会发生什么？WaitGroup 能否主动取消 BM25 Search？

-

如果同时有 1000 个 Search 请求，WaitGroup 能否保证最多只有 10 个检索任务同时执行？如果不能，需要结合哪一章的知识解决？

Sync 第二讲 · 费曼答案

单一输入框

请按 Q1～Q6 顺序作答，可以写代码、执行时序和自己的理解。

0 字符提交全部答案

本讲结束后的安排： 无论本次考核成绩如何，都不补考，直接进入第五章第三讲 sync.Map，完成 Sync 专项。之后再进入 Context 专项。

参考资料：教材《Golang面试题 _ 小林coding.pdf》第 40～42 页；Go 官方 sync 包文档、Once/WaitGroup 源码及 Go Memory Model。

GitHub+3

## 对话三｜第二讲费曼作答、批改与第三讲：sync.Map

**你：**

这是我的 Go 第五章 Sync 专项第二讲（5.8～5.9）最终费曼测试答案，满分100分。请按后端初学者标准严格逐题评分，区分概念错误、知识遗漏和表达问题。特别检查 Once 双重检查、CAS-only 错误实现、panic 后的 done 状态、WaitGroup 计数器与等待者、Add/Wait 时序、最后一次 Done 唤醒所有等待者、WaitGroup 复制与重用规则，以及 EviEpoch 并行检索场景。无论是否通过，不补考，直接进入第五章第三讲 sync.Map（5.10～5.13）：先核对教材对应内容，再结合 Go 版本差异、底层原理与真实后端业务讲解，最后进行费曼考核，不考尚未讲过的知识。

initConfig() 最多只会被执行 1 次。因为这 5 个 Goroutine 调用的是同一个 once 实例的 Do 方法，sync.Once 内部通过原子标志位 done 和一把互斥锁 m 协同把关，保证对于同一个 Once 实例，无论有多少个并发协程同时调用，传入的函数都只会由最先抢到执行权的那一个协程运行一次
如果另外 4 个 Goroutine 是在第一个协程还没跑完 initConfig() 时同时调用 Do，此时 done 还是 false，它们会全部进入慢路径并阻塞在内部的 Mutex 锁上排队等待；一直等到第一个协程把 initConfig() 彻底执行完、通过 defer 把 done 设成 true 并释放锁之后，这 4 个协程才会依次拿到锁，再检查一眼发现 done 已经是 true 了，于是直接跳过 initConfig() 安心返回
Once 限制的是**“整个 Once 实例只能成功执行一次”**，而不是限制某个函数本身在全程序里只能跑一次。如果你定义了两个不同的 sync.Once 变量（比如 onceA 和 onceB）分别去调用同一个 initConfig，那 initConfig 还是会被执行两次；反过来，如果你用同一个 once 先后去调不同的函数，它也只会认准并执行第一次传入的那个函数
假设先调用 once.Do(initConfig)、后调用 once.Do(initDB)，那么 initConfig 会执行 1 次，而 initDB 会执行 0 次（根本不会运行）。因为 initConfig 一旦执行完，这个 once 实例内部的 done 标记就已经永久变成了 true，后面再拿着同一个 once 去调用 Do(initDB) 时，在 Fast Path 一眼看到 done == true 就直接返回了，根本不会理会你新传进去的 initDB
靠的是**“锁拦截 + 完成后再改标志”的双重保障：首先，只要初始化还没结束（done 为 false），所有后续调用者都必须去抢同一把 Mutex 锁，在第一个协程跑完 f() 之前锁一直不放，其他调用者只能全部堵在门外；其次，标志位 done 是通过 defer o.done.Store(true) 保证在 f() 彻底执行返回之后**才被设成 true 的，因此只要有人能通过 Do() 返回，就一定意味着初始化动作已经全部完成且内存结果对它可见。
因为在整个程序运行期间，初始化只发生最开始的那 1 次，之后成千上万次调用 Do() 时初始化早就已经完成了。如果每次调用都傻傻去调用 o.m.Lock() 加锁再解锁，就会把本来纯只读的场景硬生生拖进锁竞争里，白白浪费性能；拆成两条路径后，初始化一旦完成，后续所有调用在 Fast Path 只需做一次无锁的原子读取 o.done.Load() 看到 true 就直接返回，只有最开始还没完成初始化的极少数并发协程才需要走进带 Mutex 锁的 Slow Path 排队协调。
这就是经典的 Double-Checked Locking（双重检查锁定）。因为在 Do() 入口处做第一次 done.Load() 时并没有加锁，完全可能有 G1、G2、G3 好几个协程同时看到了 done == false，于是结伴一起冲进了 doSlow()；虽然 o.m.Lock() 保证它们必须排队一个一个进临界区，但如果进门后不再做第二次 if !o.done.Load() 检查，等 G1 初始化完放锁，排在后面的 G2 拿到锁进门后就会傻傻地把 f() 再执行一遍，所以必须在持锁之后再查一次 done。
假设初始 done = false：时刻 T1，G1 和 G2 同时调用 Do()，在 Fast Path 都读到了 done == false，于是双双进入 doSlow()；时刻 T2，G1 抢先拿到 o.m.Lock() 互斥锁，G2 抢锁失败只能阻塞在 o.m.Lock() 门外；时刻 T3，G1 进门后做第二次检查发现 done 仍为 false，于是开始执行 f()；时刻 T4，G1 把 f() 执行结束，依次触发两个 defer——先把 done 原子设为 true，再把锁 o.m.Unlock() 释放；时刻 T5，原本阻塞的 G2 被唤醒拿到锁进门，它立刻做第二次检查 if !o.done.Load()，发现 done 已经是 true 了，于是跳过 f() 直接解锁返回，整个过程 f() 严格只执行了 1 次。
因为这种写法只做到了“让 f 只跑一次”，却彻底破坏了 Once 最重要的同步语义——“没初始化完之前，谁也不能提前返回”。假设 f() 需要 3 秒才能把全局检索引擎建好，T1 时刻 G1 调用 CAS(false, true) 成功并把 done 改成了 true，正准备花 3 秒初始化；结果 T2 时刻 G2 过来调用 CAS(false, true) 失败并直接从 Do() 返回了，紧接着 G2 就去使用那个还是 nil（或半成品）的全局检索引擎，程序瞬间就会空指针 panic 或读到错乱数据。
把 done.Store(true) 通过 defer 保证在 f() 完全执行之后才设置，不仅是为了把后来的协程拦在慢路径锁外等初始化完成，更是为了建立严格的内存可见性保证（happens-before 关系）：如果 done 在 f() 跑完前就被设成了 true，走 Fast Path 的协程会提前返回，而且由于缺少原子存储与原子读取之间的同步边界，其他 CPU 核心上甚至可能存在指令重排或缓存未刷新的问题，导致读不到 f() 刚刚写入的新对象字段；只有等 f() 彻底写完所有初始化数据之后，再原子执行 done.Store(true)，才能保证任何后续通过 done.Load() 读到 true 的协程，看到的全局数据一定是 100% 完整且对当前核心可见的。
直接死锁（deadlock），运行时会报 fatal error: all goroutines are asleep - deadlock! 崩溃。原因在于 main 第一行调用 once.Do(initEngine) 时，拿到了 once 内部的 Mutex 互斥锁，此时 done 还是 false（因为要等 initEngine 彻底返回时 defer 才会把 done 设为 true）；结果 initEngine 内部又去调用了同一个 once.Do(...)，内层一看 done 还是 false，便也冲进慢路径去抢那把还没放开的 Mutex 锁——由于 Go 的 Mutex 不支持重入，当前协程自己苦等自己放锁，当场自我死锁，根本走不到第二行
不会重新执行。因为在 Once.doSlow 的源码里，defer o.done.Store(true) 是在调用 f() 之前就注册好的；即使 f() 跑到一半突然发生 panic，Go 在崩溃退栈时依然会按规矩执行已注册的 defer，把 done 设为 true 并释放互斥锁。所以哪怕外层代码把这次 panic 用 recover() 拦下来了，下次再调用 once.Do(f) 时，它看到 done 已经是 true 了，依然会认为已经执行完毕而直接跳过
不适合。就像上面所说的，只要 f() 返回了一次，不管它是正常成功、返回了网络超时的 error 还是发生了 panic，Once 都会把 done 永久锁定为 true。如果你拿它去初始化一个依赖网络的外部客户端，万一第一次启动时恰好遇到短暂的网络抖动失败了，后续所有请求再调用 Do 都不会重跑初始化逻辑，整个服务会永远卡在那个失败状态里无法自愈；需要“失败可重试”的场景应该改用 Mutex 加一个 initialized bool 标志，只有当 err == nil 时才把 initialized 设为 true
因为 Once 内部包含着已经参与并发同步的 done 状态和 Mutex 锁（源码里也专门放了 noCopy 字段让 go vet 检查）。如果在首次调用 Do 之后把 once1 复制给 once2，一方面可能会把正处于“已加锁/有等待者”的内部锁状态直接拷贝过去，彻底破坏 Mutex 的同步状态机导致死锁或异常；另一方面两个结构体各自持有独立的 done 副本，在并发场景下会失去协同约束，导致原本只该跑一次的逻辑被重复执行
适合用在懒加载初始化全局共享的检索组件或重型只读资源，比如全局的 Embedding 客户端（EmbeddingClient）或者 BM25 分词词典/配置加载器。在 Agent Memory 服务运行期间，成百上千个检索请求可能同时涌入调用 GetEmbedClient()，而加载词典或建立客户端连接池只需要在第一次使用时做一次（既昂贵又必须全局唯一），用 sync.Once 包裹后，就能保证即使高并发下同时有大量请求首次触发，初始化也严格只执行 1 次且所有并发请求都会安全等它初始化完再拿去用；初始化完成之后，后续成千上万次检索全部走无锁的 Fast Path 直接拿到单例，既节省内存又没有任何锁竞争开销
Add(delta) 负责往内部的任务计数器里加减任务数量（用来提前登记“还有多少个活没干完”）；Done() 本质上就是 Add(-1) 的快捷写法，在单个任务结束时把待完成计数减 1；Wait() 则是阻塞等待开关——如果此时任务计数还没归零，调用 Wait() 的 Goroutine 就会被挂起休眠，直到最后一个任务把计数减到 0 时才被唤醒放行
在 for 循环里三次执行 wg.Add(1) 后，任务计数器 counter 依次从 0 → 1 → 2 → 3（注：实际运行中若子协程跑得极快也可能边加边减，但整体配额是加了 3 次）；随后三个任务按 G2 → G1 → G3 的顺序结束：G2 先执行 defer wg.Done() 后，counter 从 3 变成 2；接着 G1 执行 Done() 后，counter 从 2 变成 1；最后 G3 执行 Done() 后，counter 从 1 变成 0，计数归零并触发唤醒
可以保证。因为三个协程都在函数体开头用 defer wg.Done() 保证了“只有当 process(id) 彻底执行完毕准备退出时，才会调用 Done() 减 1”，所以只有当三个任务全部跑完并把 counter 彻底扣成 0 之后，主协程里的 wg.Wait() 才会被唤醒返回；同时 Go 内存模型也明确规定，将计数归零的最后一次 Done() 先行发生于（happens-before）wg.Wait() 的返回，因此 fmt.Println("All Finished") 绝不可能在任务结束前抢跑打印
当最后一个任务执行 Done() 把任务计数器减到 0 时，Runtime 会检查等待者计数，发现有 3 个协程正在挂起等待，于是会通过信号量连续释放 3 次（按等待者人数全部唤醒），让这 3 个调用 Wait() 的 Goroutine 全部一起恢复可运行状态继续往下走，而不是只唤醒其中一个
不能。WaitGroup 只是一个纯粹的“数量归零同步器”，它既不控制 Go 调度器先跑哪个协程，也不限制它们谁先结束谁后结束
noCopy 是一个专门配合 go vet 做静态检查的标记字段，用来提醒和防止开发者在首次使用后不小心复制 WaitGroup（复制会破坏同步状态）；state 是一个 64 位的原子整数（atomic.Uint64），负责把“剩余任务数”和“等待者人数”打包存到同一个变量里进行原子更新；sema 则是配合 Runtime 信号量机制使用的字段，负责在任务未完成时把调用 Wait() 的协程挂起休眠，并在计数归零时唤醒它们
64 位 state 的高 32 位保存的是任务计数器（counter），记录还有多少个任务没完成；低 32 位保存的是等待者数量（waiterCount），记录当前有多少个 Goroutine 正在阻塞等待 Wait() 返回（注：现代 Go 源码为了支持 testing/synctest 在中间借用了 1 位作标志，但核心依然是高位存任务数、低位存等待人数）。之所以把两个数字硬拼进同一个 64 位整数，是为了让 Runtime 能通过一次原子操作同时读取并协调两个计数，避免分开更新时出现“任务刚归零但等待者还没加完”的漏唤醒竞态对吧？
调用 Wait() 不会改变待完成任务数，只会增加等待人数：因此高 32 位的 counter 依然保持为 2 不变；而低 32 位的 waiterCount 会通过原子 CAS 操作依次从 0 → 1 → 2，同时这两个调用 Wait() 的 Goroutine 都会因为看到 counter != 0 而被挂起在 sema 信号量上等待
当最后一个 Done() 通过原子操作把高 32 位的 counter 从 1 减到 0 时，它会立刻检查低 32 位的 waiterCount（此时为 2）：只要发现有等待者，Runtime 会把 state 里的 waiterCount 一并清零，然后循环释放 waiterCount 次信号量（即有几个等待者就释放几次），从而把所有在 sema 上休眠的等待协程一次性全部唤醒，让它们一起从 Wait() 返回继续执行
因为 go func() { ... }() 只是把子协程丢给调度器排队，子协程什么时候真正开始跑第一行代码是不确定的。主协程完全可能刚创建完子协程就立刻往下执行了 wg.Wait()，而此时子协程还没来得及跑到内部的 wg.Add(1)；结果主协程里的 wg.Wait() 一看 counter 还是 0，就直接瞬间返回结束了，压根没等 task() 跑完（Go 官方规则也明确要求：当计数器为 0 时，正数 Add 必须发生在 Wait 之前）
如果 Done() 多调用了一次，会导致 counter 从 0 被扣成负数（-1），Runtime 会立刻触发运行时 panic：sync: negative WaitGroup counter。同时，绝对不能在前一批 Wait() 还没全部返回时就开始复用同一个 WaitGroup 发起下一批 Add()——Go 规范明确规定必须等到上一轮所有 Wait() 都彻底返回后才能重用，否则新加进去的计数会和上一轮还没彻底退出的 Wait() 搅在一起，轻则逻辑混乱，重则直接触发 panic
func Search(query string) ([]Hit, error) {
var wg sync.WaitGroup
var denseHits, bm25Hits []Hit
var denseErr, bm25Err error

wg.Add(2)
go func() {
defer wg.Done()
denseHits, denseErr = searchDense(query)
}()
go func() {
defer wg.Done()
bm25Hits, bm25Err = searchBM25(query)
}()

wg.Wait()
if denseErr != nil {
return nil, denseErr
}
if bm25Err != nil {
return nil, bm25Err
}
return rrfFuse(denseHits, bm25Hits), nil
}
因为启动 go func() 只是把子协程交给调度器排队，主协程往往比子协程跑得更快。如果把 wg.Add(1) 写进子协程里面，主协程完全可能在子协程还没来得及运行第一行 Add 之前就已经跑到了 wg.Wait()，此时 Wait() 看到计数器还是 0，就会立刻放行返回，直接拿着两个空切片去做融合，导致检索结果完全丢失
靠的是**“写入空间隔离 + 内存模型同步保证”**双重保险：首先，两个子协程各自写入的是完全独立的不同变量（denseHits/denseErr 与 bm25Hits/bm25Err），在 wg.Wait() 返回前主协程绝不去读它们，因此不存在多协程写同一块内存的竞争；其次，Go 内存模型规定子协程在 wg.Done() 之前完成的所有内存写入，严格先行发生于（happens-before）使 wg.Wait() 解除阻塞的返回时刻，所以只要 wg.Wait() 返回，主协程就能百分百安全、无竞态地读到两个任务写入的完整最新结果
如果 Dense Search 永远阻塞，它的 defer wg.Done() 就永远无法执行，任务计数器永远归不了零（至少一直为 1），主协程就会永久阻塞死等在 wg.Wait() 这一行，导致当前请求彻底挂死并发生 Goroutine 泄漏。同时，WaitGroup 完全没有能力主动取消 BM25 Search（也没有内置超时退出功能）——它只是一个被动的计数等待器，要想在某个任务超时或报错时通知另一个任务一并提前退出，必须结合后面第六章的 context.Context（或 errgroup.WithContext）来实现协作式取消
不能。WaitGroup 只负责等待这一组任务全部完成，对“同一时刻有多少个协程在并发跑”没有任何限制——如果瞬间涌入 1000 个请求，每个开 2 个协程，就会有 2000 个检索请求同时打向下游检索引擎，极易把下游打垮。要限制并发度最多为 10，需要结合**第四章 Channel（以及本讲开头介绍的信号量模式）**来解决：例如创建一个容量为 10 的全局有缓冲 Channel sem := make(chan struct{}, 10) 作为信号量（每次检索前先往里塞一个许可、结束再取出归还），或者搭建一个固定 10 个协程的 Worker Pool 来消费检索任务

显示更多


**ChatGPT：**

### 一、Sync 第二讲费曼考核评分

本轮成绩为 96/100 分，相比第一讲的 94 分有所提高。

Once 与 WaitGroup 的底层机制，你已经基本掌握。尤其是 CAS-only 实现为什么无法满足 Once 的同步语义、WaitGroup 如何通过一个 64 位原子变量协调任务计数和等待者计数，这两个比较重要的源码考点都答对了。

第五章 Sync · 第二讲

### 96 / 100

后端初学者标准 · 严格评分

通过

Q1 Once 基础语义

14/15

Q2 Once 底层实现

19/20

Q3 Once 工程陷阱

15/15

Q4 WaitGroup 基本使用

14/15

Q5 WaitGroup 底层实现

20/20

Q6 后端并行检索

14/15

Sync 第一讲：94 分目前两讲平均：95 分

#### Q1 · Once 基础语义：14/15

五个问题的主要结论都正确。

但你有一句表达需要纠正：

整个 Once 实例只能成功执行一次。

Once 保证的是初始化函数至多被调用一次，而不是保证初始化成功一次。

假设第一次执行的函数发生了 panic，或者初始化外部客户端失败，Once 也不会自动重试。

另外，并发调用 Do() 时，其他调用者不一定全部进入 Mutex 等待队列。如果某些 Goroutine 开始实际执行时，初始化已经结束，那么它们直接走 Fast Path 即可。

你已经在后面 Q3 正确解释了 panic 的处理，因此这里只扣 1 分，不重复扣分。

分类

扣分

概念错误

0

知识遗漏

0

表达问题

1

#### Q2 · Once 底层实现：19/20

你的双重检查与执行时序完全正确。

特别是两个 defer 的执行顺序：

Go

```
func (o *Once) doSlow(f func()) {
    o.m.Lock()
    defer o.m.Unlock()

    if !o.done.Load() {
        defer o.done.Store(true)
        f()
    }
}
```

利用第一章学过的 defer 后进先出规则：

纯文本

f() 返回
↓
done.Store(true)
↓
m.Unlock()

这样既可以保证初始化只执行一次，又能保证其他调用者不会在初始化仍然执行时提前从 Do 返回。

CAS-only 错误实现也解释得很好：

##### CAS-only 实现的问题

时刻G1G2

T1

CAS 成功，done=true

—

T2

开始初始化

CAS 失败

T3

仍在初始化

提前返回 Do

T4

尚未初始化完成

使用未完成的对象

CAS 可以决定谁执行初始化，但单次 CAS 不能同时保证其他调用者等待初始化完成。

扣 1 分来自内存可见性的解释。

你提到了缓存未刷新与指令重排，但面试时最好优先用 Go 内存模型解释，而不是将 Atomic 简化成刷新 CPU 缓存的操作。

准确表述是：初始化函数中的写入先于 done.Store(true)；观察到该次原子写入的 done.Load() 与其建立同步关系。因此初始化写入 happens-before 后续调用者读取初始化结果。

这并不意味着 Once 可以保护初始化完成后对对象的任意并发修改。

分类

扣分

概念错误

0

知识遗漏

0

表达问题

1

#### Q3 · Once 工程陷阱：15/15

全部正确。

场景

结果

同一个 Once 递归调用 Do

自我死锁

f 执行期间 panic

defer 仍执行，Once 不会重试

初始化返回业务错误

Once 不会根据错误自动重试

首次使用后复制 Once

违反使用约定

多请求共享只初始化一次的资源

适合使用 Once

你提出使用 Mutex 和 initialized 标志实现可重试初始化，也是合理的设计。

对于 EviEpoch，加载进程内的只读分词词典、固定配置或者初始化失败就应终止服务的组件，都是比较典型的 Once 场景。

不过，如果 Embedding Client 初始化依赖可能暂时不可用的外部网络，就需要先决定失败是否允许重试，再选择 Once。

这里不扣分，因为你已经在第三问明确理解了这一边界。

#### Q4 · WaitGroup 基本使用：14/15

前三个 API 的职责解释完全正确。

你还主动指出了原题中一个非常值得注意的并发时序问题：

Go

```
for i := 0; i < 3; i++ {
    wg.Add(1)

    go func() {
        defer wg.Done()
        process()
    }()
}
```

由于 Add 和启动 Goroutine 是交替发生的，因此 counter 不一定经历：

纯文本

0 → 1 → 2 → 3 → 2 → 1 → 0

也可能经历：

纯文本

0 → 1 → 0 → 1 → 2 → 1 → 0

只要所有初始任务都在主 Goroutine 调用 Wait 前完成登记，这种变化没有问题。

你已经主动识别这一点，因此不扣分。

唯一需要纠正的是：

WaitGroup 等待的是任务计数归零，而不是严格意义上的 Goroutine 生命周期结束。

例如：

Go

```
go func() {
    wg.Done()

    time.Sleep(time.Second)
    fmt.Println("Still running")
}()

wg.Wait()
```

Wait 可能已经返回，但该 Goroutine 仍然在执行后续代码。

原题使用 defer wg.Done()，所以可以保证 process() 已经返回；但不能将这一保证推广到所有 WaitGroup 用法。

分类

扣分

概念错误

0

知识遗漏

1

表达问题

0

#### Q5 · WaitGroup 底层实现与并发时序：20/20

这是本轮最扎实的一题。

你对 noCopy、state、sema、原子计数、等待者登记和信号量唤醒的解释全部正确。

##### WaitGroup 内部状态推演

假设两个任务均已登记，两个等待者均完成登记后，任务才依次完成。

操作CounterWaiters

Add(2)

2

0

G1.Wait()

2

1

G2.Wait()

2

2

第一次 Done()

1

2

最后一次 Done()

0

2

重置状态并释放信号量

0

0

G1：可运行

G2：可运行

你关于合并两个计数器以防止漏唤醒的理解也是正确的。

假设 Wait 先观察到 counter 不为零，但是还没有登记自己，此时另一个 Goroutine 恰好完成了最后一个任务。

如果 Wait 不重新验证状态，就可能在任务已经全部完成之后错误地进入休眠。

通过对组合状态执行 CAS，Wait 可以发现状态已发生变化，并重新检查 counter，而不是使用已经过期的判断结果。

你对以下使用约束也全部回答正确：正数 Add 的时序、负数计数导致 panic、首次使用后不可复制，以及上一批 Wait 全部返回之后才能开始下一批独立任务。

#### Q6 · 真实后端并行检索：14/15

你的并行检索代码正确。

Go

```
wg.Add(2)

go func() {
    defer wg.Done()
    denseHits, denseErr = searchDense(query)
}()

go func() {
    defer wg.Done()
    bm25Hits, bm25Err = searchBM25(query)
}()

wg.Wait()
```

在两个检索函数自身没有其他共享状态竞争的前提下，两个 Goroutine 分别写入不同变量，主 Goroutine 在 Wait 返回后读取结果，是安全的。

关于取消、超时和 Semaphore，你的选择也正确。

扣 1 分来自并发数量的表达：

1000 个 Search 请求，每个启动两个检索任务，意味着最多可能产生 2000 个尚未完成的检索任务，而不是必然有 2000 个检索调用同时执行。

实际并发程度还受到任务耗时、Go 调度、数据库连接池、下游服务限制等影响。

如果希望在所有 Search 请求之间共享一个最多为 10 的并发额度，那么 Semaphore 必须放在服务级别，而不能在每个 Search 函数内部各自创建容量为 10 的 Channel。

#### 第二讲薄弱点总结

知识点

掌握情况

Once 双重检查

扎实

CAS-only 实现的缺陷

扎实

panic 后的 Once 状态

扎实

WaitGroup 组合计数器

扎实

Add/Wait 与漏唤醒时序

扎实

同步完成与业务成功的区别

需要注意

任务完成与 Goroutine 退出的区别

需要注意

内存模型的严谨表达

继续巩固

你现在最需要改善的是回答中频繁出现的“绝对”“彻底”“100%”“立即”等措辞。并发面试题尤其需要区分语言保证、Runtime 实现和业务层保证。

按照约定，不补考。直接进入 Sync 专项最后一讲。

### 二、Sync 第三讲：sync.Map 专项

#### 教材核对与版本差异

我重新读取了《小林 Coding Golang 面试题》PDF 第 42～44 页。本讲对应第五章最后四个知识点。

教材章节

学习内容

5.10

sync.Map 底层实现原理

5.11

read map 与 dirty map 的关系

5.12

nil 与 expunged 两种删除状态

5.13

sync.Map 的适用场景

补充一

Go 1.24 起的 HashTrieMap 实现

补充二

常用 API、复合操作与业务并发安全

教材主要介绍传统的 read + dirty 双 Map 架构。

Golang面试题 _ 小林coding.pdf

Golang面试题 _ 小林coding.pdf

Golang面试题 _ 小林coding.pdf

但是，和第三章普通 Map 专项一样，这里也存在非常重要的版本差异。

##### Go Map 的两次架构变化

Go 1.23 及以前

普通 Map

hmap / bmap

sync.Map

Read + Dirty Map

Go 1.24 起的默认实现

普通 Map

Swiss Table

sync.Map

HashTrieMap

普通 Map 与 sync.Map 是两个不同的实现体系，不能混淆。

Go 1.24 官方 Release Notes 明确提到，新的 sync.Map 实现改善了修改操作的性能，特别是不同 Key 集合上的并发修改，同时消除了传统架构需要预热才能实现低竞争读取的问题。

The Go Programming Language

因此，本讲会先按照教材掌握传统实现，再学习现代实现。

面试时不要再直接回答“Go 的 sync.Map 底层就是 read 和 dirty 两张 Map”。这个答案必须加上版本限定。

### 三、sync.Map 基础概念与使用方式

#### 3.1 为什么已经有 RWMutex，还需要 sync.Map？

回顾第三章，我们实现过并发安全的 Map：

Go

```
type SafeMap struct {
    mu   sync.RWMutex
    data map[string]int
}
```

读取：

Go

```
func (s *SafeMap) Get(key string) (int, bool) {
    s.mu.RLock()
    defer s.mu.RUnlock()

    v, ok := s.data[key]
    return v, ok
}
```

写入：

Go

```
func (s *SafeMap) Set(key string, value int) {
    s.mu.Lock()
    defer s.mu.Unlock()

    s.data[key] = value
}
```

这个方案没有问题，而且在大量真实业务中仍然是首选。

但它存在一个潜在的性能问题：所有 Key 都受到同一把锁保护。

假设 StablePay 正在更新两个完全不同的商家的商品缓存：

纯文本

G1：更新 merchant_A:apple
G2：更新 merchant_B:banana

从业务逻辑上看，它们互不影响，但如果使用一把全局 Mutex，就仍然必须竞争同一把锁。

设计目标：在保证并发安全的同时，尽量减少互不相关的操作之间的锁竞争。

sync.Map 是标准库提供的专门面向特定并发场景的 Map。

它不需要调用者为基本读写操作额外加锁。

#### 3.2 基本 API

Go

```
var m sync.Map

m.Store("apple", 100)

v, ok := m.Load("apple")

fmt.Println(v, ok)
```

输出：

纯文本

100 true

它和普通 Map 的主要区别如下：

操作

普通 Map

sync.Map

初始化

make 或字面量

零值可用

插入、更新

m[k] = v

Store(k,v)

查询

v,ok := m[k]

Load(k)

删除

delete(m,k)

Delete(k)

遍历

for range

Range

获取长度

len

没有直接的 Len API

并发读写

需要额外同步

基本方法并发安全

sync.Map 的 Key 和 Value 使用 any。

因此：

Go

```
m.Store("apple", 100)

v, ok := m.Load("apple")

if ok {
    price := v.(int)
    fmt.Println(price + 10)
}
```

这里需要通过类型断言恢复具体类型。

和第三章学习的一样，Key 的动态类型必须可比较。

Go

```
m.Store([]int{1, 2}, "value")
```

会发生运行时 panic，因为 Slice 不能作为哈希表的 Key。

同时，sync.Map 首次使用后也不能复制。

#### 3.3 必须掌握的原子复合 API

除了普通查询与写入，sync.Map 还提供了一些非常实用的组合操作。

API

功能

Load

获取 Value

Store

插入或覆盖

Delete

删除 Key

LoadOrStore

存在就读取，不存在就插入

LoadAndDelete

获取旧值并删除

Swap

写入新值并返回旧值及存在状态

CompareAndSwap

当前 Value 等于期望值时才替换

CompareAndDelete

当前 Value 等于期望值时才删除

Range

遍历键值对

Clear

清除所有键值对

其中，LoadOrStore 和 CompareAndSwap 最容易出现在实际后端面试中。

##### LoadOrStore

Go

```
var m sync.Map

v1, loaded1 := m.LoadOrStore("apple", 100)
v2, loaded2 := m.LoadOrStore("apple", 200)

fmt.Println(v1, loaded1)
fmt.Println(v2, loaded2)
```

输出：

纯文本

100 false
100 true

loaded 表示是否读取到了之前已经存在的数据。

第一次不存在，因此存入 100，返回 false。

第二次已经存在，因此返回之前的 100，不会覆盖成 200。

##### CompareAndSwap

它和上一讲学习的 Atomic CAS 思路完全相同，只不过现在操作的是 Map 中某个 Key 对应的 Value。

Go

```
m.Store("stock", 100)

fmt.Println(m.CompareAndSwap("stock", 100, 99))
fmt.Println(m.CompareAndSwap("stock", 100, 98))

v, _ := m.Load("stock")
fmt.Println(v)
```

输出：

纯文本

true
false
99

注意：sync.Map 的 CompareAndSwap 和 CompareAndDelete 要求参与旧值比较的类型可比较。不存在的 Key 不会因为期望旧值是 nil 就自动插入。

这些属于 API 层面的条件原子更新保证，并不意味着 Runtime 必须使用单条 CPU CAS 指令来实现整个操作。

### 四、5.10 传统 sync.Map 底层结构

以下部分以 Go 1.23.0 的官方源码为代表，解释教材的传统架构。

#### 4.1 为什么要设计两张 Map？

传统 sync.Map 的核心思想是：

尽可能让高频访问通过原子操作完成，仅在需要修改 Map 的结构时获取互斥锁。

简化结构如下：

Go

```
type Map struct {
    mu     Mutex
    read   atomic.Pointer[readOnly]
    dirty  map[any]*entry
    misses int
}

type readOnly struct {
    m       map[any]*entry
    amended bool
}

type entry struct {
    p atomic.Pointer[any]
}
```

原教材使用 atomic.Value 和 unsafe.Pointer，这是更早的实现形式。Go 1.23 源码已经采用了带类型的原子指针，但双 Map 的核心设计没有改变。

GitHub

##### 核心字段

字段

作用

mu

保护 dirty 等需要同步修改的结构

read

可并发读取的 Key 索引结构

dirty

包含新增 Key，并共享 read 中有效条目的 Map

misses

需要进入 dirty 查询等慢路径的累计次数

amended

dirty 是否可能包含 read 中没有的 Key

entry.p

指向 Value 的原子指针

#### 4.2 最重要的结构：entry 指针共享

这是理解整个传统实现的关键。

教材将 read 描述为可能过期的只读快照，将 dirty 描述为最新全集。这个说法有助于入门，但容易造成一个严重误解：认为两张 Map 分别维护了两份独立的 Value。

实际上，read 和 dirty 可以共享同一个 entry。

##### 传统 sync.Map 内存结构

A、B 的 entry 被两张 Map 共享；新插入的 C 暂时只存在于 dirty 中。

如果现在更新 A 的 Value：

纯文本

entryA.p：100 → 999

那么 read 和 dirty 都可以通过同一个 entryA 观察到新的 Value。

因此：

read 的 Key 索引结构是只读的，但其中 entry 指向的 Value 并不是不可更新的。

它可能缺少新加入的 Key，却不代表它已包含的有效 Key 一定返回旧 Value。

这就是传统 sync.Map 可以在某些已有 Key 的更新操作中避免获取全局 Mutex 的原因。

### 五、5.11 read map 与 dirty map 的关系

#### 5.1 Load：如何读取一个 Key？

假设当前状态为：

纯文本

read: A, B
dirty: A, B, C
amended: true

读取 A：

Go

```
m.Load("A")
```

Runtime 可以先查 read，找到 entryA，再通过原子操作读取 entryA.p。

无需获取全局 Mutex。

读取 C：

Go

```
m.Load("C")
```

由于 C 不存在于 read 中，但 amended == true，说明 dirty 可能存在该 Key，因此需要进入慢路径。

Load(key)

原子获取 read，查询 Key

read 命中

原子读取 entry.p，返回有效值或不存在。

read 未命中

判断 amended 是否为 true。

amended=false

直接返回 nil, false。

amended=true

获取 mu，重新检查 read，必要时查询 dirty 并记录 miss。

这里又一次出现了双重检查。

为什么获得 Mutex 后需要重新检查 read？

因为在当前 Goroutine 等待 Mutex 的过程中，其他 Goroutine 可能已经将 dirty 晋升成新的 read。

这和上一讲 Once 的 Double-Checked Locking 是相似的设计思想：第一次观察到的状态，可能在获取锁之前已经发生变化。

#### 5.2 Store：如何插入或修改 Key？

主要分成以下几种情况。

情况

处理方式

Key 在 read 中，entry 未被 expunged

尝试通过原子操作更新 Value

Key 在 read 中，但已被 expunged

加锁，恢复 entry 并加入 dirty

Key 仅存在于 dirty

加锁后更新

Key 完全不存在

加锁后插入 dirty，必要时创建 dirty

第一次需要插入新 Key 时，如果 dirty 尚不存在，就需要基于 read 创建 dirty。

这个过程是浅复制：复制有效 Key 与 entry 的关联，而不是深复制所有业务 Value 对象。

然后将 amended 设置为 true，表示 dirty 中存在 read 尚未包含的 Key。

#### 5.3 Dirty Promotion：什么时候晋升？

这是传统 sync.Map 的高频面试题。

教材说 dirty 积累到一定程度之后会晋升，但真正的判断条件不是新 Key 数量达到某个固定阈值。

传统实现中，慢路径会记录 misses。

当：

misses≥len(dirty)misses \geq len(dirty)misses≥len(dirty)

就会触发晋升。

简化伪代码：

Go

```
func (m *Map) missLocked() {
    m.misses++

    if m.misses < len(m.dirty) {
        return
    }

    // 将 dirty 发布为新的 read
    m.read.Store(&readOnly{
        m: m.dirty,
    })

    m.dirty = nil
    m.misses = 0
}
```

需要注意，判断中的 miss 不是业务查询最终失败的次数，而是需要访问 dirty 来确认结果的慢路径次数。即使最终找到了 Key，也可能增加 misses。

一些其他慢路径也会记录 miss；传统 Range 在 amended 状态下还可能直接推动晋升。

GitHub

##### 交互演示：传统 sync.Map 晋升

Read Map

A

B

Dirty Map

A

B

C

misses

### 0

len(dirty)

### 3

amended

#### true

C 已经存在，但目前只能通过 dirty 查询。

Load("A")

Load("C")

Load("Z")

重置

教学模拟：忽略其他并发操作，初始 dirty 包含三个有效 entry。

#### 5.4 晋升是否需要重新复制整张 Map？

不需要。

传统架构中，dirty 已经准备好了有效的 Key 与 entry 关联，所以可以直接将它发布为新的 read。

昂贵的浅复制主要发生在下一次需要创建 dirty 时。

因此晋升策略本质上是一种摊还成本设计。

这和你第二章学习的 Slice 扩容有些相似：

-

Slice 通过预留容量摊薄未来的分配与复制成本。

-

传统 sync.Map 通过累计慢路径访问次数，决定何时值得刷新 read 的索引结构。

两者的具体算法完全不同，但都体现了 Amortized Analysis（摊还分析） 的工程思想。

### 六、5.12 为什么需要 nil 和 expunged 两种删除状态？

这是传统 sync.Map 最容易混淆的部分。

首先记住 entry.p 有三种核心状态。

Normal

p → Value

有效数据

nil

p = nil

已逻辑删除

expunged

特殊标记

不在 dirty 中

#### 6.1 第一阶段：正常删除

假设：

纯文本

read:
A → entryA → 100
B → entryB → 200

现在执行：

Go

```
m.Delete("A")
```

由于 read 的普通 Map 索引结构不能在无锁情况下进行修改，Runtime 不直接执行：

Go

```
delete(read.m, "A")
```

而是通过原子操作：

纯文本

entryA.p → nil

此时：

Go

```
m.Load("A")
```

会返回：

纯文本

nil false

虽然 read 的索引结构中可能还保留 A，但从用户视角看，A 已经不存在。

这就是逻辑删除。

#### 6.2 第二阶段：重建 dirty

假设现在需要插入一个新 Key C，而 dirty 尚未创建。

Runtime 扫描 read，准备构造 dirty。

发现：

纯文本

A → entryA.p == nil

说明 A 已经被删除。

因此将其标记为 expunged，并且不把 A 加入新建的 dirty。

结果：

纯文本

read:
A → expunged
B → 200

dirty:
B → 200
C → 300

此时 A 仍然可能存在于 read 的索引结构中，但已经不在 dirty 中。

所以教材说“read 中的所有数据一定在 dirty 中”并不严格成立。

准确关系是：

当 dirty 存在时，read 中未被 expunged 的 entry 会包含在 dirty 中；expunged entry 则被排除。dirty 本身也可能尚未创建。

GitHub

#### 6.3 第三阶段：重新插入被删除的 Key

现在执行：

Go

```
m.Store("A", 999)
```

如果 A 的状态是普通 nil，并且仍然符合原有索引关系，就有机会通过原子操作恢复。

但如果 A 已经是 expunged，就不能直接将 p 改成 999。

为什么？

因为 dirty 中没有 A。

如果直接恢复 read 中的 Value，随后 dirty 晋升为 read，A 就可能再次消失。

因此需要：

纯文本

获取全局 Mutex
↓
expunged → nil
↓
将 entryA 重新加入 dirty
↓
写入新 Value 999

##### 交互演示：删除与恢复

##### entry 生命周期推演

1 / 5

read

A

100

B

200

dirty

nil

A 是有效条目。当前 dirty 尚未创建。

重置Delete(A)

#### 6.4 为什么不只使用 nil？

因为 Runtime 需要区分两种情况：

删除状态

核心区别

nil

已删除，但 entry 可能仍被 dirty 包含，或者 dirty 尚未创建

expunged

已删除，并明确知道 entry 不在当前 dirty 中

如果没有 expunged，就无法仅通过 entry 状态判断是否可以安全地进行无锁恢复。

这一机制与第三章 Swiss Table 的 Tombstone 都使用了删除状态标记，但它们的设计目的不同。

机制

主要目的

Swiss Table Tombstone

防止哈希探测路径被提前截断

传统 sync.Map nil

在不修改 read 索引的情况下逻辑删除

传统 sync.Map expunged

标记 entry 已被排除出 dirty，协调恢复与晋升

不要将它们直接等同。

另外，m.Store("A", nil) 是存入一个合法的 nil Value，并不等价于 m.Delete("A")。前者依然可以返回 nil, true，后者返回 nil, false。

### 七、Go 1.24 起：现代 sync.Map 的 HashTrieMap

这是原教材没有涉及的部分，也是本讲最重要的现代补充。

#### 7.1 什么是 Trie？

你在数据结构与算法中可能见过 Trie（前缀树）。

例如存储以下三个字符串：

纯文本

apple
app
banana

它们可以按照共同的字符串前缀组织起来。

普通字符串 Trie 示意，部分后续字符进行了合并省略。

而 Hash Trie（哈希前缀树）不是按照原始字符串的字符组织，而是按照 Key 的哈希值的不同位段 组织。

这意味着它也可以处理整数、结构体等可比较类型的 Key。

#### 7.2 现代 sync.Map 的结构

官方实现中，公开的 sync.Map 包装了：

Go

```
type Map struct {
    _ noCopy
    m isync.HashTrieMap[any, any]
}
```

HashTrieMap 维护根节点、哈希函数、哈希种子等信息。

go.dev

它有两类核心节点。

Indirect Node

内部路由节点

根据哈希位段选择子节点，维护局部写锁。

Entry Node

数据节点

存储真实键值对，处理完整哈希碰撞。

根据官方实现，每个内部节点拥有 16 个子指针，因为每次使用 4 bit 哈希值进行路由。

24=162^4=1624=16

内部节点还拥有 Mutex、parent 指针以及用于识别失效节点的 dead 状态。

go.dev

#### 7.3 Hash Trie 如何插入数据？

假设有三个 Key，其简化后的哈希值为：

Key

哈希值（十六进制）

A

2A15...

B

2F31...

C

71B2...

注意，这里的哈希值是教学假设，不是实际 Go 哈希函数的输出。

每一个十六进制数字刚好对应 4 bit。

##### 插入 A

A 的哈希值以 2 开头。

因此将 A 放到根节点第 2 个子指针上。

##### 插入 B

B 的哈希值同样以 2 开头。

根节点第 2 个位置已经有 A。

但 A 和 B 的完整哈希值并不一样，所以进一步检查后续的 4 bit。

A 的下一位是 A（十六进制 10），B 的下一位是 F（十六进制 15）。

因此创建新的内部节点，把 A 和 B 分别挂在该节点的第 10 和第 15 个位置。

##### 插入 C

C 的哈希值以 7 开头。

直接挂在根节点第 7 个位置。

##### HashTrieMap 插入与分支扩展

仅绘制被使用的子指针。实际每个内部节点包含 16 个子指针位置。

这就实现了树的局部扩展。

不需要将整张 Map 扩容为两倍，也不需要维护 read 与 dirty 的双 Map 晋升过程。

##### 如果完整哈希值都相同怎么办？

这就不能再通过更多哈希位进行区分。

例如：

纯文本

Key A：hash = 2A15...
Key D：hash = 2A15...

如果两个 Key 不相等，但完整哈希值相同，当前实现使用 entry 的 overflow 链处理这种碰撞。

查询时仍然需要比较完整 Key。

这再次复用了第三章学过的结论：哈希值相同并不代表 Key 相等。

#### 7.4 Load 如何执行？

##### Hash Trie 查询模拟

查询 A查询 B查询 C查询 Z

目标哈希

### 2F31...

计算哈希值，从根节点开始。

重置下一步

HashTrieMap 正常读取的主流程为：

-

计算 Key 哈希值。

-

原子读取根节点。

-

每次取出 4 bit，原子读取对应子指针。

-

遇到内部节点则继续下降。

-

遇到 entry 则比较完整 Key。

-

遇到空指针则返回不存在。

现代实现的正常查找不需要获取内部节点的写锁。不过，首次初始化仍然可能进入带锁的初始化慢路径。

go.dev

#### 7.5 Store 如何实现局部并发控制？

现代 HashTrieMap 的写入流程可以理解为：

纯文本

计算哈希
↓
沿树寻找目标位置
↓
获取相关内部节点的 Mutex
↓
重新验证观察到的节点状态
↓
插入、替换或扩展局部子树
↓
通过原子指针发布结果

这里再次出现了 Double Check。

为什么？

因为从找到目标位置到成功获取锁之间，另一个 Goroutine 可能已经修改或移除了该节点。

因此需要重新读取相关指针，并检查内部节点是否仍然有效。必要时从根节点重新查找。

如果两个 Goroutine 分别修改不同内部节点下的 Key，就可能使用不同的 Mutex 完成并发写入。

##### 不同分支的并发写入

但不能说不同 Key 的写入就绝对没有锁竞争。

两个不同 Key 可能恰好共享同一个内部节点，尤其是在 Map 较小、树还没有充分展开时。

现代实现减少的是不必要的全局锁竞争，而不是消灭全部写锁。

go.dev

删除时，现代架构可以调整对应的数据节点或碰撞链，并在满足条件时移除空的内部节点。这不再依赖传统双 Map 中的 nil、expunged 和晋升机制。

#### 7.6 新旧 sync.Map 对比

比较维度

传统实现

Go 1.24 起的新实现

核心架构

Read + Dirty

Hash Trie

主要数据结构

两张普通 Map 与共享 entry

内部节点与数据节点

读取优化

read 命中时无全局锁

原子指针遍历

新 Key 写入

全局 Mutex 保护 dirty

相关内部节点的局部 Mutex

扩展方式

创建 dirty、晋升 read

局部分支扩展

删除方式

nil、expunged 标记等

调整节点及指针关系

哈希冲突

底层普通 Map 处理

分支扩展或 overflow 链

读取预热

可能需要 misses 积累

不需要传统晋升预热

不同 Key 写入

可能竞争全局 Mutex

更有机会并行

面试标准回答：

Go 1.24 以前的 sync.Map 主要通过 read、dirty 两张 Map、共享 entry 和原子指针实现高频读取优化，通过 misses 控制 dirty 晋升，并通过 nil、expunged 管理删除状态。Go 1.24 起默认改用 HashTrieMap，利用哈希位段构造树形结构，读取通过原子指针完成，写入通过局部节点锁进行同步，从而改善不同 Key 之间的并发修改性能。

### 八、5.13 sync.Map 适用什么业务场景？

教材给出的核心答案是读多写少。

这个结论对于传统双 Map 实现很有参考价值，但不够全面，尤其是在现代 Go 中。

官方 sync.Map 文档强调两类典型场景：某个 Key 通常只写入一次、之后频繁读取；以及多个 Goroutine 操作彼此独立的 Key 集合。

go.dev

#### 8.1 场景一：只写一次、反复读取的缓存

例如 EviEpoch 的 Embedding Client Registry。

不同模型需要对应不同的客户端对象：

纯文本

bge-m3 → Client A
embedding-v3 → Client B
qwen-embed → Client C

假设客户端已经初始化完成，可以并发调用，而且发布之后不需要修改其内部配置。

Go

```
var clients sync.Map

func RegisterClient(
    name string,
    client *EmbeddingClient,
) {
    clients.Store(name, client)
}

func GetClient(
    name string,
) (*EmbeddingClient, bool) {
    v, ok := clients.Load(name)

    if !ok {
        return nil, false
    }

    return v.(*EmbeddingClient), true
}
```

这种按 Key 注册、之后大量读取的业务比较适合 sync.Map。

不过，它只保护注册表的键值关系，并不自动保证 EmbeddingClient 对象自身线程安全。

#### 8.2 场景二：不同商家或不同任务的独立状态

例如 StablePay 的进程内任务状态表：

Go

```
var taskStates sync.Map

taskStates.Store("order-1001", "pending")
taskStates.Store("order-1002", "pending")
```

不同任务可以独立更新。

Go

```
taskStates.CompareAndSwap(
    "order-1001",
    "pending",
    "processing",
)
```

如果多个 Goroutine 同时尝试领取同一个任务，只要状态没有被恢复为 pending，就至多有一个能够成功完成这次状态转换。

但这只是当前进程中的状态协调，不能替代数据库订单状态、持久化幂等记录或跨进程任务领取机制。

#### 8.3 场景三：同一个 Key 需要执行昂贵初始化

这里可以把上一讲的 Once 与本讲的 sync.Map 结合起来。

错误思路：

Go

```
v, loaded := clients.LoadOrStore(
    name,
    NewEmbeddingClient(name),
)
```

你可能认为：既然 LoadOrStore 可以保证仅有一个 Value 被插入，那么客户端就只会创建一次。

实际上并不是。

因为调用函数之前，Go 会先求值函数参数。

因此多个 Goroutine 都可能提前执行：

Go

```
NewEmbeddingClient(name)
```

只是最终只有一个对象会被保存下来。

如果创建操作非常昂贵，就仍然浪费资源。

##### 正确思路：为每个 Key 保存一个 Once

Go

```
type ClientEntry struct {
    once   sync.Once
    client *EmbeddingClient
    err    error
}

var registry sync.Map

func GetOrInitClient(
    name string,
) (*EmbeddingClient, error) {

    actual, _ := registry.LoadOrStore(
        name,
        &ClientEntry{},
    )

    entry := actual.(*ClientEntry)

    entry.once.Do(func() {
        entry.client, entry.err =
            NewEmbeddingClient(name)
    })

    return entry.client, entry.err
}
```

##### sync.Map + sync.Once

这里两个同步组件各司其职：

-

sync.Map 保证同一个模型名称对应同一个被保存的 ClientEntry。

-

sync.Once 保证该 ClientEntry 中的初始化函数只执行一次。

不同 Goroutine 仍然可能构造多个廉价的空 ClientEntry，但不会因此重复执行昂贵初始化。

当然，这个设计仍然继承 Once 的限制：初始化失败会被记住，不会自动重试。如果允许删除 Registry 中的 entry 并重新注册，也需要重新定义初始化的生命周期边界。

这是一个为学习构造的 EviEpoch 业务示例，不是对仓库现有实现的描述。

### 九、sync.Map 的四个业务陷阱

#### 9.1 并发安全的 Load + Store 不等于原子更新

回忆 CAS 的 Check-Then-Act 问题。

Go

```
var stock sync.Map

stock.Store("apple", 100)
```

错误扣减：

Go

```
func deduct() {
    v, _ := stock.Load("apple")

    n := v.(int)

    stock.Store("apple", n-1)
}
```

即使 Load 和 Store 各自并发安全，两个 Goroutine 仍然可能产生丢失更新。

时刻

G1

G2

stock

T1

Load 得到 100

100

T2

Load 得到 100

100

T3

Store 99

99

T4

Store 99

99

正确做法之一是 CAS 循环：

Go

```
func Deduct(key string, n int) bool {
    if n <= 0 {
        return false
    }

    for {
        v, ok := stock.Load(key)

        if !ok {
            return false
        }

        old := v.(int)

        if old < n {
            return false
        }

        if stock.CompareAndSwap(
            key, old, old-n,
        ) {
            return true
        }
    }
}
```

这里假设该 Key 始终存储 int，并且其他更新者也遵守相应的状态约定。

这个方案适合单 Key 条件更新。

但如果扣减库存时还需要同时修改订单数量、总销售额等其他 Key，就不能仅靠这一次 CAS 保证整体业务一致性。

#### 9.2 保存指针不代表对象线程安全

Go

```
type Product struct {
    Stock int
}

var products sync.Map

products.Store(
    "apple",
    &Product{Stock: 100},
)
```

两个 Goroutine 同时执行：

Go

```
v, _ := products.Load("apple")
p := v.(*Product)

p.Stock--
```

仍然可能发生数据竞争。

这与你在 Channel 和 RWMutex 专项中学习的指针共享问题完全一样。

sync.Map 保护的是 Key 与 Value 的关联，不是 Value 指向对象内部的所有字段。

正确方式包括：

-

将共享对象视为不可变快照，通过 CAS 替换整个对象。

-

让 Product 自己具有 Mutex，并封装并发安全的方法。

-

使用普通 Map 加锁保护完整的业务更新过程。

如果使用指针进行 CAS，比较的是指针值，而不是自动比较对象内部所有字段。

#### 9.3 Range 支持并发操作，但不是一致性快照

sync.Map 使用回调函数遍历：

Go

```
m.Range(func(key, value any) bool {
    fmt.Println(key, value)
    return true
})
```

回调返回 true 表示继续，返回 false 表示停止。

它允许其他 Goroutine 在遍历期间读写 Map，也可以在回调内部执行 Delete。

例如：

Go

```
m.Range(func(key, value any) bool {
    if shouldDelete(value) {
        m.Delete(key)
    }

    return true
})
```

但是这里有两个限制。

第一，Range 不保证获得某一个固定时刻的完整数据快照。如果其他 Goroutine 同时写入或删除，遍历过程中观察到的不同 Key 可能来自不同时间点。

第二，上述先判断再 Delete 的操作本身存在竞态窗口。另一个 Goroutine 可能在 shouldDelete 判断完成后更新了该 Key，导致我们删除新写入的值。如果 Value 可比较，并且业务要求仅删除刚才观察到的值，可以考虑：

Go

```
m.CompareAndDelete(key, value)
```

因此，不能简单使用 Range 遍历并计算总库存、总余额，就认为获得了一个事务级的一致性结果。

go.dev

#### 9.4 sync.Map 不一定比普通 Map + RWMutex 快

业务场景

通常优先考虑

注册后很少修改的客户端缓存

sync.Map

不同任务独立更新的状态表

可以考虑 sync.Map

多字段必须联合修改的订单对象

Mutex

多 Key 之间必须满足业务不变量

普通 Map + Mutex

强类型、结构清晰的普通业务缓存

普通 Map + RWMutex

单一全局计数器

atomic.Int64

跨进程库存与订单一致性

数据库事务等跨进程机制

sync.Map 不是通用 Map 的无条件升级版。

由于 any 带来的类型断言、内部结构和内存分配成本，以及具体的 Key 分布、读写比例和竞争程度，最终性能仍然需要通过实际 Benchmark 判断。

尤其是现代 Go 1.24 同时修改了普通 Map 和 sync.Map 的底层实现，所以不能直接拿旧版本的性能测试结论来决定现代项目的技术选型。

### 十、Sync 全章节知识体系

到这里，第五章教材中的 5.1～5.13 已经全部讲解完毕，包括额外补充的 RWMutex 和现代 HashTrieMap。

##### Go 同步原语知识体系

Atomic

Load / Store / Add / Swap / CAS

Runtime 等待与唤醒机制

Semaphore · gopark · goready

Mutex

临界区互斥

RWMutex

读写协调

Once

一次性初始化

WaitGroup

任务完成等待

sync.Map

原子操作、锁与数据结构结合的并发容器

概念依赖示意，不代表每种同步组件都直接依赖图中的其他所有组件。

你现在其实已经能够理解 Go 后端大量并发组件的设计方法：

原子操作处理简单状态；Mutex 保护复杂状态转换；信号量负责等待和唤醒；不同数据结构通过合理拆分共享状态来减少竞争。

sync.Map 只是将这些已经学过的机制应用到了一个更复杂的并发数据结构中。

### 十一、Sync 第三讲面试速记

面试前自查清单

0 / 18

sync.Map 的基础 API、零值可用、使用后不可复制

LoadOrStore 返回值与 loaded 的含义

CompareAndSwap 与 Check-Then-Act 竞态

传统 sync.Map：mu、read、dirty、misses

readOnly.amended 的作用

read 和 dirty 共享 entry，而不是两份独立 Value

Load 的快速路径、慢路径与双重检查

misses >= len(dirty) 的晋升机制

nil、expunged 的区别与删除恢复过程

Go 1.24 起默认使用 HashTrieMap

Hash Trie：4 bit 路由、16 个子指针

内部节点与 entry 节点的职责

局部扩展、完整哈希碰撞与 overflow

局部节点 Mutex、原子指针与重新验证

Range 并发安全但不保证一致性快照

容器安全不代表指针对象内部安全

sync.Map + Once 的按 Key 懒初始化

sync.Map 与普通 Map + RWMutex 的选型

重置清单

### 十二、Sync 专项最终费曼考核

本轮满分 100 分，共七道题。重点考查传统 sync.Map 与现代 HashTrieMap 的区别，以及并发安全的实际保证边界。

题目

分数

考核内容

Q1

10

基础 API

Q2

15

传统 sync.Map 底层结构

Q3

15

Load、Store 与晋升

Q4

15

nil 与 expunged

Q5

25

现代 HashTrieMap

Q6

10

CAS 与共享对象

Q7

10

Once 联合使用与业务选型

合计

100

#### Q1 · sync.Map 基础 API（10分）

Go

```
var m sync.Map

v1, loaded1 := m.LoadOrStore("A", 100)
v2, loaded2 := m.LoadOrStore("A", 200)

fmt.Println(v1, loaded1)
fmt.Println(v2, loaded2)

fmt.Println(m.CompareAndSwap("A", 100, 300))

v3, ok3 := m.LoadAndDelete("A")
fmt.Println(v3, ok3)

v4, ok4 := m.Load("A")
fmt.Println(v4, ok4)
```

请回答：

① 写出五行完整输出。

② loaded 和 ok 分别有什么含义？

③ sync.Map 是否需要 make 初始化？为什么使用后不能复制？

④ m.Store([]int{1, 2}, 100) 会发生什么？

#### Q2 · 传统 sync.Map 底层结构（15分）

假设当前采用 Go 1.23 的实现：

纯文本

read:
A → entryA
B → entryB

dirty:
A → entryA
B → entryB
C → entryC

amended = true

请回答：

① 解释 mu、read、dirty、misses、amended 和 entry.p 的作用。

② read 和 dirty 是不是保存了两份独立的 Value？

③ 如果通过原子操作将 entryA 的 Value 从 100 修改为 200，那么 read 和 dirty 分别能读取到什么？

④ read 是只读结构，为什么却可以在某些情况下无全局锁地更新已有 Key 的 Value？

#### Q3 · Load、Store 与 Dirty Promotion（15分）

初始状态：

纯文本

read: A, B
dirty: A, B, C
misses = 0
amended = true

依次执行：

Go

```
m.Load("A")
m.Load("C")
m.Load("Z")
m.Load("C")
```

假设没有其他并发操作。

请回答：

① 每一次 Load 是否需要获取全局 Mutex？是否增加 misses？

② 每次操作之后 misses 分别是多少？

③ 哪一次操作会触发晋升？晋升后的 read、dirty、amended 分别是什么状态？

④ 为什么进入带锁的慢路径后需要重新检查 read？

⑤ 晋升时是否需要重新深复制所有 Value？

#### Q4 · nil 与 expunged（15分）

初始状态：

纯文本

read:
A → entryA → 100
B → entryB → 200

dirty = nil

依次执行：

Go

```
m.Delete("A")

m.Store("C", 300)

m.Store("A", 999)
```

请回答：

① Delete(A) 后，entryA.p 发生什么变化？Load(A) 返回什么？

② 插入 C 并创建 dirty 时，A 会发生什么变化？dirty 中有哪些 Key？

③ 重新 Store(A, 999) 时，为什么不能直接无锁修改 expunged entry 的 Value？

④ 解释恢复 A 的完整流程。

⑤ nil、expunged 与 Swiss Table Tombstone 分别解决什么问题？

#### Q5 · 现代 HashTrieMap 底层原理（25分）

假设四个不同 Key 对应以下简化哈希值：

纯文本

A: 2A15...
B: 2F31...
C: 71B2...
D: 2A15...

其中 A 和 D 的完整哈希值相同，但 Key 本身不相等。

请回答：

① 从哪个 Go 版本开始，sync.Map 默认改用 HashTrieMap？它与普通 Map 的 Swiss Table 是不是同一种实现？

② 内部节点与 entry 节点分别保存什么？为什么内部节点包含 16 个子指针？

③ 依次插入 A、B、C 时，树的结构如何变化？可以用文字或 ASCII 图说明。

④ 插入 D 时如何处理完整哈希碰撞？

⑤ 解释正常 Load 的执行流程。

⑥ 解释 Store 如何通过局部 Mutex 和重新检查实现并发安全。不同 Key 的写入是否一定不会竞争同一把锁？

⑦ 与传统 read/dirty 架构相比，现代实现主要改善了什么？

#### Q6 · 复合操作与并发安全（10分）

Go

```
var stock sync.Map

stock.Store("apple", 100)

func deduct() {
    v, _ := stock.Load("apple")
    n := v.(int)
    stock.Store("apple", n-1)
}
```

假设 G1、G2 同时调用 deduct。

请回答：

① 最终库存是否可能为 99，而不是 98？请解释具体时序。

② 如何使用 CompareAndSwap 循环修复？

③ 如果 Value 改为 *Product，两个 Goroutine 获取指针后同时修改 p.Stock 是否安全？

④ 如果通过 Range 计算所有商品的库存之和，能否保证获得同一个时间点的一致性快照？

#### Q7 · Once 联合使用与后端选型（10分）

场景：EviEpoch 的多个请求同时获取相同模型的 Embedding Client。

Go

```
var clients sync.Map

func GetClient(name string) any {
    v, _ := clients.LoadOrStore(
        name,
        NewEmbeddingClient(name),
    )

    return v
}
```

请回答：

① 多个 Goroutine 同时调用 GetClient 时，NewEmbeddingClient 是否保证只执行一次？为什么？

② 如何使用 sync.Map + sync.Once 修复？请写出核心结构和代码。

③ 如果第一次初始化失败，下一次调用是否会自动重试？

④ 在只写一次、多次读取的客户端注册表，以及需要同时更新多个 Key 的库存业务中，你分别更倾向使用 sync.Map 还是普通 Map + Mutex？为什么？

第五章 Sync · 最终考核

5.10～5.13 · 满分 100 分

按 Q1～Q7 顺序统一作答。尤其注意区分传统双 Map 实现与现代 HashTrieMap 实现。

0 字符提交最终考核

### 十三、当前 Go 学习进度

##### Go 八股专项成绩

- 基础: 得分率 84.5%

- Slice: 得分率 74%

- Map: 得分率 96.5%

- Channel: 得分率 95%

- Sync*: 得分率 95%

Sync 暂为前两讲平均分，尚未计入第三讲成绩。

第一章 Go 基础

84.5 分

第二章 Slice

74 分

第三章 Map

96.5 分

第四章 Channel

95 分

第五章 Sync

最终考核待完成

第六章 Context

下一章

第七章 Interface

待学习

第八章 反射

待学习

第九章 GMP

待学习

第十章 内存管理

待学习

第十一章 GC

待学习

完成这次考核之后，我们就可以正式进入 Context 专项。

之前在 Channel 中遇到的 Goroutine 泄漏、done 广播取消、select 超时，以及 WaitGroup 无法主动终止任务等问题，都会在 Context 章节中形成一套完整的请求生命周期管理知识。

如果你愿意，我可以：

- 详细分析 Once 的注意事项

- 深入解析 WaitGroup 计数器机制