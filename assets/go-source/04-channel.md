---
title: "第四章｜Channel"
weight: 4
description: "CSP、hchan、收发流程、关闭、select 与 Goroutine 生命周期"
---
本轮 Map 最终考核，我给你 **97/100 分**。结合第一讲的 96 分，**Map 专项最终成绩为 96.5/100，正式结课。**

这是目前 Go 学习过程中你掌握得最完整的一个专项。特别是 Q3，你已经能够从扩容开销的分摊方式解释新旧 Map 的设计区别，而不仅仅是背诵扩容阈值。

本轮没有影响核心理解的严重错误，但仍有三处细节需要纠正。按照约定，不补考，直接进入第四章 Channel。

# **一、Map 第二讲逐题批改**

第二讲考试成绩

# **97 / 100**

Map 专项最终成绩

# **96.5 / 100**

Q1 传统扩容时机

19/20

Q2 渐进式迁移

15/15

Q3 Swiss Table 扩容

24/25

Q4 元素取地址

15/15

Q5 删除与内存释放

14/15

Q6 遍历期间删除

10/10

## **Q1 · 传统 Map 扩容时机：19/20**

| 考核内容       | 得分  |
| ---------- | --- |
| 装载因子及其设计原因 | 6/6 |
| 三个扩容场景判断   | 9/9 |
| 等量扩容的设计目的  | 4/5 |

三个计算全部正确。

| 场景 | 预计装载因子 | 扩容类型 | 主桶数量变化 |
| -- | ------ | ---- | ------ |
| A  | 6.625  | 双倍扩容 | 8 → 16 |
| B  | 2.625  | 等量扩容 | 8 → 8  |
| C  | 3.875  | 不扩容  | 8 → 8  |

唯一需要扣分的地方，是你说等量扩容能够**彻底清理掉多余的溢出桶**。

等量扩容的确可以压缩稀疏的桶结构，但是如果某些 Key 本身就具有相同的低 B 位哈希值，而且数量超过 8，那么重新组织后依然可能需要溢出桶。

等量扩容是整理空间，而不是消除哈希冲突。

**扣分分类：** 表达过于绝对，扣 1 分。

## **Q2 · 传统 Map 渐进式迁移：15/15**

完全正确。

你对 `growWork()` 的理解也达到了本阶段要求：

- 优先迁移当前操作涉及的旧桶。
- 再推进尚未完成迁移的旧桶。
- 普通查询不会主动推进迁移。
- 不依赖后台 Goroutine 自动搬迁。
- 查询根据对应旧桶的迁移状态选择新旧结构。

你也正确理解了 `nevacuate` 是迁移进度边界，而不只是一个简单的已迁移桶数量计数器。

补充一个面试边界：虽然一次迁移工作通常涉及至多两个旧主桶，但一个主桶可能带有多个溢出桶，所以不能据此断言单次搬迁成本必然是固定常数。

这属于额外的知识补充，不扣分。

## **Q3 · Swiss Table 扩容与 Tombstone：24/25**

| 考核内容                | 得分  |
| ------------------- | --- |
| Empty、Deleted 与探测路径 | 5/6 |
| 装载额度计算              | 5/5 |
| Table 增长与拆分         | 5/5 |
| Directory 与 Depth   | 5/5 |
| 新旧扩容机制比较            | 4/4 |

你唯一的概念错误是：

> Empty 代表该位置从未存放过元素。

实际上，Empty 也可能是一个**曾经存放过元素、后来被安全清空的槽位**。

例如，一个 Group 原来就存在 Empty：

不需要 Tombstone 的删除场景

所以准确的区别不是槽位有没有存储过元素，而是**该状态是否允许查找操作终止探测**。

至于你后面对传统 Map 和 Swiss Table 的比较：

> 时间维度的分摊 vs 空间维度的局部切分。

这个概括很适合面试使用。

传统 Map

将全表迁移分摊到多次操作。

时间维度

Swiss Table

单次集中重建局部 Table。

空间维度

不过它不是严格的延迟上限保证，例如 Directory 本身的扩展也需要额外工作。

**扣分分类：** Empty 的概念定义错误，扣 1 分。

## **Q4 · Map 元素取地址：15/15**

完全正确。

三个代码结果分别是：

| 操作                   | 结果     |
| -------------------- | ------ |
| `&m["apple"]`        | 编译错误   |
| `m["apple"].Stock--` | 编译错误   |
| 取出副本并修改副本            | 输出 100 |

你已经明确区分了：

- Map 槽位的地址。
- Map 中存储的指针值。
- 指针所指向的外部对象。

这是本题最重要的理解。

补充两处工程边界：外部 Product 对象不一定非要分配在堆上，最终由编译器决定；通过指针修改字段也不代表它具有并发安全性，而且需要确认指针非 nil。

在没有并发竞争、指针有效的题设下，你的答案正确，不扣分。

## **Q5 · 删除与内存释放：14/15**

两组输出、删除后的对象可达性以及主动重建 Map 的代码全部正确。

```
delete(a, "doc")
// len(a), len(b) = 0, 0
```

```
a = nil
// len(a), len(b) = 0, 1
```

需要稍微修正的是：

你说 `a = nil` 时，那块 10 MiB 数组不会被回收。

更严谨的说法是：**只要 b 对原 Map 的引用仍然存活，该数组就仍然可达，不会因为 a 被置为 nil 而被回收。**

如果之后 b 也不再被使用，编译器和 GC 可能判断该引用已经不再存活，并不一定要等到显式执行 `b = nil` 或者整个函数返回。

这又涉及第一章的对象生命周期问题。

另外，主动重建 Map 可以减少存活对象的内存占用，但不能保证进程 RSS 立即下降。

**扣分分类：** 对象生命周期与实际内存回收边界的表达，扣 1 分。

## **Q6 · 遍历期间删除：10/10**

完全正确。

你已经准确区分了单个 Goroutine 内的遍历修改，以及多个 Goroutine 未经同步的并发读写。

尤其是关于 `RWMutex` 的回答：

- 纯读取遍历使用读锁。
- 删除元素必须使用写锁。
- 如果遍历过程包含删除操作，整个相关临界区使用写锁。

最后一条在实际开发中尤其重要。

至于新增 Key 是否会在本轮遍历被访问，语言规范只保证它可能被访问，也可能被跳过，不应依赖具体的游标位置来预测。这一点作为补充，不影响满分。

# **二、Map 专项最终结课**

第三章 Map · 最终成绩

# **96.5 / 100**

第一讲：底层结构与基本操作

96

第二讲：扩容与内存管理

97

**全部 11 个知识点学习完成，不补考。**

## **面试前快速复习清单**

Map 面试自查

0 / 12

传统 Map：hmap、bmap、8 槽、低 B 位、tophash、overflow

Go 1.24 Swiss Table：Directory、Table、Group、H1/H2、Control Word

传统扩容：6.5 装载因子、溢出桶阈值、双倍与等量扩容

传统迁移：oldbuckets、nevacuate、写删推进、查询选择新旧桶

现代扩容：7/8 装载额度、growthLeft、1024 槽、Table Split

Tombstone：Empty 可终止探测，Deleted 不可终止探测

并发安全：不同 Key 也不安全，Runtime 检测不等于锁

Key 可比较性：Array、Struct、Interface 动态类型

遍历无序：提取 Key、排序、再查询

元素不可寻址：复制后写回，或者使用指针 Value

删除与 GC：对象可达性、Map 不自动缩容、主动重建

边遍历边删除：单协程合法，并发访问需要同步

重置复习清单

你目前的 Map 薄弱点已经不在核心原理，而在表达的严谨程度。特别注意不要混淆语言规范和具体 Runtime 实现，也不要把“可能”“通常”说成“一定”。

现阶段没有必要继续深入 Map 源码了。正式进入 Channel。

# **三、第四章 Channel 专项学习规划**

我重新读取了《小林 Coding Golang 面试题》第 29～35 页的相关内容。本章的知识点可以分成两讲，第一讲理解通信模型和底层数据结构，第二讲处理异常状态和复杂并发场景。

Golang面试题 \_ 小林coding.pdf



| 教材章节 | 知识点                    | 学习安排 |
| ---- | ---------------------- | ---- |
| 4.1  | CSP 并发编程模型             | 本讲   |
| 4.2  | Channel 底层实现、hchan     | 本讲   |
| 4.3  | Channel 发送数据流程         | 本讲   |
| 4.4  | Channel 接收数据流程         | 本讲   |
| 4.5  | 已关闭 Channel 的读取        | 第二讲  |
| 4.6  | Channel 与 Goroutine 泄漏 | 第二讲  |
| 4.7  | 关闭 Channel 的异常         | 第二讲  |
| 4.8  | 向已关闭 Channel 写入        | 第二讲  |
| 4.9  | select 多路复用            | 第二讲  |
| 4.10 | select 执行机制            | 第二讲  |

Go 八股学习进度

第 4 章 / 11 章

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

从这一章开始，我们要改变之前的学习视角。

此前 Slice 和 Map 的核心问题是：

**数据放在哪里？如何复制？什么时候重新分配内存？**

而 Channel 的核心问题是：

**多个 Goroutine 如何传递数据？什么时候阻塞？谁负责唤醒它们？**

你之前学习过的 RocketMQ、操作系统线程调度、互斥锁和生产者消费者模型，都可以帮助理解这一章。

# **四、Channel 第一讲：通信模型与底层实现**

## **4.1 什么是 CSP？**

### **4.1.1 为什么需要 CSP？**

先回忆第一章你答过的一道题。

```
var count = 0

func add() {
    count++
}
```

如果多个 Goroutine 同时调用 `add()`，就可能发生数据竞争。

传统的解决思路是给共享变量加锁：

```
var count = 0
var mu sync.Mutex

func add() {
    mu.Lock()
    defer mu.Unlock()

    count++
}
```

所有 Goroutine 都直接访问同一个共享变量，只不过需要通过 Mutex 协调访问顺序。

但我们可以换一种设计思路：

不让多个 Goroutine 直接修改 `count`，而是指定一个 Goroutine 专门负责管理 `count`。其他 Goroutine 想修改它时，就向这个管理者发送消息。

共享内存 + Mutex

多个 Goroutine 竞争同一共享资源，通过锁协调访问。

CSP + Channel

通过消息传递协调操作，由指定 Goroutine 管理数据。

这就是 CSP 的核心思想之一。

**CSP（Communicating Sequential Processes，通信顺序进程）** 是一种描述并发组件如何通过通信协作的模型。

Go 语言中的 Goroutine 与 Channel 体现了 CSP 风格的并发编程方式。

教材中的经典表述是：

> 通过通信共享内存，而不是通过共享内存来通信。

### **4.1.2 使用 Channel 实现计数器**

```
func main() {
    increments := make(chan int)
    result := make(chan int)

    go func() {
        count := 0

        for i := 0; i < 3; i++ {
            count += <-increments
        }

        result <- count
    }()

    increments <- 1
    increments <- 2
    increments <- 3

    fmt.Println(<-result)
}
```

最终输出：

```
6
```

这里的 `count` 只有一个 Goroutine 能直接修改。

主 Goroutine 不访问 `count`，而是发送增加量。负责计数的 Goroutine 接收消息、修改状态，最后通过另一个 Channel 返回计算结果。

### **4.1.3 CSP 是否意味着完全没有锁？**

不是。这是本节最容易出现的概念误区。

需要区分三个层次：

| 层次            | 是否使用锁                         |
| ------------- | ----------------------------- |
| 业务层           | 可以通过合理的消息传递避免手动加锁             |
| Channel 内部    | Runtime 使用内部锁保护共享状态           |
| Channel 传递的对象 | 如果仍然被多个 Goroutine 修改，可能需要额外同步 |

例如：

```
ch := make(chan *Product)
```

如果发送方发送一个 Product 指针之后，接收方开始修改 Product，而发送方也继续修改它，那么仍然可能发生数据竞争。

Channel 传递的是值。传递指针时，复制的是指针值，而不是深拷贝整个对象。

这又回到了你第一章和第二章掌握的值传递与共享内存问题。

**面试标准答案：**

CSP 是一种通过通信协调并发组件的模型。Go 通过 Goroutine 和 Channel 支持 CSP 风格的编程，可以利用消息传递和同步机制减少对共享可变状态的直接访问。但这并不意味着 Channel 底层无锁，也不意味着使用 Channel 就自动消除所有数据竞争。

## **4.2 Channel 的基础知识**

在进入 `hchan` 源码之前，先把基本语法和执行行为掌握清楚。

### **4.2.1 创建、发送与接收**

```
ch := make(chan int, 3)
```

这表示创建一个元素类型为 `int`、缓冲容量为 3 的 Channel。

发送数据：

```
ch <- 100
```

接收数据：

```
x := <-ch
```

也可以直接丢弃接收到的值：

```
<-ch
```

还可以使用：

```
x, ok := <-ch
```

其中 `ok` 用于区分正常接收到的数据与 Channel 已关闭且没有剩余数据时返回的零值。具体关闭机制留到下一讲。

### **4.2.2 Channel 的方向**

Go 允许限制 Channel 的使用方向。

| 类型           | 含义                 |
| ------------ | ------------------ |
| `chan int`   | 双向 Channel，可以发送和接收 |
| `chan<- int` | 仅允许发送              |
| `<-chan int` | 仅允许接收              |

例如：

```
func producer(ch chan<- int) {
    ch <- 100
}

func consumer(ch <-chan int) {
    value := <-ch
    fmt.Println(value)
}
```

然后：

```
func main() {
    ch := make(chan int)

    go producer(ch)
    consumer(ch)
}
```

这样的设计可以通过类型系统限制函数职责。

生产者只负责发送，消费者只负责接收，不应该在生产者内部随意读取任务。

方向限制发生在类型层面，它们仍然可以引用同一个底层 Channel。

## **4.3 有缓冲 Channel 与无缓冲 Channel**

这是后面理解发送和接收流程的基础。

### **4.3.1 无缓冲 Channel（Unbuffered Channel）**

```
ch := make(chan int)
```

等价于：

```
ch := make(chan int, 0)
```

无缓冲 Channel 没有用于暂存元素的队列空间。

如果一个 Goroutine 执行发送操作：

```
ch <- 100
```

但当前没有 Goroutine 能够接收，它就会阻塞。

反过来，如果执行接收操作：

```
x := <-ch
```

但当前没有发送者，它也会阻塞。

这种通信方式通常称为 **Rendezvous（会合式通信）**。

### **无缓冲 Channel 通信模拟**

{{< go-channel-detail mode="unbuffered" >}}

注意：无缓冲 Channel 的发送完成，意味着对应的接收操作已经参与通信，但**不代表接收方已经处理完后续业务逻辑**。

例如：

```
go func() {
    order := <-ch
    processOrder(order)
}()

ch <- order
```

主 Goroutine 的发送完成之后，`processOrder()` 不一定已经完成。

这一点在真实后端业务中非常重要。

### **4.3.2 有缓冲 Channel（Buffered Channel）**

```
ch := make(chan int, 3)
```

它允许最多三个元素暂存在缓冲区中。

例如：

```
ch <- 10
ch <- 20
ch <- 30
```

即使没有接收者，这三次发送也可以完成。

但如果继续：

```
ch <- 40
```

由于缓冲区已经满了，就会阻塞，直到有接收者使发送可以继续。

### **有缓冲 Channel 操作模拟**

{{< go-channel-detail mode="buffered" >}}

缓冲区为空且没有发送者时，接收操作会阻塞；缓冲区满且没有接收者时，发送操作会阻塞。

### **4.3.3 两种 Channel 的区别**

| 特征       | 无缓冲            | 有缓冲               |
| -------- | -------------- | ----------------- |
| 创建方式     | `make(chan T)` | `make(chan T, n)` |
| 容量       | 0              | n                 |
| 能否暂存数据   | 不能             | 可以                |
| 发送阻塞条件   | 没有可配对的接收者      | 缓冲区满且无法完成交接       |
| 接收阻塞条件   | 没有可配对的发送者      | 缓冲区空且没有可配对的发送者    |
| 主要用途     | 同步交接、执行协调      | 任务队列、流量缓冲         |
| 容量是否自动扩张 | 否              | 否                 |

这里与 Slice 有一个重要区别：

**Slice 可以通过 append 扩容，但 Channel 的缓冲容量在创建时就固定了。**

Channel 满了之后不会自动申请更大的缓冲区，而是让发送者等待。

这种机制能够形成 **Backpressure（背压）**。

如果后端的任务生产速度长期大于处理速度，缓冲区会逐渐填满，生产者最终也会被迫降低发送速度，而不是无限制积累任务。

## **4.4 Channel 的底层实现：hchan**

这部分对应教材的 4.2。

上一章 Map 的底层管理结构是 `hmap` 或现代 `Map`，而 Channel 的底层管理结构是 **hchan**。

我核对了教材中的结构体与 Go 官方 `runtime/chan.go` 源码。下面保留面试相关的核心字段，省略现代实现中额外的 Timer、测试支持等字段。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

Go



```
type hchan struct {
    qcount   uint
    dataqsiz uint
    buf      unsafe.Pointer

    elemsize uint16
    closed   uint32
    elemtype *_type

    sendx    uint
    recvx    uint

    recvq    waitq
    sendq    waitq

    lock     mutex
}
```

### **4.4.1 整体结构**

### **hchan 内存结构**

| 字段         | 含义                    |
| ---------- | --------------------- |
| `qcount`   | 缓冲区内当前存储的元素数量         |
| `dataqsiz` | 缓冲区总容量                |
| `buf`      | 缓冲区指针                 |
| `elemsize` | 单个元素的大小               |
| `elemtype` | 元素类型信息                |
| `closed`   | Channel 是否已关闭         |
| `sendx`    | 下一次缓冲发送的位置            |
| `recvx`    | 下一次缓冲接收的位置            |
| `sendq`    | 阻塞等待发送的队列             |
| `recvq`    | 阻塞等待接收的队列             |
| `lock`     | 保护 Channel 内部共享状态的互斥锁 |

这里你需要建立一个重要联系：

| Slice        | Channel    |
| ------------ | ---------- |
| `len`        | `qcount`   |
| `cap`        | `dataqsiz` |
| 底层数组指针       | `buf`      |
| 可以 append 扩容 | 缓冲容量固定     |
| 默认不保证并发访问安全  | 内部具有同步保护   |

当然，Channel 远比 Slice 复杂，因为它不仅管理数据，还管理等待这些数据的 Goroutine。

### **4.4.2 为什么使用环形队列？**

假设缓冲容量为 5，普通数组队列每次从头部取出元素时，如果将剩余元素全部向前移动，就会产生 O(n) 的搬运开销。

环形队列不需要这样做。

它只需要维护两个索引：

- `sendx`：下一次写入位置。
- `recvx`：下一次读取位置。

到达数组末尾后，索引重新回到开头。

例如：

\\[ sendx=(sendx+1)\bmod capacity \\]

接收索引采用相同的循环规则。

{{< go-channel-lab >}}

操作建议：先连续发送到缓冲区满，再接收一次，观察等待发送者如何补进腾出的槽位；之后切换到无缓冲模式，比较发送与接收必须会合的情况。这里的状态图是教学模型，帮助我们区分环形缓冲区、等待队列和关闭语义。

还有一个值得面试追问的点：

如果 `sendx == recvx`，是否表示队列为空？

**不一定。**

它可能表示队列为空，也可能表示队列已满。

因此 `hchan` 还需要 `qcount` 来区分这两种状态。

## **4.5 sendq、recvq 与 sudog**

这是整章最重要的前置概念之一。

我们知道，如果 Channel 无法立即完成发送或者接收，当前 Goroutine 就需要等待。

但问题是：

Runtime 怎么知道谁在等待？怎么知道它想发送什么数据？接收者的数据应该写到哪里？

答案就是 `sudog`。

### **4.5.1 什么是 sudog？**

你现阶段可以把 `sudog` 理解成一个描述 Goroutine 等待关系的记录。

它不是 Goroutine 本身，而是用于把 Goroutine 与某次等待操作关联起来的数据结构。

简化示意：

```
type sudog struct {
    g    *g
    next *sudog
    prev *sudog

    elem unsafe.Pointer

    // 其他字段省略
}
```

| 字段            | 作用                    |
| ------------- | --------------------- |
| `g`           | 指向正在等待的 Goroutine     |
| `next`、`prev` | 组织等待队列                |
| `elem`        | 记录发送数据所在位置，或接收数据的目标位置 |

`sendq` 和 `recvq` 则分别维护等待发送与等待接收的 `sudog`。

elem 保存的是地址信息，不是 sudog 直接内嵌了业务数据 100、200、300。

这里要区分两类队列：

| 队列              | 存放什么                    |
| --------------- | ----------------------- |
| Channel 的 `buf` | 已经进入缓冲区的数据              |
| `sendq`         | 尚未完成发送的 Goroutine 的等待记录 |
| `recvq`         | 尚未完成接收的 Goroutine 的等待记录 |

你不要把 `sendq` 和 `recvq` 当成两个业务数据缓冲区。

### **4.5.2 gopark 和 goready**

当一个 Goroutine 无法继续执行 Channel 操作时，Runtime 可以通过 `gopark()` 将它挂起。

当等待条件满足时，则可以使用 `goready()` 让它重新具备被调度执行的资格。

这里有两个非常重要的面试结论：

第一，**Channel 阻塞通常挂起的是 Goroutine，而不是让对应操作系统线程一直等待这个 Channel。** Runtime 可以继续调度其他 Goroutine。

第二，`goready()` 不意味着该 Goroutine 马上开始运行，而是将其转换为 Runnable 状态，等待调度器安排执行。

这正好复习了第一章 Goroutine 的知识。完整的 G、M、P 调度模型留到第九章展开。

# **五、Channel 发送数据的完整流程**

对应教材 4.3。

假设执行：

```
ch <- value
```

编译器通常会将其转换为相应的 Runtime 调用，进入 `chansend` 的相关逻辑。

正常发送路径可分为三种。

## **5.1 路径一：有等待接收者，直接交接**

假设 G2 已经执行：

```
x := <-ch
```

并且因为没有数据而阻塞，进入 `recvq`。

随后 G1 执行：

```
ch <- 100
```

### **路径一：直接数据交接**

Runtime 的执行逻辑是：

1. 获取 Channel 内部锁，检查是否已经关闭。
2. 检查 `recvq`，找到等待接收的 Goroutine。
3. 从等待记录中获得接收数据的目标地址。
4. 直接复制发送数据，不经过缓冲区。
5. 释放相关锁，将接收方唤醒。

不论是有缓冲 Channel 还是无缓冲 Channel，只要存在可配对的等待接收者，就可以采用这条直接交接路径。

而有缓冲 Channel 如果存在等待接收者，正常情况下也意味着其缓冲区为空，因此不会破坏 FIFO 顺序。

## **5.2 路径二：没有等待接收者，但缓冲区有空间**

此时：

\\[ qcount < dataqsiz \\]

Runtime 会将数据复制到 `buf[sendx]` 对应的槽位，然后：

```
sendx 向后移动一格，必要时回绕
qcount++
```

发送操作完成。

接收方不需要已经运行，也不需要立即处理这个数据。

这就是有缓冲 Channel 能够解耦生产者与消费者执行速度的原因。

## **5.3 路径三：不能立即完成发送**

如果没有等待接收者，而且缓冲区也没有可用空间，就需要阻塞。

包括无缓冲 Channel 没有接收者的情况。

Runtime 会创建或取得一个 `sudog`，记录当前 Goroutine 和待发送数据的位置，然后将它加入 `sendq`，通过 `gopark()` 挂起当前 Goroutine。

锁会在挂起过程中释放，不能一直持有锁等待接收者，否则接收者也无法进入 Channel 的临界区。

当其他 Goroutine 完成相应的数据接收后，这次发送才有机会完成并继续执行。

## **5.4 发送流程总图**

普通、非 nil Channel 的阻塞式发送主流程。关闭状态会进入异常分支，本讲暂不深入。

上述流程与 Go 官方 Runtime 的 `chansend` 实现一致。教材中“所有操作都必须先获取锁”的说法略有简化，实际实现还存在非阻塞操作的快速失败路径。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

Go



# **六、Channel 接收数据的完整流程**

对应教材 4.4。

接收操作：

```
value := <-ch
```

通常会进入 Runtime 的 `chanrecv` 相关逻辑。

如果只是背诵，接收流程看起来就是发送流程的镜像。但实际上有一个很有意思的特殊路径：**缓冲区已满，而且有等待发送者。**

这是本讲我最希望你理解的部分。

## **6.1 路径一：有等待发送者**

分两种情况。

### **无缓冲 Channel**

如果 `sendq` 中存在等待发送者，接收者可以直接从发送者记录的数据位置取得值，并将发送者唤醒。

不需要经过 `buf`。

### **有缓冲 Channel**

如果有缓冲 Channel 的 `sendq` 中存在等待发送者，在普通收发场景下，意味着缓冲区已满。

假设：

```
cap = 3

buf = [10, 20, 30]

sendq 中有 G4，等待发送 40。
```

现在一个接收者到来。

它应该接收 10 还是 40？

答案是 **10**。

因为 Channel 要保持已经入队数据的 FIFO 顺序，不能让正在等待发送的 40 越过缓冲区里的 10、20、30。

### **重点：满缓冲区存在等待发送者**

逻辑队列顺序

[10, 20, 30]

qcount

## **3**

接收者到达之前，缓冲区已满，G4 阻塞。

重置取出队首

中间阶段仅为教学拆解。实际 Runtime 在一次受锁保护的接收流程内完成交换，qcount 不需要先减一再加一。

这条路径的执行过程如下：

1. 从缓冲区队首取出最早进入的元素。
2. 将等待发送者的数据复制到刚刚取出元素的槽位。
3. 更新 `recvx` 和 `sendx`。
4. 缓冲区元素总数 `qcount` 保持不变。
5. 释放锁，并唤醒等待发送者。

这里不是接收者直接取得 40，也不是简单唤醒 G4 后让它重新与其他发送者竞争空槽，而是 Runtime 已经帮助 G4 完成了相应的数据交接。

这正是官方源码中 `recv()` 对已满缓冲区的处理。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

Go



## **6.2 路径二：没有等待发送者，但缓冲区有数据**

如果：

\\[ qcount>0 \\]

则：

```
从 buf[recvx] 取出元素
清理原槽位
recvx 向后移动一格，必要时回绕
qcount--
```

清理原槽位也有助于避免不必要地保留对已接收对象的引用，这和上一章 Map 删除后清理引用的知识有一定相似性。

## **6.3 路径三：没有数据可接收**

如果没有等待发送者，而且缓冲区为空，就需要阻塞。

Runtime 为当前 Goroutine 创建等待记录，其中记录了接收数据所需的目标位置，然后：

```
加入 recvq
调用 gopark
等待发送者到来
```

将来其他 Goroutine 发送数据时，可以直接把数据复制到等待接收者的目标位置，再唤醒它。

## **6.4 接收流程总图**

普通、未关闭 Channel 的接收主流程。已关闭 Channel 的特殊路径将在下一讲展开。

# **七、Channel 的并发安全与同步语义**

你刚刚学完 Map，所以很自然会产生一个问题：

为什么 Map 不支持并发读写，而 Channel 却可以？

答案是 Channel 本身就是一个为并发通信设计的同步原语。

其内部的 `hchan.lock` 保护缓冲区状态、等待队列、索引等共享数据。调用方可以在多个 Goroutine 中安全地执行普通的发送与接收操作，而不必给每次操作额外套一把 Mutex。

但还有一个比内部锁更重要的概念。

## **Happens-before（先行发生关系）**

假设：

```
func main() {
    var result int
    done := make(chan struct{})

    go func() {
        result = 100
        done <- struct{}{}
    }()

    <-done
    fmt.Println(result)
}
```

这段程序能够保证打印 `100`。

原因并不只是两个 Goroutine 恰好按照我们期望的顺序执行，而是 Channel 的发送和接收建立了同步关系。

先发生的 `result = 100`，通过发送与对应接收的同步关系，保证接收完成后可以观察到该写入。

这是 Go 内存模型明确规定的语义。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

The Go Programming Language



如果删除：

```
<-done
```

那么 `main()` 就没有了这条同步保证，甚至可能在工作 Goroutine 修改 `result` 之前就已经执行结束。

现在只需要记住：**Channel 不只是一个数据队列，它同时也是 Goroutine 之间的同步工具。**

# **八、实际后端业务案例**

## **8.1 利用 Channel 实现进程内任务队列**

假设在 StablePay 中，某些不需要立即完成的非关键任务，例如操作日志处理，需要交给独立的 Goroutine 执行。

我们可以使用有缓冲 Channel 实现一个简单的任务队列。

```
type Job struct {
    OrderID string
    Action  string
}
```

工作 Goroutine：

```
func worker(jobs <-chan Job) {
    for i := 0; i < 3; i++ {
        job := <-jobs

        fmt.Println(
            "processing:",
            job.OrderID,
            job.Action,
        )
    }
}
```

主程序：

```
func main() {
    jobs := make(chan Job, 2)

    var wg sync.WaitGroup
    wg.Add(1)

    go func() {
        defer wg.Done()
        worker(jobs)
    }()

    jobs <- Job{"order-001", "audit"}
    jobs <- Job{"order-002", "audit"}
    jobs <- Job{"order-003", "audit"}

    wg.Wait()
}
```

这里复用了第一章已经讲过的 `WaitGroup`，确保主程序不会在 Worker 完成任务之前退出。

不过这只是教学用的固定任务数量示例。真正的 Worker Pool 通常还需要循环退出、关闭 Channel、取消信号与错误处理机制，这些内容将在下一讲和 Context 专项继续学习。

## **8.2 Channel 和 RocketMQ 有什么区别？**

你之前已经学习了 Kafka、RocketMQ 和 RabbitMQ，所以应该能够比较自然地理解 Channel。

但不要认为 Channel 就是一个简化版的分布式消息队列。

| 维度     | Go Channel          | RocketMQ          |
| ------ | ------------------- | ----------------- |
| 作用范围   | 同一进程中的 Goroutine    | 跨进程、跨服务           |
| 数据存储   | 进程内内存               | 支持持久化存储           |
| 进程退出   | 未处理数据可能丢失           | 根据持久化及可靠性配置提供恢复能力 |
| 通信方式   | Goroutine 之间发送与接收   | 网络通信              |
| 背压     | 缓冲区满后阻塞发送者          | Broker、客户端等多层流控   |
| ACK、重试 | 没有内建的业务级可靠投递机制      | 支持相应的消费确认和重试机制    |
| 适用场景   | 进程内任务协调、Worker Pool | 分布式业务解耦、异步可靠消息    |

对于 StablePay 这样的支付业务，订单结算、支付状态更新等不能丢失的重要事件，不应该仅依靠内存 Channel 保存。

Channel 可以在进程内部协调工作 Goroutine，但不能替代 RocketMQ、数据库事务或者持久化任务机制。

# **九、本讲核心知识速记**

| 面试考点            | 必须掌握的内容                     |
| --------------- | --------------------------- |
| CSP             | 通过通信协调并发组件，减少共享可变状态         |
| 无缓冲 Channel     | 发送者与接收者配对完成通信               |
| 有缓冲 Channel     | 固定容量，满时发送阻塞，空时接收阻塞          |
| hchan           | 环形缓冲区、两个等待队列、内部锁            |
| qcount、dataqsiz | 当前缓冲元素数量、总容量                |
| sendx、recvx     | 下一次写入和读取的位置                 |
| sudog           | 描述 Goroutine 的等待关系          |
| gopark          | 挂起当前 Goroutine              |
| goready         | 将等待者转换为 Runnable            |
| 发送直接交接          | recvq 有等待者时跳过缓冲区            |
| 接收满缓冲区          | 先取队首，再补入等待发送的数据             |
| 并发安全            | Channel 内部安全，不代表传递对象自动安全    |
| 同步语义            | 发送与对应接收建立 happens-before 关系 |

其中源码层面最值得背诵的是下面六种路径：

| 操作      | 条件     | 行为          |
| ------- | ------ | ----------- |
| Send    | 有等待接收者 | 直接复制，唤醒接收者  |
| Send    | 缓冲区未满  | 写入缓冲区       |
| Send    | 无法立即发送 | 加入 sendq，挂起 |
| Receive | 有等待发送者 | 直接交接或缓冲区交换  |
| Receive | 缓冲区有数据 | 读取缓冲区       |
| Receive | 无法立即接收 | 加入 recvq，挂起 |

只要能够从这六条路径推演 Goroutine 状态变化，你就已经掌握了 Channel 底层实现的主干。

# **十、Channel 第一讲费曼考核**

本轮满分 100 分，共六题。

结合你之前 Map 和 Slice 的表现，我会提高时序推演题的比重，而不是让你单纯背诵 `hchan` 的字段。

Q1 CSP 与并发模型

15 分

Q2 有缓冲与无缓冲

15 分

Q3 hchan 与环形队列

20 分

Q4 Channel 发送流程

20 分

Q5 Channel 接收流程

20 分

Q6 同步与共享对象

10 分

第四章 · Channel 第一讲考核

6 / 6

123456

### **Q6 · Channel 同步与共享对象**

10 分

// 场景 A\
var result int\
done := make(chan struct{})\
\
go func() {\
&#x20;   result = 100\
&#x20;   done <- struct{}{}\
}()\
\
<-done\
fmt.Println(result)\
\
// 场景 B\
ch := make(chan \*Product)

① 场景 A 为什么能够保证打印 100？如果删除 <-done，是否仍有保证？\
② 场景 B 中发送一个 Product 指针之后，发送方和接收方同时修改该 Product，是否安全？Channel 内部的锁为什么不能保证这个对象的业务并发安全？

上一题0 / 6 已作答提交批改&#x20;

未作答题目按零分计。检查漏答

# **十一、当前学习成绩记录**

### **Go 专项成绩**

0%25%50%75%100%Go 基础SliceMap

第一章 Go 基础

84.5 分

第二章 Slice

74 分

第三章 Map

96.5 分

第四章 Channel

第一讲待考核

第五章 Sync

待学习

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

Map 两讲均为百分制，因此采用等权平均成绩。Slice 正式成绩包含一道未回答的 20 分题。

本讲依据原教材 4.1～4.4 展开，并使用官方源码与语言规范补充了教材中关于内部锁、阻塞唤醒和缓冲区交换的细节；没有要求你提前掌握 GMP 完整调度模型或 `selectgo` 源码。

**下一讲重点：Channel 的生命周期与异常处理。** 包括 nil Channel、关闭 Channel 后的读写行为、Goroutine 泄漏、select 随机选择及阻塞机制。这些内容比记忆 `hchan` 字段更加贴近真实 Go 后端面试。
本轮 Channel 专项第一讲，我给你 **97/100 分，正式通过。**

这次和之前 Map 专项的表现比较接近，但 Channel 更考验对程序执行时序的理解。尤其是 Q3 环形缓冲区和 Q5 满缓冲区接收，你不仅给出了正确结果，还能准确推演物理存储位置、逻辑 FIFO 顺序以及 Goroutine 状态变化。

目前你的主要问题已经不是无法理解底层机制，而是偶尔将某条特定执行路径的行为概括成整个机制的行为。

按照约定，本轮不补考，直接进入 Channel 专项第二讲，也是本章最后一讲。

# **一、Channel 第一讲费曼测试批改**

第四章 · Channel 第一讲

# **97 / 100**

核心执行流程已经掌握

通过

Q1 CSP 与并发模型

15/15

Q2 有缓冲与无缓冲

14/15

Q3 hchan 与环形队列

20/20

Q4 Channel 发送流程

18/20

Q5 Channel 接收流程

20/20

Q6 同步与共享对象

10/10

## **Q1 · CSP 与并发模型：15/15**

完全正确。

你准确区分了两种并发设计思想：

| 比较维度        | Mutex + 共享内存 | CSP + Channel |
| ----------- | ------------ | ------------- |
| 谁管理数据       | 多个 Goroutine | 指定的 Goroutine |
| 如何协调        | 竞争锁          | 传递消息          |
| 业务层是否需要显式加锁 | 通常需要         | 合理设计时可以避免     |
| 底层是否存在锁     | 是            | Channel 内部也有锁 |

尤其是你对指针传递的解释，说明你已经能够将第一章的值传递、第二章的共享内存和第四章的并发通信结合起来。

唯一需要注意的是，CSP 并不要求所有应用都必须采用一个管理者 Goroutine。单一管理者只是其中一种典型的状态管理模式。

另外，共享对象也不一定分配在堆上，这是编译器决定的。不过在本题中不影响核心答案，不扣分。

## **Q2 · 有缓冲与无缓冲 Channel：14/15**

前三问全部正确。

原程序的执行结果是：

```
A
fatal error: all goroutines are asleep - deadlock!
```

第三次发送时：

```
len(ch) = 2
cap(ch) = 2
```

如果改成无缓冲 Channel，则第一次发送 `ch <- 10` 就会阻塞，连 A 也不会输出。

扣 1 分来自第四问：

> 对于有缓冲 Channel 来说，发送操作完成仅仅表示数据已经被成功塞进了缓冲区队列里。

这个说法忽略了上一讲的直接交接路径。

即使是有缓冲 Channel，如果 `recvq` 中已经存在等待接收者，发送者仍然可以直接将数据复制到接收者的目标位置，而不经过缓冲区。

因此应当这样表述：

**发送完成只意味着此次通信中的数据传递已经完成，可能是进入缓冲区，也可能是直接交给接收者；不代表消费者已经完成业务处理。**

扣分分类：知识边界遗漏，扣 1 分。

## **Q3 · hchan 与环形缓冲区：20/20**

全部正确，包括每一步的索引计算。

| 执行操作  | qcount | sendx | recvx | 逻辑队列         |
| ----- | ------ | ----- | ----- | ------------ |
| 初始化   | 0      | 0     | 0     | `[]`         |
| 发送 10 | 1      | 1     | 0     | `[10]`       |
| 发送 20 | 2      | 2     | 0     | `[10,20]`    |
| 接收 x  | 1      | 2     | 1     | `[20]`       |
| 发送 30 | 2      | 0     | 1     | `[20,30]`    |
| 发送 40 | 3      | 1     | 1     | `[20,30,40]` |
| 接收 y  | 2      | 1     | 2     | `[30,40]`    |

最终环形缓冲区状态

x

# **10**

y

# **20**

qcount

# **2**

你对 `sendx == recvx` 的解释也完全正确。

对于有缓冲 Channel，这两个索引相等可能表示空，也可能表示满，因此必须结合 `qcount` 判断。

相比之前 Slice 中偶尔算错 `cap` 的情况，这一次你的内存位置和边界计算没有出现错误。

## **Q4 · Channel 发送流程：18/20**

三个核心路径全部正确。

| 场景       | 你的判断           | 评价 |
| -------- | -------------- | -- |
| A：有等待接收者 | 直接复制，唤醒 G2     | 正确 |
| B：缓冲区未满  | 写入 buf，更新索引和计数 | 正确 |
| C：缓冲区已满  | sudog 入队，挂起 G1 | 正确 |

而且你主动解释了场景 C 中，接收者可以帮助等待发送者完成数据写入，这说明你已经理解了发送与接收两个流程之间的联系。

有两处需要修正。

### **第一处：遗漏发送前的关闭状态检查（-1）**

完整的普通发送路径中，获得内部锁之后还需要检查 `closed` 状态。

如果 Channel 已关闭，发送不会继续进入正常的直接交接、写缓冲区或挂起逻辑，而会发生 panic。

这是上一讲已经提及的检查步骤，本讲会进一步展开。

### **第二处：gopark 的职责表述（-1）**

你说：

> gopark 负责释放掉刚刚拿到的 hchan.lock。

从执行效果上理解没有问题，但从源码职责上，更精确的说法是：

Channel 的挂起流程使用 `gopark`，并传入相应的提交回调，在安全地挂起当前 Goroutine 的过程中释放 Channel 内部锁。

`gopark` 本身是一个通用的调度挂起机制，并不是专门用于释放 Channel 锁的函数。

持有 hchan.lock，构造 sudog

将 sudog 加入 sendq

gopark 挂起流程 + 回调释放锁

当前 G 进入 Waiting

调度器可以安排其他 G 执行

另外，操作系统线程可以转去执行其他 Goroutine，但不代表一定立即存在另一个可运行任务，也不保证系统资源永远不会耗尽。

你对 `goready` 与 Runnable 的区分正确，不扣分。

## **Q5 · Channel 接收流程：20/20**

这是本轮最重要的一题，你全部答对了。

### **满缓冲区接收的前后变化**

操作前

## **10**

## **20**

## **30**

recvx = sendx = 0sendq：G4 等待发送 40

G5 取得 10，并在同一次持锁操作中将 40 补入 buf[0]。

操作后

## **40**

## **20**

## **30**

recvx = sendx = 1G4：Runnable

逻辑 FIFO 顺序

**[20, 30, 40]**

qcount

**3 → 3**

你不仅给出了所有正确结果，还抓住了三个源码级重点：

第一，G4 不需要被唤醒后重新竞争缓冲区空槽，因为 G5 已经帮它完成了数据复制。

第二，`qcount` 保持不变，因为缓冲区队首元素的取出和待发送元素的补入属于同一次交换操作。

第三，普通缓冲接收需要清理原槽位，避免不必要地保留对象引用。这是你之前 Map 和 GC 知识的有效迁移。

这道题已经达到本阶段的面试要求。

## **Q6 · Channel 同步与共享对象：10/10**

完全正确。

你的 happens-before 推理是本题的标准答案：

子 Goroutine：result = 100

done 发送操作

Channel 建立同步关系

main：done 接收完成

fmt.Println(result)

删除接收操作后，不仅不能保证输出 100，还会失去对共享变量读写的同步保证。

你对指针传递后的对象所有权也已经有了初步认识：发送方通过约定放弃对对象的后续访问，可以减少数据竞争；如果双方仍需共享可变对象，则必须采取适当的同步措施。

# **二、Channel 第二讲：生命周期、异常处理与 select**

第四章 · Channel 专项

最终讲

4.1～4.4 CSP、hchan、发送与接收

97 分通过

4.5 已关闭 Channel 的读取

本讲

4.6 Channel 与 Goroutine 泄漏

本讲

4.7 关闭 Channel 的异常

本讲

4.8 向已关闭 Channel 发送数据

本讲

4.9 select 多路复用

本讲

4.10 select 执行机制

本讲

4.11 select 底层实现

本讲

我重新核对了教材第 34～36 页，发现第四章实际上还有 **4.11 select 的实现原理**，因此本讲一并覆盖，不额外增加课程。

此外，教材有三处需要依据官方语言规范和 Runtime 源码进行修正：

| 教材表述                          | 准确结论                          |
| ----------------------------- | ----------------------------- |
| 关闭只读 Channel 会 panic          | 属于编译错误                        |
| 向关闭的 Channel 发送时，在加锁前直接 panic | 普通发送路径在加锁后检查 closed 并触发 panic |
| select 随机选择能够避免饥饿             | 降低长期偏向某个分支的风险，但不保证绝对公平或无饥饿    |

本讲最大的变化是：上一讲我们讨论的是一个正常、已经初始化、尚未关闭的 Channel；这一讲需要进一步考虑 **nil、closed、empty、full** 四种状态，以及多个 Channel 同时参与通信时如何协调。

## **4.5 从已经关闭的 Channel 还能读取数据吗？**

### **4.5.1 close 到底做了什么？**

先来看：

```
ch := make(chan int, 3)

ch <- 10
ch <- 20

close(ch)
```

你可能直觉上会认为，`close(ch)` 相当于销毁了这个 Channel。

实际上并不是。

**close 的含义是：此 Channel 不再接受新的发送操作，而不是销毁 Channel 或清空其缓冲区。**

因此，关闭之后依然可以取出之前发送成功的数据。

### **4.5.2 双返回值接收：v, ok**

```
ch := make(chan int, 3)

ch <- 10
ch <- 20

close(ch)

v1, ok1 := <-ch
v2, ok2 := <-ch
v3, ok3 := <-ch
v4, ok4 := <-ch

fmt.Println(v1, ok1)
fmt.Println(v2, ok2)
fmt.Println(v3, ok3)
fmt.Println(v4, ok4)
```

输出：

```
10 true
20 true
0 false
0 false
```

这里的 `ok` 并不是简单判断 Channel 是否关闭。

它真正表示的是：**本次接收是否获得了一个真实发送的元素。**

| Channel 状态   | 接收行为         |
| ------------ | ------------ |
| 未关闭，有缓冲数据    | 返回数据，true    |
| 未关闭，无数据也无发送者 | 阻塞           |
| 已关闭，仍有缓冲数据   | 返回数据，true    |
| 已关闭，缓冲区已空    | 立即返回零值，false |

这就是为什么 Channel 已经关闭，`ok` 仍然可能为 true。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

The Go Programming Language



### **交互演示：关闭与读取**
{{< go-channel-detail mode="close" >}}

教学模拟：展示各操作的结果，不模拟真实程序发生 panic 或阻塞后的控制流。

### **4.5.3 为什么不能只通过零值判断关闭？**

假设：

```
ch := make(chan int, 1)

ch <- 0
close(ch)

a, ok1 := <-ch
b, ok2 := <-ch

fmt.Println(a, ok1)
fmt.Println(b, ok2)
```

输出：

```
0 true
0 false
```

两个结果都是 0，但是含义完全不同。

第一个 0 是生产者真实发送的业务数据；第二个 0 是 Channel 关闭并耗尽后，Runtime 返回的类型零值。

这与 Map 的 comma-ok 语法有些相似：

```
v, ok := m["apple"]
```

不能只通过 Value 的零值判断 Map 是否包含这个 Key，同理也不能通过 Channel 接收的零值判断是否已经结束通信。

### **4.5.4 使用 for range 持续接收 Channel**

上一讲我们的 Worker 需要提前知道任务数量：

```
for i := 0; i < 3; i++ {
    job := <-jobs
    process(job)
}
```

但真实业务中，消费者通常不知道生产者总共会产生多少条任务。

Go 提供了更自然的写法：

```
for job := range jobs {
    process(job)
}
```

它在语义上近似于：

```
for {
    job, ok := <-jobs

    if !ok {
        break
    }

    process(job)
}
```

来看完整例子：

```
func main() {
    ch := make(chan int, 2)

    go func() {
        ch <- 10
        ch <- 20
        ch <- 30

        close(ch)
    }()

    for v := range ch {
        fmt.Println(v)
    }

    fmt.Println("finished")
}
```

输出：

```
10
20
30
finished
```

关键是：

**for range 不是在 Channel 暂时为空时退出，而是在 Channel 已关闭且数据全部读取完毕后退出。**

如果生产者发送完数据却忘记关闭 Channel，消费者就可能永远等待下一条数据。

这正好引出下面的 Goroutine 泄漏。

## **4.6 Channel 为什么可能导致 Goroutine 泄漏？**

### **4.6.1 什么是 Goroutine 泄漏？**

你之前已经知道：

```
Running → Waiting → Runnable → Running
```

正常情况下，Goroutine 在等待条件满足后会被唤醒，最终执行完毕并退出。

但如果等待条件永远无法满足，它就可能永久停留在 Waiting 状态。

这种已经失去业务价值、却无法正常退出的 Goroutine，就是 **Goroutine Leak（Goroutine 泄漏）**。

### **4.6.2 泄漏场景一：永远没有发送者**

```
func startWorker() {
    ch := make(chan int)

    go func() {
        value := <-ch
        fmt.Println(value)
    }()
}
```

`startWorker()` 返回后，已经没有其他代码负责向这个 Channel 发送数据。

工作 Goroutine 会一直阻塞。

你可能会问：既然没人使用这个 Goroutine，GC 为什么不直接回收它？

因为 Go 的垃圾回收不会负责判断一个业务 Goroutine 是否还有继续运行的价值。Goroutine 必须通过自身的控制流退出。

泄漏的 Goroutine 还可能持有栈空间、Channel 和堆对象的活跃引用，从而引起间接内存泄漏。Go 官方的并发 Pipeline 指南也专门讨论了这个问题。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

The Go Programming Language



### **4.6.3 泄漏场景二：消费者提前退出**

这个场景在 AI Agent 后端中非常常见。

假设我们启动一个后台任务查询商品信息：

```
func searchAsync() <-chan string {
    result := make(chan string)

    go func() {
        data := searchProduct()

        result <- data
    }()

    return result
}
```

如果调用方后来放弃了此次查询，例如用户取消请求或者已经从其他搜索服务获得满意结果，那么可能不再读取 `result`。

但是后台 Goroutine 仍然会执行：

```
result <- data
```

因为没有接收者，它将永远阻塞。

这里还有一个关键区别。

| 概念           | 含义                               |
| ------------ | -------------------------------- |
| 正常阻塞         | 等待一个未来可能满足的条件                    |
| Goroutine 泄漏 | Goroutine 已经不再有用，却无法退出           |
| Deadlock     | 相关任务无法继续推进                       |
| 全局死锁检测       | Runtime 发现整个程序没有能够继续推进的执行路径时报告错误 |

一个长时间运行的 HTTP 服务，即使已经泄漏了几千个 Goroutine，只要其他请求仍能正常处理，就不一定触发全局死锁检测。

因此，没有出现 `fatal error: all goroutines are asleep` 并不代表没有 Goroutine 泄漏。

### **4.6.4 如何观察 Goroutine 泄漏？**

实际后端开发中，可以通过：

```
runtime.NumGoroutine()
```

观察当前存在的 Goroutine 数量。

如果请求已经结束，但是 Goroutine 数量持续增长而不能回落，就值得进一步检查。

还可以使用：

```
import _ "net/http/pprof"
```

配合已经启动的 HTTP 服务查看 Goroutine Profile，定位大量 Goroutine 是否阻塞在：

```
chan send
chan receive
select
```

这就复用了第一章匿名导入与 `init()` 的知识。

不过，Goroutine 数量增加本身并不能证明泄漏。正常业务负载增加也可能导致数量上升，需要结合请求生命周期和阻塞栈判断。

解决泄漏的通用方式将在学完 `select` 后讲解。

## **4.7 关闭 Channel 会产生哪些异常？**

这一节需要正式引入 **nil Channel**。

### **4.7.1 nil Channel 与空 Channel**

这两个概念非常容易混淆。

```
var a chan int

b := make(chan int)

c := make(chan int, 3)
```

三者的区别：

| Channel | 是否为 nil | len | cap |
| ------- | ------- | --- | --- |
| a       | true    | 0   | 0   |
| b       | false   | 0   | 0   |
| c       | false   | 0   | 3   |

nil Channel 尚未引用有效的底层 Channel；无缓冲 Channel 则已经完成初始化。

对于 `a`：

```
a <- 100
```

永久阻塞。

```
x := <-a
```

同样永久阻塞。

因为 nil Channel 根本没有可供通信的底层实例。

即使另一个 Goroutine 也对 nil Channel 执行接收，也无法和它完成配对。

这与 nil Map 的行为不同。

| 数据结构    | nil 状态下读取 | nil 状态下写入 |
| ------- | --------- | --------- |
| Map     | 返回零值      | panic     |
| Channel | 永久阻塞      | 永久阻塞      |

还需要注意：一个 Goroutine 已经阻塞在 nil Channel 上之后，再将原来的变量赋值为一个新 Channel，并不能使之前的操作恢复。

因为那次通信已经使用了原先的 nil Channel 值。

### **4.7.2 Channel 的完整状态行为表**

这是本章面试前最值得背诵的一张表。

| Channel 状态 | Send      | Receive  | Close |
| ---------- | --------- | -------- | ----- |
| nil        | 阻塞        | 阻塞       | panic |
| 开放、无缓冲     | 等待接收者     | 等待发送者    | 成功    |
| 开放、有缓冲且空   | 成功        | 无发送者时阻塞  | 成功    |
| 开放、有缓冲且未满  | 成功        | 成功       | 成功    |
| 开放、有缓冲且满   | 无法立即交接时阻塞 | 成功       | 成功    |
| 已关闭、还有数据   | panic     | 数据、true  | panic |
| 已关闭、没有数据   | panic     | 零值、false | panic |

表格中的等待与阻塞描述的是普通通信操作，暂不考虑 `select default` 的非阻塞处理。

### **4.7.3 三种非法关闭行为**

**第一种：关闭 nil Channel。**

```
var ch chan int
close(ch)
```

结果：

```
panic: close of nil channel
```

**第二种：重复关闭。**

```
ch := make(chan int)

close(ch)
close(ch)
```

结果：

```
panic: close of closed channel
```

**第三种：关闭仅接收 Channel。**

```
func consumer(ch <-chan int) {
    close(ch)
}
```

结果是编译错误，而不是运行时 panic。

这是原教材需要修正的地方。

Go 的类型系统不允许对仅接收 Channel 执行关闭操作。不过，双向 Channel 和仅发送 Channel 都允许调用 `close`。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

The Go Programming Language



### **4.7.4 谁应该负责关闭 Channel？**

通常遵循下面的工程原则：

**由负责发送生命周期的一方关闭 Channel。**

如果只有一个生产者，它通常可以在发送完成后直接关闭。

```
func producer(ch chan<- int) {
    defer close(ch)

    ch <- 10
    ch <- 20
}
```

如果存在多个生产者，就不能让每个生产者都调用 `close`。

因为第一个完成的生产者关闭 Channel 后，其他生产者可能还没有完成发送。

例如：

```
var wg sync.WaitGroup

ch := make(chan int)

wg.Add(2)

go func() {
    defer wg.Done()
    ch <- 10
}()

go func() {
    defer wg.Done()
    ch <- 20
}()

go func() {
    wg.Wait()
    close(ch)
}()

for v := range ch {
    fmt.Println(v)
}
```

这样就能保证关闭发生在所有生产者完成发送之后。

注意，生产者负责关闭是一种推荐的生命周期设计原则，不是说 Go 语言在语法上绝对禁止接收者关闭双向 Channel。

## **4.8 向已经关闭的 Channel 发送数据会怎样？**

答案是直接产生运行时 panic。

```
ch := make(chan int, 100)

close(ch)

ch <- 10
```

即使缓冲区还有 100 个空位，也不能发送。

```
panic: send on closed channel
```

### **4.8.1 从 Runtime 角度理解 close**

回忆上一讲的 `hchan`：

```
type hchan struct {
    // ...
    closed uint32

    recvq waitq
    sendq waitq

    lock mutex
}
```

关闭操作通常通过 `closechan()` 实现，其核心过程可以概括为：

检查 Channel 是否为 nil

获取 hchan.lock，检查是否重复关闭

设置 closed = 1

**处理 recvq**

清理接收目标，记录接收失败状态。

**处理 sendq**

记录待发送操作失败，不再写入数据。

释放 Channel 内部锁

唤醒之前阻塞的 Goroutine

最需要理解的是，关闭 Channel 不只是修改一个标志位，还需要处理此前已经进入等待队列的 Goroutine。

### **4.8.2 已经阻塞的发送者和接收者会发生什么？**

假设有一个尚未关闭的无缓冲 Channel，G1 正在等待接收。

另一个 Goroutine 执行：

```
close(ch)
```

G1 将被唤醒，其接收操作返回零值和 false。

反过来，如果 G1 正在等待发送，另一个 Goroutine 关闭了 Channel，那么 G1 将被唤醒，并在恢复执行时触发 `send on closed channel` panic。

阻塞接收者

Waiting · recvq

Channel 关闭

Runnable

零值、false

阻塞发送者

Waiting · sendq

Channel 关闭

Runnable

panic

因此，不能单纯通过关闭一个任务 Channel 来安全地取消所有生产者。这可能直接导致发送者 panic。

以上流程与官方 `runtime/chan.go` 中的 `closechan()` 以及 `chansend()` 实现相符。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

Go+1



### **4.8.3 能不能先判断 Channel 是否关闭，再发送？**

假设你自己实现了一个：

```
if !isClosed(ch) {
    ch <- value
}
```

即使 `isClosed()` 能够正确判断检查瞬间的状态，这段代码依然存在问题。

因为检查和发送是两个独立的操作。

```
G1：检查 Channel 尚未关闭
G2：关闭 Channel
G1：执行发送 → panic
```

这其实是之前学习 MySQL 和并发锁时接触过的典型 **Check-Then-Act 竞态问题**。

同理，`len(ch) < cap(ch)` 也不能保证下一次发送不会阻塞，因为其他 Goroutine 可能已经抢先填满了缓冲区。

正确的思路是设计清晰的发送生命周期，保证所有发送操作结束后才关闭 Channel，而不是发送前反复检查其状态。

# **三、select 多路复用机制**

## **4.9 什么是 select？**

目前我们学习的 Channel 操作都只涉及一个 Channel。

```
value := <-ch
```

这意味着当前 Goroutine 只能等待 `ch`。

但是真实后端服务可能同时等待：

- 商品搜索结果。
- 请求取消信号。
- 请求超时信号。
- 其他服务的响应结果。

如果按顺序读取这些 Channel，就可能因为第一个 Channel 阻塞，错过其他已经可用的消息。

Go 提供了 `select` 来解决这个问题。

```
select {
case value := <-ch1:
    fmt.Println("ch1:", value)

case value := <-ch2:
    fmt.Println("ch2:", value)
}
```

`select` 是 Go 专门用于多个 Channel 通信操作的多路复用控制结构。

它既可以监听接收操作，也可以监听发送操作：

```
select {
case v := <-input:
    fmt.Println(v)

case output <- 100:
    fmt.Println("sent")
}
```

一次 `select` 最多选择一个 case 执行。

如果希望持续监听，需要将其放入循环：

```
for {
    select {
    case v := <-ch1:
        process(v)

    case <-done:
        return
    }
}
```

## **4.10 select 的执行机制**

### **4.10.1 四条核心规则**

| 当前状态                   | select 的行为     |
| ---------------------- | -------------- |
| 只有一个 case 就绪           | 执行该 case       |
| 多个 case 同时就绪           | 均匀伪随机选择一个      |
| 没有 case 就绪，但存在 default | 执行 default，不阻塞 |
| 没有 case 就绪，也没有 default | 挂起当前 Goroutine |

这里需要注意，`select` 不保证按照代码编写顺序执行 case，也不保证每个 case 最终一定获得执行机会。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

The Go Programming Language



### **4.10.2 交互模拟 select**

### **select 执行规则模拟**
{{< go-channel-detail mode="select-ready" >}}

重置统计仅模拟就绪分支选择规则，各次演示独立，不消耗实际 Channel 数据。

### **4.10.3 default 如何实现非阻塞操作？**

例如：

```
ch := make(chan int, 1)

ch <- 10

select {
case ch <- 20:
    fmt.Println("sent")

default:
    fmt.Println("queue full")
}
```

输出：

```
queue full
```

因为 Channel 已经满了，发送操作不能立即完成。

但 `select` 存在 default，因此不会让当前 Goroutine 阻塞。

这个设计在进程内任务队列中非常实用：

```
func TrySubmit(jobs chan<- Job, job Job) bool {
    select {
    case jobs <- job:
        return true

    default:
        return false
    }
}
```

队列满时，调用者可以选择拒绝请求、返回错误或者进入其他降级路径，而不是一直等待。

不过这种写法假设 Channel 的关闭生命周期已经得到正确管理，它不能防止向已关闭 Channel 发送时产生 panic。

### **4.10.4 default 也可能带来 CPU 空转**

下面的代码看起来似乎很灵活：

```
for {
    select {
    case v := <-ch:
        process(v)

    default:
    }
}
```

但是，如果 `ch` 长时间没有数据，程序就会不断执行空的 default 分支。

```
select → default → select → default → ...
```

Goroutine 并没有进入 Waiting，而是在不断循环检查。

这就是 **Busy Loop（忙循环）**，可能造成不必要的 CPU 消耗。

如果业务没有其他必须执行的操作，应该去掉 default：

```
for {
    select {
    case v := <-ch:
        process(v)
    }
}
```

当然，上面仍然缺少正常退出机制，我们接下来会补上。

### **4.10.5 select 如何实现超时控制？**

```
select {
case result := <-resultCh:
    fmt.Println(result)

case <-time.After(2 * time.Second):
    fmt.Println("timeout")
}
```

这里 `time.After()` 返回一个 Channel，当计时到达指定时长后，该 Channel 可以提供一个时间值。

因此当前 Goroutine 不需要自己不断检查时钟，只需要等待：

```
resultCh 就绪
        或
timeout Channel 就绪
```

但需要特别注意：

**超时返回并不等于后台任务自动停止。**

假设后台搜索 Goroutine 还在执行 HTTP 请求，即使主 Goroutine 已经进入 timeout 分支，它仍然可能继续执行，并在之后尝试向没人接收的结果 Channel 发送数据。

超时只是解决了调用者等待多久的问题，没有自动解决后台任务的生命周期问题。

## **4.10.6 nil Channel 与 closed Channel 在 select 中的行为**

这是本讲最容易在面试中出现的综合考点。

### **nil Channel：可以用于禁用 case**

```
var ch chan int

select {
case v := <-ch:
    fmt.Println(v)

default:
    fmt.Println("default")
}
```

输出：

```
default
```

因为 nil Channel 永远不能完成通信，所以相应 case 永远无法被选中。

如果去掉 default，那么整个 select 就会阻塞。

### **已关闭 Channel：接收分支始终可执行**

```
ch := make(chan int)

close(ch)

select {
case v, ok := <-ch:
    fmt.Println(v, ok)

default:
    fmt.Println("default")
}
```

输出：

```
0 false
```

关闭且耗尽的 Channel 不会阻塞接收，因此 default 不会执行。

这可能引发一个很隐蔽的循环错误：

```
for {
    select {
    case v := <-ch:
        fmt.Println(v)
    }
}
```

如果 `ch` 已关闭，这个循环可能不断打印零值。

正确做法是检查 `ok`：

```
for {
    select {
    case v, ok := <-ch:
        if !ok {
            return
        }

        fmt.Println(v)
    }
}
```

### **同时监听多个 Channel 时如何处理关闭？**

假设我们要读取两个搜索服务返回的结果，任何一个 Channel 关闭后，都希望继续处理另一个。

可以将已经关闭的 Channel 赋值为 nil：

```
for ch1 != nil || ch2 != nil {
    select {
    case v, ok := <-ch1:
        if !ok {
            ch1 = nil
        } else {
            fmt.Println(v)
        }

    case v, ok := <-ch2:
        if !ok {
            ch2 = nil
        } else {
            fmt.Println(v)
        }
    }
}
```

### **动态禁用 select 分支**

**Channel 1**

开放

等待正常通信。

关闭 Channel

**Channel 2**

开放

等待正常通信。

关闭 Channel

select 继续监听尚未禁用的 Channel。重置

这个技巧非常值得记忆：

**关闭 Channel 可以让接收分支就绪，而将 Channel 变量设置为 nil 可以让对应的通信分支失效。**

两种操作的效果几乎相反。

### **向关闭的 Channel 发送，default 能防止 panic 吗？**

不能。

```
ch := make(chan int)
close(ch)

select {
case ch <- 100:
    fmt.Println("sent")

default:
    fmt.Println("default")
}
```

结果是：

```
panic: send on closed channel
```

`default` 只能处理当前没有通信分支能够立即执行的情况，而不是捕获非法通信产生的异常。

## **4.11 select 底层实现原理**

这一部分可以完整复用上一讲学习的 `hchan`、`sudog`、`sendq`、`recvq`、`gopark` 和 `goready`。

你现在不需要从零学习新机制，只需要理解：**当一个 Goroutine 同时等待多个 Channel 时，Runtime 怎样登记等待关系，以及怎样保证最终只完成一个 case。**

### **4.11.1 scase 结构体**

编译器通常会对复杂的 select 语句进行转换，将通信分支组织成 Runtime 能够处理的结构。

现代源码中的核心结构可以简化为：

```
type scase struct {
    c    *hchan
    elem unsafe.Pointer
}
```

| 字段   | 含义                    |
| ---- | --------------------- |
| c    | 当前 case 对应的 Channel   |
| elem | 发送数据的来源位置，或者接收数据的目标位置 |

教材中的 `scase` 还包含 `kind`、`pc` 等字段，这是较早实现中的结构布局。现代实现通过发送、接收分支数量及排列方式等信息区分通信类型，不应直接套用旧版结构体。

而且并非所有 select 都一定调用完整的 `selectgo()`，编译器可以对空 select、单 case 或简单非阻塞操作进行优化。

现阶段重点学习一般的多 case 执行路径。

### **4.11.2 两种顺序：pollorder 与 lockorder**

在处理多个 Channel 之前，Runtime 首先准备两种顺序。

| 顺序          | 用途                   |
| ----------- | -------------------- |
| `pollorder` | 随机化检查通信分支的顺序         |
| `lockorder` | 按确定的 Channel 顺序获取内部锁 |

为什么需要两个顺序？

随机化 `pollorder` 是为了减少固定分支优先执行造成的长期偏向。

而固定 `lockorder` 是为了避免 Runtime 在获取多把 Channel 锁时发生循环等待。

假设：

```
G1：先锁 Channel A，再锁 Channel B
G2：先锁 Channel B，再锁 Channel A
```

就可能形成：

所以 Runtime 需要采用一致的加锁顺序。

这正好对应操作系统中防止死锁的经典方法：通过规定资源获取顺序，破坏循环等待条件。

现代 Go 的 `selectgo()` 会按照 Channel 的排序键组织 `lockorder`，并将 nil Channel 对应的 case 排除在正常检查与加锁顺序之外。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

Go



### **4.11.3 selectgo 的三阶段执行过程**

教材主要采用“两轮扫描加唤醒清理”的描述。实际上可以将源码理解为三个阶段。

#### **第一阶段：检查有没有立即就绪的 case**

按随机化后的 `pollorder` 检查各个通信分支。

如果某个 case 可以立即完成，就执行对应的发送或接收操作。

如果没有就绪 case，但存在 default，则直接返回 default。

否则进入阻塞阶段。

#### **第二阶段：登记所有等待关系并挂起**

假设：

```
select {
case <-ch1:
    processA()

case <-ch2:
    processB()

case ch3 <- 100:
    processC()
}
```

三个 case 都不能立即执行。

那么 Runtime 需要为同一个 Goroutine 创建多个 `sudog` 等待记录。

### **一个 Goroutine 同时等待三个 Channel**

所有等待关系登记完成后，调用 `gopark` 挂起当前 Goroutine，并通过相应机制释放已经获得的 Channel 锁。

这里不是创建了三个 Goroutine，而是一个 Goroutine 对应了三个等待记录。

#### **第三阶段：唤醒并清理未选中的等待记录**

假设 `ch2` 首先获得一个发送者。

那么本次 select 就可以通过 `ch2` 完成通信。

但 `ch1.recvq` 和 `ch3.sendq` 中还存在 G1 对应的等待记录。

这些记录必须清除，否则之后其他 Channel 就可能错误地再次尝试唤醒或操作 G1。

### **select 阻塞与唤醒过程模拟**
{{< go-channel-detail mode="select-wakeup" >}}

Runtime 按检查顺序判断所有 Channel 是否可用。

现代 Runtime 还使用 `selectDone` 等原子状态协调多个竞争唤醒操作，避免多个 Channel 同时赢得同一次 select。

完整的原子操作原理留到下一章 Sync 再学习。

这三个阶段分别对应官方 `selectgo()` 源码中的检查就绪分支、登记等待者、清理未获胜等待记录等流程。

[image](https://www.google.com/s2/favicons?domain=https://go.dev\&sz=32)

Go+2



### **4.11.4 一个额外的语法陷阱：case 表达式的求值**

进入 select 时，各 case 中的 Channel 表达式，以及发送操作右侧的数据表达式，会先被求值。

例如：

```
func generate() int {
    fmt.Println("generate")
    return 100
}

func main() {
    ch := make(chan int)

    select {
    case ch <- generate():
        fmt.Println("sent")

    default:
        fmt.Println("default")
    }
}
```

虽然发送分支最终无法执行，但是 `generate()` 仍然会被调用。

输出：

```
generate
default
```

这意味着不要以为把昂贵的函数调用写进 select 的发送表达式中，就只有选中该 case 才会执行函数。

# **四、实际后端业务：利用 select 解决 Goroutine 泄漏**

现在我们将本章知识完整串起来。

## **1. 使用带缓冲的结果 Channel**

回忆前面存在泄漏风险的搜索函数：

```
func searchAsync() <-chan string {
    result := make(chan string)

    go func() {
        data := searchProduct()
        result <- data
    }()

    return result
}
```

如果确定后台任务只发送一次结果，可以使用容量为 1 的 Channel：

```
func searchAsync() <-chan string {
    result := make(chan string, 1)

    go func() {
        data := searchProduct()
        result <- data
    }()

    return result
}
```

即使调用方已经退出，生产者仍然可以成功写入这唯一的一条数据，然后结束自身执行。

但是，这只能解决**已知发送数量的结果投递阻塞**。

如果 `searchProduct()` 本身永久阻塞，或者生产者不断发送多条数据，那么这个方案仍然不能解决全部问题。

## **2. 使用 done Channel 实现取消信号**

创建一个专门的 Channel：

```
done := make(chan struct{})
```

你在第一章已经学过 `struct{}` 的用途。这里不需要传递业务数据，只需要通知其他 Goroutine 停止工作。

工作 Goroutine：

```
func worker(
    jobs <-chan Job,
    done <-chan struct{},
) {
    for {
        select {
        case <-done:
            return

        case job, ok := <-jobs:
            if !ok {
                return
            }

            process(job)
        }
    }
}
```

当协调者希望终止任务时：

```
close(done)
```

关闭后的 done Channel 可以被所有等待接收的 Goroutine 观察到。

### **close(done) 实现广播取消**

多个 Worker 可以通过同一个已关闭的 done Channel 感知取消。

为什么不直接：

```
done <- struct{}{}
```

因为一次普通发送只会完成一次对应的接收；关闭 Channel 则能让所有等待者以及之后执行接收的 Goroutine 都观察到关闭状态。

所以 `close(done)` 很适合广播取消信号。

但这个 Worker 示例还有两个边界：

如果 Worker 正在执行 `process(job)`，关闭 done 不会强制中断正在运行的函数。必须等函数返回，或者让 `process` 本身也支持取消。

如果 jobs 和 done 同时就绪，select 也不保证优先选择取消分支。

这些正是下一阶段 Context 专项需要继续解决的问题。

## **3. StablePay 业务场景：并发商品报价查询**

假设 Agent 需要查询多个商家的商品报价，但调用方可能由于超时或其他原因提前结束请求。

```
type Quote struct {
    MerchantID string
    Price      int64
}
```

单个搜索任务：

```
func searchMerchant(
    merchantID string,
    results chan<- Quote,
    done <-chan struct{},
) {
    quote := queryMerchant(merchantID)

    select {
    case results <- quote:
        // 成功投递

    case <-done:
        // 调用方已经取消
        return
    }
}
```

协调者：

```
func SearchAll(ids []string) []Quote {
    results := make(chan Quote)
    done := make(chan struct{})

    defer close(done)

    var wg sync.WaitGroup

    for _, id := range ids {
        wg.Add(1)

        go func(merchantID string) {
            defer wg.Done()

            searchMerchant(
                merchantID,
                results,
                done,
            )
        }(id)
    }

    go func() {
        wg.Wait()
        close(results)
    }()

    timeout := time.After(2 * time.Second)
    quotes := make([]Quote, 0, len(ids))

    for {
        select {
        case q, ok := <-results:
            if !ok {
                return quotes
            }

            quotes = append(quotes, q)

        case <-timeout:
            return quotes
        }
    }
}
```

这段代码已经涉及很多此前的学习内容。

| 代码设计                         | 对应八股知识            |
| ---------------------------- | ----------------- |
| `go func()`                  | Goroutine 并发任务    |
| `results chan<- Quote`       | 单向 Channel        |
| `done <-chan struct{}`       | 空结构体与信号通信         |
| `select`                     | 多路复用              |
| `time.After()`               | 超时等待              |
| `wg.Wait()`                  | 多任务完成协调           |
| `close(results)`             | 多发送者的关闭管理         |
| `defer close(done)`          | 退出时广播取消           |
| `make([]Quote, 0, len(ids))` | Slice 容量预分配       |
| `append(quotes, q)`          | 单一 Goroutine 管理结果 |

这是专门为教学设计的 StablePay 场景，并非对你仓库现有代码的描述。

而且它还不是完整的生产级实现：`queryMerchant()` 必须有自己的超时或取消机制，否则 done 信号只能防止结果投递阶段的泄漏，不能取消已经阻塞的网络请求。真正的业务还需要限制并发数量、处理错误以及区分完整结果和超时后的部分结果。

Context 专章会进一步完善这种设计。

# **五、Channel 全章节面试速记**

至此，第四章全部 11 个教材知识点已经讲解完毕。

| 面试考点           | 核心记忆                      |
| -------------- | ------------------------- |
| CSP            | 通过通信协调并发，减少共享状态竞争         |
| hchan          | 环形缓冲区、索引、等待队列、内部锁         |
| sudog          | Goroutine 与等待操作的关联记录      |
| gopark         | 挂起 Goroutine              |
| goready        | 使 Goroutine 重新进入 Runnable |
| 无缓冲 Channel    | 发送与接收配对                   |
| 有缓冲 Channel    | 固定容量，FIFO                 |
| 发送流程           | 直接交接、缓冲写入、挂起              |
| 接收流程           | 直接交接、缓冲交换、普通接收、挂起         |
| nil Channel    | 收发阻塞，关闭 panic             |
| closed Channel | 发送 panic，接收先排空再返回零值       |
| comma-ok       | 区分真实数据与关闭后的零值             |
| range Channel  | 关闭且排空后退出                  |
| Goroutine 泄漏   | 等待条件永远无法满足                |
| select         | 多路复用，随机选择就绪分支             |
| default        | 没有就绪分支时立即执行               |
| pollorder      | 随机检查顺序                    |
| lockorder      | 确定的加锁顺序                   |
| selectgo       | 检查、登记挂起、唤醒清理              |
| close(done)    | 广播取消信号                    |

### **本讲最重要的六条反直觉结论**

关闭 Channel 就会清空数据？

不会，已发送的数据仍然可以被接收。

nil Channel 等价于无缓冲 Channel？

不等价，nil Channel 永远无法完成通信。

select default 可以防止任何阻塞和异常？

可以避免等待就绪分支，但不能防止 closed Channel 发送 panic。

超时返回后后台任务会自动停止？

不会，需要显式的取消机制。

select 随机选择就能保证绝对公平？

不能，不保证有限时间内每个分支都被选中。

关闭 done 可以强制杀死所有 Worker？

不能，只能通知 Worker 在适当位置自行退出。

# **六、Channel 最终费曼考核**

本次满分 100 分，共七题。

你已经能够比较准确地背诵和解释 Runtime 底层机制，因此这次我会进一步增加异常判断、控制流和真实业务问题的占比。

| 题目 | 分值  | 主要考核内容           |
| -- | --- | ---------------- |
| Q1 | 15  | 关闭与缓冲区读取         |
| Q2 | 15  | nil Channel、关闭异常 |
| Q3 | 15  | closechan 底层机制   |
| Q4 | 15  | Goroutine 泄漏     |
| Q5 | 15  | select 代码推演      |
| Q6 | 15  | selectgo 底层原理    |
| Q7 | 10  | 后端超时与取消          |
| 合计 | 100 |                  |

第四章 · Channel 最终考核

7 / 7

1234567

### **Q7 · 后端任务取消与生命周期**

10 分

func worker(\
&#x20;   jobs <-chan Job,\
&#x20;   done <-chan struct{},\
) {\
&#x20;   for {\
&#x20;       select {\
&#x20;       case <-done:\
&#x20;           return\
&#x20;       case job, ok := <-jobs:\
&#x20;           if !ok {\
&#x20;               return\
&#x20;           }\
&#x20;           process(job)\
&#x20;       }\
&#x20;   }\
}

① 多个 Worker 同时运行时，为什么 close(done) 比发送一次 struct{}{} 更适合广播取消？\
② 如果 Worker 正在执行 process(job)，关闭 done 能否立刻强制中断该函数？\
③ 如果 done 已关闭，同时 jobs 也有数据，能否保证优先进入取消分支？\
④ Channel 的任务发送完成是否代表任务已经成功处理或持久化？为什么支付结算等关键业务不能单靠内存 Channel 保证可靠性？

上一题0 / 7 已作答提交最终考核&#x20;

