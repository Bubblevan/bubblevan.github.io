---
title: "Python 第四章：asyncio 异步编程（4.1～4.2）"
description: "asyncio 事件循环、协程/Task/Future、并发调度（gather/wait/as_completed）、协作式取消与 TaskGroup/ExceptionGroup（更新至 4.2）。"
py_widgets: true
---

# Python 第四章：asyncio 异步编程（更新至第 4.2 讲）

> 注：本章目前整理至第 4.2 讲及费曼考核题，后续 4.3 讲（异步锁、Semaphore、异步 Queue 与 FastAPI 工程实践）待补充。

## 三、第 4.1 讲：asyncio 异步编程基础

这一章和 GIL 一样，是你准备 **FastAPI、Agent 工具调度、LLM API 并发调用、Memory 检索服务**的重点章节。

之前学习 Go 的时候，你已经接触过 Goroutine、GMP、Channel 和 Context。因此我们不需要重新从零建立并发的概念，而是重点理解 Python 异步机制与 Go 的差异。

### 第四章课程规划

| 课程 | 主要内容 |
| --- | --- |
| 4.1（本讲） | 协程、async/await、事件循环、Task、Future |
| 4.2 | gather、wait、as_completed、TaskGroup、超时与取消 |
| 4.3 | 异步锁、Semaphore、异步 Queue、异步上下文管理、FastAPI 工程实践 |

## 01 · 为什么需要 asyncio？

假设 EviEpoch 需要同时执行三个相互独立的远程请求。

| 任务 | 耗时 |
| --- | --- |
| Dense Search | 300 ms |
| BM25 Search | 200 ms |
| Memory Metadata Search | 400 ms |

如果串行执行，总等待时间大约为 900 ms。

如果能够并发执行，总时间理论上可以缩短至约 400 ms。

但是并发不只有多线程一种实现方式。

#### 三种 I/O 调度方式

{{< py-widget type="concurrency" >}}

{{< chatgpt-svg src="svg/python/py-16.svg" >}}
理论总耗时
## 400**** ms
业务执行线程
## 1**** 个
假设请求相互独立、支持对应并发方式，且忽略调度与计算开销。彩色条主要代表 I/O 等待时间，而非持续占用 CPU。
多线程和 asyncio 都能够实现 I/O 等待的重叠。

区别在于：

- 多线程依靠操作系统调度多个线程。
- asyncio 通常使用一个线程中的事件循环，协作式地管理大量异步任务。

所以 asyncio 的重要价值，不一定是让某个请求更快，而是**让一个线程能够处理更多同时等待 I/O 的请求**。

## 02 · 协程到底是什么？

### 2.1 复用第一章的生成器知识

你以前已经学习过生成器：
```python
def gen():
    print("A")
    yield 1

    print("B")
    yield 2
```

调用：
```python
g = gen()
```

不会立即执行函数体。

第一次 `next(g)` 执行到 `yield 1` 后暂停，第二次 `next(g)` 从之前的暂停位置继续运行。

协程也具有类似的特征：

- 可以暂停执行。
- 可以保存自己的局部变量与执行位置。
- 可以在未来恢复执行。
- 不需要每次都从函数开头重新运行。

但是现代 Python 中，使用 `async def` 定义的原生协程拥有专门的异步协议，不等同于普通生成器。

| 对比项 | 普通生成器 | 原生协程 |
| --- | --- | --- |
| 定义方式 | def + yield | async def |
| 主要目的 | 惰性地产出数据 | 组织异步操作 |
| 典型暂停机制 | yield | await 导致的实际挂起 |
| 驱动方式 | next()、send() | await、Task、事件循环 |
| 是否可恢复执行 | 是 | 是 |

补充：如果在 `async def` 中使用 `yield`，定义的是异步生成器，这属于后续知识，暂时不用深入。

### 2.2 协程函数与协程对象

看下面的代码：
```python
async def search(query):
    print("Searching:", query)
    return ["result1", "result2"]

coro = search("Python")

print("Created")
```

这段代码执行时，函数体不会运行，只会立即打印：

```text
Created
```

因为：
```python
search
```

是一个协程函数。

而：
```python
search("Python")
```

是调用协程函数后创建的协程对象，不是业务查询结果。

**协程函数**

`async def search(query): ...`
调用 search("Python")
**协程对象**

函数体尚未开始执行
await、Task 调度或 asyncio.run
**实际执行函数体**
可能挂起、恢复，最终返回结果或抛出异常
这里特别适合复习你第 1.1 讲学过的函数对象。

普通函数调用立即执行函数体，而原生协程函数调用首先创建一个可等待的协程对象。

如果协程对象创建后始终没有被等待或调度，函数体不会执行，并且通常会在对象回收时产生：

```text
RuntimeWarning: coroutine ... was never awaited
```

### 2.3 使用 asyncio.run 启动协程

正确运行上面的协程：
```python
import asyncio

async def search(query):
    print("Searching:", query)
    return ["result1", "result2"]

coro = search("Python")

print("Created")

result = asyncio.run(coro)

print(result)
```

输出：

```text
Created
Searching: Python
['result1', 'result2']
```

`asyncio.run()` 主要负责：

- 创建并管理事件循环。
- 运行作为入口的协程。
- 等待入口协程执行结束。
- 进行剩余任务及相关资源的收尾。
- 关闭事件循环并返回结果。

在 Python 脚本中，推荐使用这种方式：
```python
async def main():
    result = await search("Python")
    print(result)

if __name__ == "__main__":
    asyncio.run(main())
```

但已经有事件循环正在当前线程中运行时，不能再次调用 `asyncio.run()`，否则会抛出 `RuntimeError`。Python 3.14.10 documentation

因此，你以后在 FastAPI 的异步路由中通常直接使用 `await`，而不是再次创建事件循环。

### 2.4 协程对象是一次性执行对象
```python
async def work():
    return 100

async def main():
    coro = work()

    print(await coro)
    print(await coro)

asyncio.run(main())
```

第一次输出：

```text
100
```

第二次等待同一个已经执行结束的协程对象时抛出：

```text
RuntimeError: cannot reuse already awaited coroutine
```

如果要重新执行函数，需要创建新的协程对象：
```python
print(await work())
print(await work())
```

这与第一章学习的生成器不可自动复位有一定相似性。

不过后面会看到，**已完成的 Task 可以被多次等待并取得已经保存的结果**。

## 03 · await 的真正含义

这是本讲最容易产生理解偏差的地方。

### 3.1 await 不等于创建并发任务
```python
import asyncio

async def search(source):
    print("Start:", source)

    await asyncio.sleep(1)

    print("Finish:", source)

    return source

async def main():
    a = await search("Dense")
    b = await search("BM25")

    print(a, b)

asyncio.run(main())
```

输出：

```text
Start: Dense
Finish: Dense
Start: BM25
Finish: BM25
Dense BM25
```

总耗时约两秒。

明明写了 `async def` 和 `await`，为什么没有并发？

因为：
```python
a = await search("Dense")
```

要求 `main()` 等待 Dense 检索完成，才能继续执行下一行。

即使等待过程中事件循环有能力执行其他任务，这里也还没有安排 BM25 检索任务。

**异步函数之间存在顺序依赖时，仍然可以是串行执行。**

你可以直接关联上一章的错误写法：
```python
pool.submit(task1).result()
pool.submit(task2).result()
```

两者的问题相似：没有提前安排第二个可以独立执行的任务。

### 3.2 每次 await 都会发生协程切换吗？

**不一定。**

考虑：
```python
async def fast():
    return 100

async def main():
    print("A")

    value = await fast()

    print(value)
    print("B")
```

当执行：
```python
await fast()
```

时，`fast()` 直接返回 `100`，没有实际发生需要挂起等待的操作。

因此事件循环不一定获得重新调度其他任务的机会。

再看：
```python
async def slow():
    await asyncio.sleep(1)
    return 100
```

这里 `await asyncio.sleep(1)` 会挂起当前 Task，允许事件循环执行其他已就绪的任务。

区别不是有没有写 `await`，而是：

被等待的对象是否需要实际挂起当前任务。

**等待立即完成的操作**

{{< chatgpt-svg src="svg/python/py-17.svg" >}}
没有实际挂起
**等待未完成的 I/O**

{{< chatgpt-svg src="svg/python/py-18.svg" >}}
发生实际挂起
等待一个已经完成的 Future，也可以直接取得结果，而不挂起当前 Task。

这是非常值得记忆的面试知识。

你上一章学习过：

- 多条字节码不一定产生线程切换。
- 存在 `await` 也不一定产生协程切换。

两个知识点的共同思想就是：**代码的表面结构，不等于运行时一定发生调度切换。**

### 3.3 await 可以等待什么？

能参与 `await` 表达式的对象称为 Awaitable（可等待对象）。

最常见的三类是：

```text
Awaitable
├── Coroutine
├── Task
└── Future
```

不是任意 Python 对象都能被 `await`。

例如：
```python
def work():
    return 100

async def main():
    result = await work()
```

这里 `work()` 会先作为普通函数执行，返回整数 `100`，而整数不是可等待对象，因此抛出 `TypeError`。

你不能仅仅给普通函数调用加一个 `await`，就把它变成异步 I/O。

## 04 · Event Loop 事件循环

### 4.1 事件循环是什么？

事件循环是 asyncio 中负责组织异步任务和 I/O 事件的执行机制。

可以将其理解为一个不断运行的调度循环，主要管理三类工作：

- 已经可以执行的任务或回调。
- 尚未到期的定时事件。
- 尚未完成的 I/O 操作。

{{< chatgpt-svg src="svg/python/py-19.svg" >}}
这里是调度机制的概念模型；实际 asyncio 就绪队列存储的是回调等执行单元，并非简单的 Task 对象列表。
### 4.2 复用操作系统 I/O 多路复用知识

假设一个线程需要同时处理 1000 个网络连接。

传统阻塞式操作：
```python
data = socket.recv(4096)
```

如果当前没有数据，线程可能一直阻塞在系统调用中。

单个线程如果只能依次等待 1000 个连接，效率就会很低。

而事件循环可以利用操作系统的 I/O 就绪通知或完成通知机制：

| 平台 | 常见机制 |
| --- | --- |
| Linux | epoll |
| macOS | kqueue |
| Windows | IOCP |

在 Linux 上，标准 asyncio 通常使用 SelectorEventLoop，并通过底层 selector 利用 epoll 等机制等待 I/O 就绪；Windows 默认使用基于 IOCP 的 ProactorEventLoop。

对 Linux 网络读取，可以这样理解：

- Task A 发起非阻塞网络读取。
- 当前 Socket 没有可读取的数据。
- 对应的异步操作进入等待状态。
- Task A 挂起。
- 事件循环执行其他 Task。
- 操作系统报告 Socket 可读。
- 事件循环驱动网络读取并更新对应等待对象的状态。
- Task A 获得重新执行的机会。
- 恢复到原先的 `await` 位置，继续业务处理。

注意：Socket 可读与完整 HTTP 响应已经接收完毕不是完全相同的概念。异步网络库还需要处理多次读取、协议解析等过程。

### 4.3 事件循环需要不断空转吗？

不需要。

如果没有已就绪的任务，事件循环通常可以通过底层 I/O 等待机制阻塞等待事件，或者等待最近的定时器到期。

其简化逻辑类似：
```python
while event_loop_running:

    process_ready_callbacks()

    handle_expired_timers()

    wait_for_io_events()
```

这不是 asyncio 源码，只是逻辑示意。

因此 asyncio 并不要求 CPU 持续轮询每一个网络连接。

## 05 · asyncio 的协作式调度与 Go 的区别

### 5.1 操作系统调度与事件循环调度

你之前已经学习过：操作系统线程可以被抢占式调度。

但是同一个 asyncio 事件循环中的多个 Task，主要采用协作式调度。

#### 抢占式调度与协作式调度

{{< chatgpt-svg src="svg/python/py-20.svg" >}}

同一个事件循环不会因为某个 Task 已经运行了五毫秒，就自动中断它切换到另一个 Task。

它通常需要等待当前 Task:

- 运行至实际挂起点。
- 正常返回。
- 因异常结束。

这并不影响操作系统仍然可以抢占整个事件循环所属的操作系统线程。

这两层调度必须区分。

### 5.2 asyncio 与 Go Goroutine 的差异

| 对比项 | asyncio Task | Go Goroutine |
| --- | --- | --- |
| 调度器 | asyncio Event Loop | Go Runtime GMP |
| 底层执行资源 | 通常同一事件循环线程 | 可以映射到多个操作系统线程 |
| 创建方式 | asyncio.create_task() | go func() |
| 调度方式 | 协作式 | 支持运行时抢占 |
| 纯语言计算多核并行 | 单事件循环通常不支持 | 支持 |
| I/O 等待期间切换 | 支持异步 I/O | 支持 |
| 计算代码长期不挂起 | 可能阻塞整个事件循环 | Runtime 可以进行抢占调度 |

因此：

**Python 的 Task 不能简单理解成 Go 的 Goroutine。**

虽然两者都比直接创建大量操作系统线程更轻量，但调度模型、资源组织方式及多核并行能力不同。

即使在自由线程 CPython 中，一个普通 asyncio 事件循环也不会仅仅因为关闭 GIL，就自动变成多核 Task 调度器。

## 06 · 阻塞整个事件循环的经典错误

这是 FastAPI 异步接口开发中非常常见的问题。

### 6.1 time.sleep 与 asyncio.sleep
```python
import asyncio
import time

async def task_a():
    print("A start")

    time.sleep(2)

    print("A end")

async def task_b():
    print("B start")

    await asyncio.sleep(1)

    print("B end")
```

假设两个任务都已安排给同一个事件循环，而且 A 先开始执行。

当 A 执行：
```python
time.sleep(2)
```

时，当前操作系统线程被阻塞。

B 虽然是一个已经就绪的异步任务，也没有机会执行。

修改为：
```python
async def task_a():
    print("A start")

    await asyncio.sleep(2)

    print("A end")
```

情况就完全不同。

{{< py-widget type="sleep" >}}

{{< chatgpt-svg src="svg/python/py-21.svg" caption="总耗时约 2 秒：A 挂起期间，事件循环可以安排 B 执行。" >}}

A 挂起期间，事件循环可以安排 B 执行。

关键区别：

|  | time.sleep(2) | await asyncio.sleep(2) |
| --- | --- | --- |
| 阻塞当前线程 | 是 | 不会持续阻塞 |
| 当前协程需要等待 | 是 | 是 |
| 同一事件循环其他 Task 可以运行 | 否 | 是 |
| 是否创建新线程 | 否 | 否 |

这里还可以复用你第三章学过的 GIL。

`time.sleep()` 会释放 GIL，因此其他操作系统线程可能继续执行。

但这并不能让已经被阻塞的事件循环线程继续调度自己的其他 Task。

**释放 GIL 和协程让出事件循环是两件不同的事情。**

### 6.2 async def 不会神奇地改变同步代码

下面的代码看起来是异步函数：
```python
async def search_memory(query):
    result = requests.get(
        "https://example.com/search",
        params={"q": query}
    )

    return result.json()
```

然而 `requests.get()` 本身仍然是同步阻塞操作。

执行这个函数时，网络请求仍然可能阻塞事件循环。

有两种处理方向。

第一种，使用真正支持异步 I/O 的客户端，例如 HTTPX 的异步客户端：
```python
import httpx

async def search_memory(query):
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "https://example.com/search",
            params={"q": query}
        )

        return response.json()
```

第二种，如果第三方 SDK 只提供同步接口，可以把阻塞操作交给线程。
```python
async def search_memory(query):
    result = await asyncio.to_thread(
        sync_search,
        query
    )

    return result
```

`asyncio.to_thread()` 利用工作线程运行同步函数，使事件循环能够在等待线程结果时继续处理其他任务。

它不是把同步函数的内部实现变成真正的非阻塞 I/O，也不代表纯 Python CPU 密集型任务能够绕过传统 GIL。

### 6.3 CPU 密集型任务呢？
```python
async def heavy_compute():
    total = 0

    for i in range(100_000_000):
        total += i * i

    return total
```

虽然定义为 `async def`，函数体仍然没有任何实际挂起点。

一旦开始执行，可能长期占用事件循环线程。

对于某些必须在事件循环中分段进行的工作，可以使用：
```python
await asyncio.sleep(0)
```

主动让当前 Task 挂起，使其他就绪任务获得执行机会。`asyncio.sleep(0)` 本身就提供了这种主动让出调度机会的功能。

但是这样做只是改善调度公平性，并不能让计算获得多核并行加速。

重型纯 Python 计算仍然可以考虑上一章学习的进程池。

## 07 · Task：如何真正并发运行协程？

### 7.1 asyncio.create_task

现在解决前面串行执行两个异步检索任务的问题。
```python
import asyncio

async def search(source):
    print("Start:", source)

    await asyncio.sleep(1)

    print("Finish:", source)

    return source

async def main():
    t1 = asyncio.create_task(search("Dense"))
    t2 = asyncio.create_task(search("BM25"))

    dense = await t1
    bm25 = await t2

    print(dense, bm25)

asyncio.run(main())
```

典型输出：

```text
Start: Dense
Start: BM25
Finish: Dense
Finish: BM25
Dense BM25
```

总耗时约一秒。

因为 `create_task()` 会将协程包装成 Task 并安排其执行。此时两个任务已经被独立调度，而不是必须等待第一个任务彻底完成才创建第二个。

### 7.2 三种写法的区别

**写法一：只创建协程对象**
```python
coro = search("Dense")
```
尚未执行
没有独立安排任务运行。

**写法二：直接等待协程**
```python
result = await search("Dense")
```
当前 Task 内执行
调用链等待该协程取得结果后继续，不额外创建独立 Task。

**写法三：创建独立 Task**
```python
task = asyncio.create_task(search("Dense"))
result = await task
```
安排独立任务
事件循环可以独立调度它，并通过 Task 获取最终结果。

默认的非 eager 调度模式下，`create_task()` 会安排协程随后执行，而不保证在创建的那一行立即开始运行。

版本补充：Python 3.12 引入了 eager task 机制；Python 3.14 的 `create_task()` 支持 `eager_start` 参数，特定配置下任务可以在创建时立即推进。下面所有代码输出题均假设标准的非 eager 调度模式。

不需要背诵 eager task 的实现细节，但需要避免说出“Task 永远不可能在创建时开始执行”这种没有版本和配置限定的话。

### 7.3 重要代码面试题
```python
import asyncio

async def child():
    print("Child")

async def main():
    print("A")

    task = asyncio.create_task(child())

    print("B")

    await task

    print("C")

asyncio.run(main())
```

默认调度下的输出：

```text
A
B
Child
C
```

执行过程：

| 顺序 | main Task | child Task |
| --- | --- | --- |
| 1 | 打印 A | 尚未创建 |
| 2 | create_task(child()) | 被安排执行 |
| 3 | 打印 B | 尚未获得执行机会 |
| 4 | await task，挂起 | 开始执行 |
| 5 | 等待恢复 | 打印 Child 并结束 |
| 6 | 恢复并打印 C | 已完成 |

这是你需要真正能够手动推演的调度过程。

## 08 · Future 与 Task 的底层关系

这一部分和你上一章学习的 `concurrent.futures.Future` 有关，但不能直接等同。

### 8.1 asyncio.Future 是什么？

它代表一个尚未完成或已经完成的异步结果。

假设你向某个远程 Memory 数据库发出请求，那么可以把 Future 理解成一个等待被填入结果的对象。

{{< chatgpt-svg src="svg/python/py-22.svg" >}}

我们可以用定时器模拟结果到达。
```python
import asyncio

async def main():
    loop = asyncio.get_running_loop()

    future = loop.create_future()

    print(future.done())

    loop.call_later(
        1,
        future.set_result,
        100
    )

    result = await future

    print(result)
    print(future.done())

asyncio.run(main())
```

输出：

```text
False
100
True
```

这里发生了什么？

- `loop.create_future()` 创建一个尚未完成的 Future。
- `loop.call_later()` 安排定时回调，在大约一秒后调用 `future.set_result(100)`。
- `await future` 发现结果尚未准备好，于是挂起当前 Task。
- 定时回调完成 Future。
- 事件循环重新安排等待它的 Task 继续执行。
- `await future` 得到 `100`。

实际网络库可以使用类似机制，将底层回调式 I/O 与上层 `async/await` 连接起来。

普通业务开发通常不需要手动创建大量 Future。

### 8.2 Task 和 Future 的区别

Task 可以理解为一种专门用来驱动协程执行的 Future。

```text
Coroutine
    ↓ 包装与调度
Task
    ↓ 等待其他异步操作
Future
    ↓ 完成并唤醒
Task 恢复执行
    ↓
返回结果或抛出异常
```

| 特性 | Coroutine | Task | asyncio.Future |
| --- | --- | --- | --- |
| 表示什么 | 可执行的协程实例 | 被调度的协程执行任务 | 未来的结果 |
| 是否主动驱动协程 | 不会自行启动 | 会 | 不会 |
| 能否 await | 可以 | 可以 | 可以 |
| 是否可查询 done() | 无该标准方法 | 可以 | 可以 |
| 完成结果来自哪里 | 协程执行 | 所包装协程的执行结果 | 其他代码设置结果 |
| 完成后能否再次 await 取得结果 | 不可以 | 可以 | 可以 |

Task 与 Future 之间有继承关系，但 Task 不允许应用代码通过 `set_result()` 任意设置自身执行结果。它的结果应来自被包装协程的执行结束。

例如：
```python
async def work():
    return 100

async def main():
    task = asyncio.create_task(work())

    print(await task)
    print(await task)
```

两次都会输出：

```text
100
100
```

第二次没有重新执行 `work()`，而是读取 Task 已经保存的结果。

### 8.3 两种 Future 千万别混淆

| 特性 | concurrent.futures.Future | asyncio.Future |
| --- | --- | --- |
| 常见来源 | 线程池、进程池 | asyncio 异步操作 |
| 未完成时调用 result() | 阻塞等待 | 抛出 InvalidStateError |
| result(timeout=...) | 支持 | 不支持 |
| 直接 await | 不支持 | 支持 |
| 线程安全 | 可用于执行器与调用者之间协调 | 默认不是线程安全对象 |
| 正常等待方式 | future.result() | await future |

官方文档也明确区分了二者在等待方式、异常及超时参数上的不同。

所以在异步程序中：
```python
result = await future
```

才是等待未完成 `asyncio.Future` 的常规方式。

而不是使用上一章的：
```python
result = future.result(timeout=5)
```

### 8.4 异步异常如何向外传播？

复用你第二章学习的异常处理。
```python
import asyncio

async def search():
    await asyncio.sleep(1)

    raise ValueError("Search failed")

async def main():
    task = asyncio.create_task(search())

    try:
        result = await task
    except ValueError as e:
        print("Captured:", e)

asyncio.run(main())
```

输出：

```text
Captured: Search failed
```

Task 保存协程失败时的异常，并通过 `await task` 把异常传播给等待者。

此外，创建 Task 不意味着它一定能在程序退出前执行结束。应当保存 Task 引用，并在适当时机等待、管理其生命周期。

更加系统的失败处理、任务取消和结构化并发，我们放在下一讲展开。

## 09 · EviEpoch 与 FastAPI 的业务实例

假设你的 Memory Search API 要并发查询 Dense 和 BM25 检索服务。

两个客户端均支持真正的异步 I/O。
```python
import asyncio
from fastapi import FastAPI

app = FastAPI()

async def dense_search(query):
    await asyncio.sleep(0.3)
    return ["doc1", "doc2"]

async def bm25_search(query):
    await asyncio.sleep(0.2)
    return ["doc2", "doc3"]

@app.get("/search")
async def search(query: str):

    dense_task = asyncio.create_task(
        dense_search(query)
    )

    bm25_task = asyncio.create_task(
        bm25_search(query)
    )

    dense_results = await dense_task
    bm25_results = await bm25_task

    return {
        "dense": dense_results,
        "bm25": bm25_results
    }
```

{{< chatgpt-svg src="svg/python/py-23.svg" >}}

这个例子还有一个重要知识点：

虽然代码先 `await dense_task`，再 `await bm25_task`，但两个 Task 此前已经创建并安排执行。

因此等待 Dense 结果期间，BM25 可以独立执行并完成。

这和线程池中先提交两个任务，再依次调用 `result()` 完全类似。

不过这个例子只用于解释成功路径与基本的任务调度。生产环境还需要管理两个任务之间的异常传播、超时及取消，下一讲会详细学习。

### Agent 并发技术选型总表

| 业务场景 | 优先考虑 |
| --- | --- |
| 异步 LLM API | asyncio |
| 异步 PostgreSQL/Redis 客户端 | asyncio |
| 仅支持同步接口的工具 SDK | asyncio.to_thread() 或线程池 |
| 纯 Python 重型证据图搜索 | 进程池 |
| GPU Reranker | 推理服务、批处理 |
| 跨服务可靠任务执行 | 消息中间件 |

上面是针对 EviEpoch 业务设计的教学示例，并非对你当前仓库实现的审计；示例耗时是理论推导，而非实际压测结果。

## 四、第 4.1 讲面试 Cheat Paper

| 面试问题 | 核心答案 |
| --- | --- |
| 协程是什么？ | 能够挂起与恢复的执行对象 |
| async def 调用会执行函数体吗？ | 原生协程函数调用只创建协程对象 |
| await 一定产生协程切换吗？ | 不一定，取决于是否实际挂起 |
| 连续两个 await 一定并发吗？ | 不一定，可能存在顺序依赖 |
| Task 是什么？ | 被事件循环调度执行的协程任务 |
| Future 是什么？ | 表示未来异步结果的对象 |
| Event Loop 是什么？ | 组织就绪任务、定时器及 I/O 事件的调度机制 |
| asyncio 如何支持大量 I/O？ | 非阻塞操作及操作系统 I/O 事件通知 |
| asyncio 能否抢占长时间计算的 Task？ | 单事件循环通常不能 |
| time.sleep() 释放 GIL 为什么仍会阻塞 asyncio？ | 事件循环所属线程本身已经阻塞 |
| Task 和协程对象可以重复 await 吗？ | Task 可以，已经执行结束的原生协程对象不可以 |
| asyncio.Future 的 result() 会阻塞吗？ | 不会，未完成时抛出 InvalidStateError |

## 五、第 4.1 讲费曼考核
8 道题满分 100仅考已讲知识
本轮所有代码题默认使用标准非 eager Task 调度模式。重点考查你能否手动推演执行时序，而不是机械记忆 async/await 的定义。

### Q1 · 协程函数与协程对象（10 分）
```python
import asyncio

async def work():
    print("Working")
    return 100

coro = work()

print("Created")

result = asyncio.run(coro)

print(result)
```

- 完整输出是什么？
- `work` 与 `work()` 分别是什么对象？
- 为什么调用 `work()` 时不会立即打印 Working？
- 如果始终不等待或调度这个协程对象，会发生什么？
- 为什么已经执行结束的协程对象不能再次被 await？

### Q2 · await 与实际挂起（15 分）
```python
import asyncio

async def fast():
    print("Fast")

async def child():
    print("Child")

async def main():
    task = asyncio.create_task(child())

    print("A")

    await fast()

    print("B")

    await task

    print("C")

asyncio.run(main())
```

- 预测完整输出并解释执行顺序。
- 为什么 `await fast()` 不一定让 child Task 获得执行机会？
- await 在什么情况下会导致当前 Task 挂起？
- `await asyncio.sleep(0)` 有什么作用？

### Q3 · 事件循环与 I/O 多路复用（15 分）

- 什么是事件循环？它主要组织哪几类工作？
- 从一个协程发起异步网络请求开始，到数据到达并恢复执行，解释完整的运行时序。
- Linux 的 epoll 在其中起什么作用？
- Windows 默认 asyncio 事件循环依赖什么 I/O 机制？
- 当没有就绪任务时，事件循环是否需要持续消耗 CPU 轮询所有连接？

### Q4 · 协作式调度、GIL 与 Go（10 分）

- asyncio Task 的协作式调度与操作系统线程的抢占式调度有什么区别？
- 为什么不能把 asyncio Task 直接等同于 Go Goroutine？
- 一个协程执行长时间纯 Python 计算且不挂起，会发生什么？
- 如果 CPython 关闭了 GIL，单个 asyncio 事件循环是否就自动拥有多核 Task 并行能力？

### Q5 · 阻塞 I/O 与事件循环（15 分）
```python
import time
import asyncio

async def a():
    print("A start")
    time.sleep(2)
    print("A end")

async def b():
    print("B start")
    await asyncio.sleep(1)
    print("B end")

async def main():
    ta = asyncio.create_task(a())
    tb = asyncio.create_task(b())

    await ta
    await tb

asyncio.run(main())
```

- 预测输出顺序与理论总耗时。
- 如果把 `time.sleep(2)` 改为 `await asyncio.sleep(2)`，输出顺序和耗时有什么变化？
- 为什么 `time.sleep()` 虽然释放了 GIL，却仍然能够阻塞整个事件循环？
- 如果第三方 Memory SDK 只提供同步阻塞接口，怎样避免它直接阻塞事件循环？

### Q6 · Task 与并发组织（15 分）
```python
async def work(n):
    await asyncio.sleep(1)
    return n * 2
```

代码 A：
```python
async def main():
    a = await work(10)
    b = await work(20)
    print(a, b)
```

代码 B：
```python
async def main():
    ta = asyncio.create_task(work(10))
    tb = asyncio.create_task(work(20))

    a = await ta
    b = await tb

    print(a, b)
```

- 两段代码的输出分别是什么？总耗时分别约多少？
- 为什么代码 B 虽然也是依次 await，却能够并发执行？
- 直接 await 协程与使用 create_task 后 await Task 有什么本质区别？
- 如果 Task 已经成功完成，再次 `await` 它会重新执行原协程吗？

### Q7 · asyncio.Future 与异常传播（15 分）
```python
async def main():
    loop = asyncio.get_running_loop()
    fut = loop.create_future()

    loop.call_later(1, fut.set_result, 99)

    result = await fut

    print(result)
```

- Future 表示什么？
- 这段代码的输出及挂起、恢复时序是什么？
- Coroutine、Task、Future 三者之间是什么关系？
- 未完成的 `asyncio.Future.result()` 与 `concurrent.futures.Future.result()` 有什么区别？
- 如果一个 Task 内的协程抛出 `ValueError`，等待该 Task 的调用者如何捕获异常？

### Q8 · EviEpoch 异步架构场景（5 分）

假设一个 FastAPI 异步 Search 接口需要执行：

- 支持异步 I/O 的 Dense Search。
- 支持异步 I/O 的 BM25 Search。
- 仅支持同步阻塞接口的第三方工具 SDK。
- 耗时显著的纯 Python 证据图搜索。

请为这四类任务设计合理的执行方式。

另外，为什么不应在已经运行的 FastAPI 异步路由中再次调用 `asyncio.run()`？

### 第 4.1 讲 · 统一费曼答案输入框
按 Q1～Q8 顺序作答，可以直接语音输入。
这一讲最重要的不是 API 的数量，而是建立一个准确的执行模型：

**协程对象提供可暂停的执行过程，Task 驱动协程，Future 表示等待中的结果，Event Loop 负责调度。** 理解这四者的关系，下一讲的并发任务管理、超时和取消就会容易很多。

---

# 一、第 4.1 讲费曼考核批改

## 最终成绩：98 / 100

**评价：优秀，通过，不补考。**

这一讲你的整体理解已经达到了比较好的 Agent 开发实习面试水平。尤其是 await 的实际挂起条件、GIL 与事件循环的区别、Task 和 Future 的关系，你都能够从运行机制解释，而不仅仅是描述 API 的用法。

本轮有一个值得认真纠正的执行时序错误，它恰好也是理解下一讲并发任务管理的基础。

| 题目 | 得分 | 评价 |
| --- | --- | --- |
| Q1 协程函数与协程对象 | 10/10 | 完整正确 |
| Q2 await 与实际挂起 | 15/15 | 执行时序完全正确 |
| Q3 事件循环与 I/O 多路复用 | 15/15 | 操作系统机制理解正确 |
| Q4 协作式调度、GIL 与 Go | 10/10 | 正确 |
| Q5 阻塞 I/O 与事件循环 | 13/15 | main 与 Task B 恢复顺序错误 |
| Q6 Task 与并发组织 | 15/15 | 正确 |
| Q7 asyncio.Future 与异常传播 | 15/15 | 正确 |
| Q8 EviEpoch 异步架构 | 5/5 | 工程选型合理 |
| 总分 | 98/100 | 优秀 |

扣分分类：

- 概念错误：2 分。
- 知识遗漏：0 分。
- 表达问题：0 分。

明显的语音识别错误依然不计入扣分。

---

## Q1 · 协程函数与协程对象（10/10）

完全正确。

```text
Created
Working
100
```

你已经准确理解了三个不同阶段。

| 表达式 | 含义 |
| --- | --- |
| work | 协程函数对象 |
| work() | 新创建的协程对象 |
| await work() | 驱动协程执行并取得结果 |

你还正确解释了协程对象的一次性执行语义，以及未等待协程产生的 RuntimeWarning。

## Q2 · await 与实际挂起（15/15）

输出正确：

```text
A
Fast
B
Child
C
```

这是本讲最重要的一道基础题。

你已经准确识别出，在题目规定的默认非 eager 调度模式下：

- create_task() 安排独立任务执行。
- await fast() 在当前 Task 的调用链中执行。
- fast() 没有真正的挂起点。
- 当前 Task 直到等待尚未完成的 child Task 时才实际挂起。

Python 官方关于 asyncio 工作原理的文档也专门使用了类似示例解释这一现象。[](https://docs.python.org/3.14/howto/asyncio.html)

你的 asyncio.sleep(0) 解释同样正确。

## Q3 · 事件循环与 I/O 多路复用（15/15）

回答完整，特别是你已经把下面三层机制联系起来了。

```text
应用层
Coroutine / Task / Future
          ↓
Python 运行时
Event Loop
          ↓
操作系统
epoll / IOCP
```

一个表达上的微调，不扣分。

你提到协程挂起并让出线程，更精确的说法是：

当前 Task 交还控制权给事件循环，事件循环继续在该线程上执行其他就绪任务。

因为此时操作系统线程本身仍然可能持续运行。

你对 Linux 就绪通知和 Windows 完成通知的区分也正确。

## Q4 · 协作式调度、GIL 与 Go（10/10）

完全正确。

你已经能区分三种不同层次的调度：

| 调度层次 | 负责主体 |
| --- | --- |
| 操作系统线程调度 | 操作系统内核 |
| Goroutine 调度 | Go Runtime |
| asyncio Task 调度 | Event Loop |

同时，你准确指出关闭 GIL 并不会自动改变单个事件循环的调度模型。

这个结论非常重要。即便未来自由线程 Python 得到更广泛使用，理解 asyncio 仍然有价值。

## Q5 · 阻塞 I/O 与事件循环（13/15）

你给出的两组输出与耗时都正确。

阻塞版本：

```text
A start
A end
B start
B end
```

约 3 秒。

异步版本：

```text
A start
B start
B end
A end
```

约 2 秒。

你对 time.sleep() 释放 GIL 却阻塞当前事件循环的解释也正确。

### 概念错误（−2 分）

你在回答中提到：

直到 a() 打印 A end 结束且 main() 执行到 await tb 时，b() 才开始运行。

这里存在一个因果关系错误。

**B 已经是独立调度的 Task，它不需要等待 main 执行到 await tb 才开始运行。**

我在 CPython 3.12.16 环境中进行了缩短等待时间的等价实验，额外插入了 main 的日志。

```python
async def main():
    ta = asyncio.create_task(a())
    tb = asyncio.create_task(b())

    await ta

    print("main before await tb")

    await tb
```

实际获得的输出：

```text
A start
A end
B start
main before await tb
B end
```

注意 B start 在哪里。

### 完整执行时序

| 时序 | 正在执行 | 发生的事情 |
| --- | --- | --- |
| 1 | main | 创建 ta、tb |
| 2 | main | 等待 ta，main 挂起 |
| 3 | A | 打印 A start |
| 4 | A | time.sleep(2) 阻塞事件循环线程 |
| 5 | A | 打印 A end，任务结束 |
| 6 | Event Loop | 安排 main 后续恢复执行 |
| 7 | B | 已经就绪，开始执行并打印 B start |
| 8 | B | await asyncio.sleep(1)，挂起 |
| 9 | main | 恢复执行，等待 tb |
| 10 | B | 定时器到期，恢复并结束 |
| 11 | main | 恢复并结束 |

这里最值得记忆的有两句话：

- Task 完成后，等待它的 Task 会获得重新调度的机会，不保证立即恢复。
- await task 负责等待任务结果，已经创建的 Task 可以独立获得执行机会。

这一点直接决定了你能否正确理解下一讲的 gather() 和 TaskGroup。

## Q6 · Task 与并发组织（15/15）

完全正确。

你已经理解：

```python
a = await work(10)
b = await work(20)
```

存在执行顺序依赖。

而：

```python
ta = asyncio.create_task(work(10))
tb = asyncio.create_task(work(20))

a = await ta
b = await tb
```

两个任务拥有独立调度机会。

另外，你对已经完成的 Task 能够多次等待的解释也是准确的。

## Q7 · asyncio.Future 与异常传播（15/15）

全部正确。

尤其是以下区别：

| 情况 | 行为 |
| --- | --- |
| 未完成的 concurrent.futures.Future.result() | 阻塞调用线程等待 |
| 未完成的 asyncio.Future.result() | 立即抛出 InvalidStateError |
| await 未完成的 asyncio.Future | 挂起当前 Task |
| await 已成功完成的 asyncio.Future | 取得已经保存的结果 |

补充一个小细节，Future 除了成功和异常之外，还可能处于取消状态。下一讲将正式展开这一部分。

## Q8 · EviEpoch 异步架构（5/5）

全部正确，而且你已经主动使用了后续课程涉及的 API。

| 任务 | 你的方案 |
| --- | --- |
| Dense + BM25 | create_task / gather |
| 同步阻塞 SDK | asyncio.to_thread |
| 重型纯 Python 计算 | run_in_executor + ProcessPoolExecutor |
| FastAPI 异步路由 | 直接 await |

你对 FastAPI 已经存在事件循环、不能在同一线程中嵌套调用 asyncio.run() 的解释准确。

**第 4.1 讲正式结束。**

---

# 二、第 4.2 讲：异步任务管理、结构化并发、超时与取消

这一讲是 asyncio 专项中非常重要的一讲，尤其适合你的 Agent 开发方向。

上一讲解决了如何并发执行多个任务。本讲进一步解决以下问题：

- 十个 Agent 工具如何同时执行？
- 一个工具失败，其他工具应该怎么办？
- 能不能优先处理最先返回的检索结果？
- 用户已经取消请求，后台工具是否继续运行？
- 超时之后，任务是否真的停止？
- 如何防止后台任务泄漏和资源泄漏？

以下课程以 Python 3.11 及以上版本为主要使用环境，并标注必要的版本差异。

## 课程路线

| 部分 | 主要内容 | 优先级 |
| --- | --- | --- |
| 01 | asyncio.gather | P0 |
| 02 | asyncio.wait | P0 |
| 03 | asyncio.as_completed | P0 |
| 04 | CancelledError 与取消传播 | P0 |
| 05 | TaskGroup 与结构化并发 | P0 |
| 06 | ExceptionGroup 与 except* | P1 |
| 07 | wait_for 与 asyncio.timeout | P0 |
| 08 | shield 与取消边界 | P1 |
| 09 | EviEpoch 多工具并发架构 | P0 |

---

# 01 · asyncio.gather

## 1.1 为什么需要 gather？

上一讲使用了下面的方式同时执行任务。

```python
t1 = asyncio.create_task(dense_search(query))
t2 = asyncio.create_task(bm25_search(query))
t3 = asyncio.create_task(graph_search(query))

dense = await t1
bm25 = await t2
graph = await t3
```

如果有二十个不同的 Agent 工具，手动创建和等待全部 Task 就会产生大量重复逻辑。

asyncio.gather() 可以统一组织这些异步操作。

```python
results = await asyncio.gather(
    dense_search(query),
    bm25_search(query),
    graph_search(query)
)
```

当传入普通协程对象时，gather 会自动将其安排为 Task 执行。

## 1.2 基础代码实例

```python
import asyncio

async def search(name, delay):
    print(f"{name} start")

    await asyncio.sleep(delay)

    print(f"{name} finish")

    return name

async def main():

    results = await asyncio.gather(
        search("Dense", 3),
        search("BM25", 1),
        search("Graph", 2)
    )

    print(results)

asyncio.run(main())
```

理论输出：

```text
Dense start
BM25 start
Graph start

BM25 finish
Graph finish
Dense finish

['Dense', 'BM25', 'Graph']
```

总耗时约 3 秒。

```text
时间      0s       1s       2s       3s
          │        │        │        │
Dense     ├──────────────────────────┤
BM25      ├────────┤
Graph     ├─────────────────┤
                                     ↓
                              gather 返回
```

注意，BM25 最早完成，但是返回列表中的第一个元素仍然是 Dense。

**gather 保证成功结果按照输入参数顺序排列。**

这一点可以复用上一章 Executor.map() 的知识。

## 1.3 gather 的默认异常行为

现在假设 Graph 检索失败。

```python
async def dense():
    await asyncio.sleep(3)
    print("Dense finished")
    return "Dense"

async def graph():
    await asyncio.sleep(1)
    raise ValueError("Graph failed")

async def main():
    try:
        results = await asyncio.gather(
            dense(),
            graph()
        )

    except ValueError as e:
        print("Caught:", e)

    await asyncio.sleep(3)

asyncio.run(main())
```

理论输出：

```text
Caught: Graph failed
Dense finished
```

发生了什么？

| 时间 | Graph | Dense | main |
| --- | --- | --- | --- |
| 0s | 启动 | 启动 | 等待 gather |
| 1s | 抛出 ValueError | 仍在等待 | 捕获异常 |
| 2s | 已结束 | 仍在等待 | 继续睡眠 |
| 3s | 已结束 | 打印完成 | 继续睡眠 |
| 4s | 已结束 | 已结束 | 结束 |

这里有一个非常经典的面试陷阱。

**默认 gather 遇到普通子任务异常时，会向等待者传播异常，其他尚未结束的子任务通常继续运行。**

它不会因为其中一个任务失败就自动取消所有兄弟任务。[](https://docs.python.org/3.14/library/asyncio-task.html)

### 为什么有时候实验观察到其他任务也停止了？

如果把上面 main 最后的：

```python
await asyncio.sleep(3)
```

删除，main 可能提前结束。

随后 asyncio.run() 在关闭事件循环之前，会对剩余任务进行清理和取消。

于是你可能误以为 gather 自动取消了其他任务。

要注意区分：

- gather 的异常传播行为。
- asyncio.run 的退出收尾行为。

两个机制可能产生表面相似的现象。

## 1.4 return_exceptions=True

对于 EviEpoch，你可能希望 Dense、BM25、Graph 三路检索中，即使一路失败，剩余检索结果仍然可以参与 RRF 融合。

这时可以使用：

```python
results = await asyncio.gather(
    dense_search(query),
    bm25_search(query),
    graph_search(query),
    return_exceptions=True
)
```

假设 BM25 检索发生异常，可能得到：

```python
[
    ["doc1", "doc2"],
    ValueError("BM25 failed"),
    ["doc3", "doc4"]
]
```

异常作为结果列表中的一个元素返回。

业务层可以逐个判断：

```python
for result in results:

    if isinstance(result, asyncio.CancelledError):
        raise result

    if isinstance(result, Exception):
        print("Tool failed:", result)
        continue

    print("Success:", result)
```

这里单独处理 CancelledError，原因将在后面解释。

| 配置 | 遇到普通子任务异常时 |
| --- | --- |
| return_exceptions=False | 尽快向等待者传播异常，其他任务继续运行 |
| return_exceptions=True | 等待结果收集完成，将异常作为结果元素返回 |

注意：return_exceptions=True 不意味着所有资源清理和取消问题都自动得到解决。

---

# 02 · asyncio.wait

## 2.1 gather 与 wait 的核心区别

gather() 主要用于收集结果。

wait() 主要用于观察一组任务的完成状态，并允许调用者决定后续处理方式。

```python
done, pending = await asyncio.wait(tasks)
```

返回两个集合：

- done：已经结束的任务，包括成功、失败和取消。
- pending：尚未结束的任务。

注意，返回的元素仍然是 Task 或 Future 对象，你需要自行取得结果。

## 2.2 三种等待条件

| 参数 | 结束等待的条件 |
| --- | --- |
| asyncio.ALL_COMPLETED | 所有任务结束，默认值 |
| asyncio.FIRST_COMPLETED | 至少一个任务结束，包括失败或取消 |
| asyncio.FIRST_EXCEPTION | 有任务因异常结束，若没有异常则等待全部结束 |

从 Python 3.11 起，不能直接向 asyncio.wait() 传入裸协程对象，应先创建 Task。[](https://docs.python.org/3.14/library/asyncio-task.html)

## 2.3 FIRST_COMPLETED 实例

假设你的 Memory Search 同时请求三个检索源，想在第一个结果抵达时立即进行处理。

```python
import asyncio

async def search(name, delay):
    await asyncio.sleep(delay)
    return name

async def main():

    tasks = [
        asyncio.create_task(search("Dense", 3)),
        asyncio.create_task(search("BM25", 1)),
        asyncio.create_task(search("Graph", 2))
    ]

    done, pending = await asyncio.wait(
        tasks,
        return_when=asyncio.FIRST_COMPLETED
    )

    print("Done:", len(done))
    print("Pending:", len(pending))

    for task in done:
        print(task.result())

    await asyncio.gather(*pending)

asyncio.run(main())
```

在正常顺利调度的情况下，约一秒后打印：

```text
Done: 1
Pending: 2
BM25
```

这里的 done 是集合，理论上多个任务可以在 wait 恢复之前已经完成，因此 FIRST_COMPLETED 并不保证 done 中一定只有一个任务。

另一个需要注意的问题是，最早完成的任务可能失败。

```python
task.result()
```

仍然可能抛出异常。

因此 FIRST_COMPLETED 并不直接等价于“获得第一个成功结果”。

## 2.4 wait 的超时行为

```python
done, pending = await asyncio.wait(
    tasks,
    timeout=2
)
```

两秒之后，如果还有部分任务没有完成，wait 会返回当前的 done 和 pending。

它通常：

- 不抛出 TimeoutError。
- 不自动取消 pending 中的任务。
- 把剩余任务的处理权留给调用方。

这与后面的 wait_for() 有非常重要的区别。

---

# 03 · asyncio.as_completed

对于 Agent 系统，有时候我们不希望等待全部工具执行完毕。

例如：

- BM25 已经召回了足够多的候选。
- Graph Search 尚未完成。
- Dense Search 正在等待远程向量服务。

这时可以优先处理已经完成的结果。

```python
async def main():

    tasks = [
        asyncio.create_task(search("Dense", 3)),
        asyncio.create_task(search("BM25", 1)),
        asyncio.create_task(search("Graph", 2))
    ]

    for completed in asyncio.as_completed(tasks):

        result = await completed

        print(result)
```

输出：

```text
BM25
Graph
Dense
```

| 时间 | 产生结果 |
| --- | --- |
| 约 1 秒 | BM25 |
| 约 2 秒 | Graph |
| 约 3 秒 | Dense |

这种方式非常适合增量处理结果。

### 一个版本相关的细节

传统普通 for 迭代形式中，as_completed() 产出的是用于取得下一个完成结果的可等待对象，不能假设它就是最初提交的 Task 本身。

Python 3.13 开始还支持异步迭代：

```python
async for task in asyncio.as_completed(tasks):
    result = task.result()
```

如果输入是原始 Task，在这种异步迭代形式下可以取得对应的 Task 对象，更便于关联任务来源。[](https://docs.python.org/3.14/library/asyncio-task.html)

## 三种 API 对比

| 特性 | gather | wait | as_completed |
| --- | --- | --- | --- |
| 接收普通协程 | 支持 | 3.11 起不支持 | 支持 |
| 主要返回内容 | 结果列表 | done、pending 集合 | 逐个取得完成结果 |
| 返回顺序 | 输入顺序 | 集合无序 | 完成顺序 |
| 可以提前处理结果 | 通常不方便 | 可以 | 可以 |
| 普通子任务异常 | 默认直接传播 | 自行检查任务 | 取得对应结果时传播 |
| 典型业务 | 多路结果汇总 | 控制等待条件 | 增量处理 |

---

# 04 · 任务取消与 CancelledError

这是本讲最重要的底层机制之一。

## 4.1 Python 怎样取消一个 Task？

```python
task.cancel()
```

你可能会直觉认为，这相当于直接把任务杀掉。

实际上，asyncio 使用的是协作式取消。

当调用 task.cancel() 时，事件循环会安排在协程后续执行过程中向其注入一个 asyncio.CancelledError 异常。

这正好复用你第一章学过的生成器 throw() 和第二章的异常处理。

```text
Task 执行
    ↓
await 未完成的操作
    ↓
Task 挂起
    ↓
外部调用 task.cancel()
    ↓
安排抛入 CancelledError
    ↓
协程获得执行机会
    ↓
执行异常处理与 finally
    ↓
取消异常向外传播
    ↓
Task 进入已取消状态
```

## 4.2 取消与资源清理

```python
import asyncio

async def worker():

    print("Worker started")

    try:
        await asyncio.sleep(10)

        print("Success")

    except asyncio.CancelledError:
        print("Cancelled")
        raise

    finally:
        print("Cleanup")

async def main():

    task = asyncio.create_task(worker())

    await asyncio.sleep(1)

    task.cancel()

    try:
        await task

    except asyncio.CancelledError:
        print("Main observed cancellation")

asyncio.run(main())
```

输出：

```text
Worker started
Cancelled
Cleanup
Main observed cancellation
```

注意两个阶段：

```python
task.cancel()
```

提交取消请求。

```python
await task
```

等待目标 Task 处理取消，并观察最终状态。

这和上一章调用线程池 future.cancel() 有明显不同。

| 对比项 | 线程池 Future | asyncio Task |
| --- | --- | --- |
| 尚未运行的任务 | 可以尝试取消 | 可以尝试取消 |
| 已经运行的任务 | 通常无法取消 | 可以提交协作式取消请求 |
| 取消机制 | 取消尚未开始的执行 | 向协程传播取消异常 |
| 能否任意强制终止 | 不能 | 不能 |

## 4.3 为什么 CancelledError 不会被 except Exception 捕获？

复习第二章异常继承体系。

```text
BaseException
├── KeyboardInterrupt
├── SystemExit
├── asyncio.CancelledError
└── Exception
    ├── ValueError
    ├── RuntimeError
    └── TimeoutError
```

自 Python 3.8 起，asyncio.CancelledError 直接继承 BaseException。

因此：

```python
try:
    await search()

except Exception:
    print("Failed")
```

通常不会捕获 Task 的取消异常。

这是一种有意的设计，可以减少通用业务异常处理逻辑无意吞掉取消信号的风险。[](https://docs.python.org/3.14/library/asyncio-exceptions.html)

如果需要在任务取消时清理资源，推荐：

```python
try:
    await search()

finally:
    release_resource()
```

或者需要额外记录取消日志时：

```python
try:
    await search()

except asyncio.CancelledError:
    log_cancelled()
    raise

finally:
    release_resource()
```

## 4.4 吞掉取消异常有什么危害？

```python
async def bad_worker():
    try:
        await asyncio.sleep(10)

    except asyncio.CancelledError:
        print("Ignored cancellation")

    return 100
```

假设任务已经开始执行并挂起在 sleep 中，随后外部成功发起取消请求。

由于异常被捕获后没有重新抛出，该任务仍然可能正常返回 100。

```python
task.cancel()
result = await task

print(result)
print(task.cancelled())
```

可能输出：

```text
100
False
```

所以必须区分：

- cancel() 请求是否被接受。
- 协程是否实际处理了取消异常。
- Task 最终是否以取消状态结束。

随意吞掉 CancelledError 还可能破坏 TaskGroup、asyncio.timeout() 等依赖取消语义实现的机制。

## 4.5 取消如何沿等待关系传播？

```python
async def child():
    await asyncio.sleep(10)

async def parent():
    task = asyncio.create_task(child())

    await task
```

假设 parent 已经在等待 child。

外部执行：

```python
parent_task.cancel()
```

通常会进一步将取消请求传播给它正在等待的 child Task。

```text
parent_task.cancel()
          ↓
parent 正在 await child
          ↓
child 收到取消请求
          ↓
child 执行清理
          ↓
CancelledError 向 parent 传播
          ↓
parent 执行清理
```

但是，如果 parent 仅创建 child Task，自己并没有等待它，也没有使用 TaskGroup 管理它，那么仅凭创建动作并不会自动建立完整的父子取消关系。

这也是结构化并发存在的原因之一。

## 4.6 与 Go Context 的关系

结合你之前学习的 Go：

```go
ctx, cancel := context.WithTimeout(
    context.Background(),
    3*time.Second,
)

defer cancel()
```

Go 代码可以观察：

```go
select {
case <-ctx.Done():
    return ctx.Err()
}
```

Python asyncio 则通常通过等待过程中出现的 CancelledError 处理取消。

| 对比项 | Go Context | Python asyncio |
| --- | --- | --- |
| 取消信号 | ctx.Done() | CancelledError |
| 超时控制 | WithTimeout | timeout、wait_for |
| 传播 | 派生 Context 关系 | 等待关系及任务管理机制 |
| 清理资源 | defer | finally、上下文管理器 |
| 强制停止计算 | 不保证 | 不保证 |

Go 的取消依赖业务函数或库检查 Context。Python Task 取消同样需要协程获得处理取消的机会。[Go Packages](https://pkg.go.dev/context)

例如：

```python
async def compute():
    while True:
        pass
```

如果这个协程在事件循环线程中运行，它长期不让出控制权，甚至可能导致负责取消它的其他 Task 根本没有机会执行。

---

# 05 · TaskGroup 与结构化并发

Python 3.11 引入了 asyncio.TaskGroup。

这是近年来非常值得掌握的 asyncio 工程机制。

## 5.1 什么是结构化并发？

先看下面的代码。

```python
async def process_request():

    task1 = asyncio.create_task(search())
    task2 = asyncio.create_task(rerank())

    raise ValueError("Request failed")
```

如果当前请求已经失败，但是这两个后台任务继续运行，可能导致：

- 浪费远程 API 调用额度。
- 持续占用数据库连接。
- 请求结束后仍修改业务状态。
- 后台任务异常无人处理。
- 产生难以定位的任务泄漏。

结构化并发（Structured Concurrency）的核心思想是：

**让并发任务的生命周期受到明确代码作用域的管理，进入作用域时创建任务，离开作用域前完成必要的等待与清理。**

这与你第二章的上下文管理器知识高度相关。

## 5.2 TaskGroup 的基本使用

```python
import asyncio

async def main():

    async with asyncio.TaskGroup() as tg:

        dense_task = tg.create_task(
            search("Dense", 3)
        )

        bm25_task = tg.create_task(
            search("BM25", 1)
        )

    print(dense_task.result())
    print(bm25_task.result())
```

正常情况下，两路搜索并发执行。

约三秒后，程序离开 async with 作用域，此时两个任务均已完成。

然后才执行：

```python
dense_task.result()
bm25_task.result()
```

这里能够直接使用 .result()，因为 TaskGroup 已经等待任务组结束，且示例中的任务均正常成功。

### async with 是什么？

你已经学习过：

```python
with manager:
    ...
```

它使用：

```python
__enter__()
__exit__()
```

异步上下文管理器：

```python
async with manager:
    ...
```

使用：

```python
__aenter__()
__aexit__()
```

这两个方法提供可等待的进入与退出流程，允许退出时异步等待资源清理或任务完成。

你现在只需要掌握这一层语义即可。

## 5.3 TaskGroup 遇到异常怎么办？

```python
async def slow():
    try:
        await asyncio.sleep(5)
        print("Slow success")
    finally:
        print("Slow cleanup")

async def failed():
    await asyncio.sleep(1)
    raise ValueError("Tool failed")

async def main():

    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(slow())
            tg.create_task(failed())

    except* ValueError:
        print("Group failed")
```

通常输出：

```text
Slow cleanup
Group failed
```

大约一秒后：

- failed 任务抛出了 ValueError。
- TaskGroup 检测到普通子任务失败。
- TaskGroup 向尚未完成的兄弟任务发起取消。
- slow 任务收到 CancelledError。
- slow 的 finally 执行资源清理。
- TaskGroup 等待组内任务全部结束。
- 将相关异常汇总并向外抛出。

如果异常发生时 TaskGroup 的代码块主体仍然在执行，TaskGroup 还可能取消正在执行该主体的父 Task，以便及时进入退出和收尾流程。

普通子任务自身的取消，通常不会按照普通业务异常触发整个组的失败处理。[](https://docs.python.org/3.14/library/asyncio-task.html)

## 5.4 gather 和 TaskGroup 的核心区别

假设 A 在一秒后失败，B 需要五秒才能完成。

```text
gather 默认行为

时间   0s     1s                    5s
       │      │                     │
A      ├──────× 失败
B      ├────────────────────────────✓
              ↑
       调用方收到异常
       B 仍可能继续执行

TaskGroup

时间   0s     1s
       │      │
A      ├──────× 失败
B      ├──────× 收到取消，执行清理
              ↓
       等待组内任务结束
              ↓
       向外传播异常组
```

| 特性 | gather 默认 | TaskGroup |
| --- | --- | --- |
| 使用方式 | await gather(...) | async with TaskGroup() |
| 普通子任务失败 | 传播异常 | 发起兄弟任务取消 |
| 自动管理组内任务收尾 | 异常时不保证等待其他任务结束 | 等待所有组内任务结束 |
| 异常表现 | 默认传播首个异常 | 通常汇总为异常组 |
| 结果形式 | 结果列表 | 通过各自 Task 获取 |
| 典型场景 | 独立任务结果汇总 | 生命周期相关的任务 |

### 业务选型

假设 EviEpoch 检索允许部分失败，Dense 失败后仍然可以使用 BM25。

那么：

```python
await asyncio.gather(
    dense_search(query),
    bm25_search(query),
    return_exceptions=True
)
```

比较符合业务语义。

如果一次 Agent 工具执行需要同时完成多个必要的前置检查，其中任何一个失败都会让后续工作失去意义，就更适合 TaskGroup。

---

# 06 · ExceptionGroup 与 except*

这一节属于常见追问，理解基础语义即可。

## 6.1 为什么需要异常组？

传统的串行程序一次通常沿一条调用链传播异常。

但并发执行时，多个 Task 都可能失败。

例如：

```text
Task A → ValueError
Task B → ConnectionError
Task C → RuntimeError
```

即使 TaskGroup 在发现第一个失败之后立即发起取消，其他 Task 也可能已经失败，或者在清理过程中产生新的异常。

因此 Python 3.11 引入了 ExceptionGroup，允许多个异常一起传播。

## 6.2 except* 的使用

```python
try:
    raise ExceptionGroup(
        "Multiple failures",
        [
            ValueError("Invalid query"),
            ConnectionError("DB unavailable")
        ]
    )

except* ValueError as group:
    print("Validation errors")

except* ConnectionError as group:
    print("Connection errors")
```

输出：

```text
Validation errors
Connection errors
```

复习第二章的普通异常捕获：

```python
except ValueError:
    ...

except Exception:
    ...
```

普通 except 按顺序匹配，一旦匹配成功就不再继续检查其他分支。

而 except* 可以将异常组中匹配的异常分别提取出来处理，因此多个处理分支可以分别执行。

未被处理的剩余异常会继续向外传播。

本讲不要求掌握异常组的嵌套结构、内部拆分算法和特殊异常组类型。

---

# 07 · 超时控制：wait_for 与 asyncio.timeout

在 Agent 后端，这部分几乎是必须掌握的。

假设一次 Search 请求有 3 秒的总预算。

如果某个服务一直没有响应，不能让整个请求无限等待。

## 7.1 asyncio.wait_for

```python
import asyncio

async def slow_search():

    try:
        await asyncio.sleep(10)
        return "Success"

    finally:
        print("Cleanup")

async def main():

    try:
        result = await asyncio.wait_for(
            slow_search(),
            timeout=2
        )

        print(result)

    except TimeoutError:
        print("Search timeout")

asyncio.run(main())
```

通常约两秒后输出：

```text
Cleanup
Search timeout
```

执行过程：

```text
开始等待 slow_search
        ↓
超过 2 秒
        ↓
向目标任务发起取消
        ↓
目标协程收到 CancelledError
        ↓
执行 finally 清理
        ↓
等待取消处理结束
        ↓
调用者收到 TimeoutError
```

注意这里与上一章线程池 Future 的区别。

| 操作 | 超时后的行为 |
| --- | --- |
| future.result(timeout=2) | 调用者等待超时，后台线程任务继续运行 |
| asyncio.wait(tasks, timeout=2) | 返回 done 和 pending，不自动取消 |
| asyncio.wait_for(task, timeout=2) | 通常向被等待任务发起取消，并等待取消处理 |

## 7.2 设置两秒超时，是否保证两秒内返回？

**不保证。**

考虑：

```python
async def slow():

    try:
        await asyncio.sleep(10)

    finally:
        print("Cleanup start")

        await asyncio.sleep(2)

        print("Cleanup end")

async def main():

    try:
        await asyncio.wait_for(
            slow(),
            timeout=1
        )

    except TimeoutError:
        print("Timeout")
```

理论执行时序：

| 时间 | 行为 |
| --- | --- |
| 0s | 开始执行 slow |
| 1s | 超时，发起取消 |
| 1s | 进入 finally |
| 1～3s | 异步清理资源 |
| 3s | Cleanup end |
| 3s | 调用方收到 TimeoutError |

总时间可能接近三秒。

Python 的 wait_for() 会等待目标任务完成取消处理，因此实际等待时间可能超过设定的超时时间。[](https://docs.python.org/3.14/library/asyncio-task.html)

如果目标协程吞掉了 CancelledError 并正常返回，调用者甚至可能得到正常返回值。

所以超时机制同样依赖协程遵守取消协议。

## 7.3 asyncio.timeout

Python 3.11 引入了另一种超时管理方式。

```python
async def main():

    try:
        async with asyncio.timeout(3):

            a = await step_a()
            b = await step_b()
            c = await step_c()

    except TimeoutError:
        print("Total timeout")
```

它适合给整个代码块设置统一的时间预算。

假设：

| 操作 | 耗时 |
| --- | --- |
| step_a | 1 秒 |
| step_b | 1.5 秒 |
| step_c | 2 秒 |

总耗时预计 4.5 秒。

但是整段代码预算只有 3 秒，因此运行到 step_c 期间就可能触发超时。

### 为什么在 async with 外面捕获 TimeoutError？

asyncio.timeout() 在超时时会向当前 Task 发起取消，随后在退出上下文管理器时，将自己引起的取消转换为 TimeoutError。

因此推荐写法：

```python
try:
    async with asyncio.timeout(3):
        await work()

except TimeoutError:
    print("Timeout")
```

在上下文内部处理异常时，协程首先可能观察到的是 CancelledError。

这正好复用第二章上下文管理器的异常转换机制。[](https://docs.python.org/3.14/library/asyncio-task.html)

## 7.4 wait_for 与 timeout 的区别

| 对比项 | wait_for | asyncio.timeout |
| --- | --- | --- |
| 常见使用方式 | 等待一个操作 | 管理一段代码 |
| 超时作用对象 | 被等待的操作 | 当前 Task |
| 语法 | await wait_for(...) | async with timeout(...) |
| 典型用途 | 单个工具调用限时 | 整个请求的时间预算 |
| 调用方通常收到 | TimeoutError | TimeoutError |

两者都建立在协作式取消机制上。

---

# 08 · asyncio.shield 与取消边界

有时等待者被取消了，但你不希望某个独立任务跟着一起取消。

例如，EviEpoch 已经完成计算，正在执行一个必须尽力完成的后台记录操作。

```python
task = asyncio.create_task(save_record())

try:
    await asyncio.shield(task)

except asyncio.CancelledError:
    print("Caller cancelled")
    raise
```

正常情况下：

```text
调用者取消
    ↓
shield 阻止本次取消继续传递
    ↓
调用者仍然收到 CancelledError
    ↓
被保护的任务可以继续运行
```

几个注意事项：

- shield() 不保证调用者免于取消。
- 被保护任务仍然可以被其他代码直接取消。
- 应当保留被保护 Task 的引用，并管理其后续完成和异常。
- 事件循环关闭、服务进程退出等情况仍可能导致任务无法完成。

例如：

```python
task = asyncio.create_task(slow_search())

try:
    result = await asyncio.wait_for(
        asyncio.shield(task),
        timeout=1
    )

except TimeoutError:
    print("Caller stopped waiting")

result = await task
```

假设 slow_search() 正常执行三秒。

等待者在一秒左右收到超时异常，但是底层任务可以继续运行，随后仍能取得结果。

真正需要可靠执行的业务，例如必须持久化的记忆写入、支付结果确认，不能仅靠 shield 保证可靠性，还需要利用你之前学过的数据库事务、持久化消息队列、幂等与恢复机制。

---

# 09 · EviEpoch 多工具并发架构综合实例

现在我们把本讲的知识串起来。

假设一次 Agent Memory Search 具有如下要求：

| 工具 | 时间预算 | 失败策略 |
| --- | --- | --- |
| Dense Search | 800 ms | 允许降级 |
| BM25 Search | 500 ms | 允许降级 |
| Graph Search | 1000 ms | 允许降级 |
| 整体请求 | 1500 ms | 超时停止 |
| RRF 融合 | 检索结束后执行 | 至少一路检索成功 |

## 9.1 如何进行分层超时设计？

```text
FastAPI Search Request
│
├── 整体超时预算 1500ms
│
├── gather
│   ├── Dense      独立超时 800ms
│   ├── BM25       独立超时 500ms
│   └── Graph      独立超时 1000ms
│
├── 检查各路执行状态
│
├── 合并可用结果
│
└── 返回最终响应
```

下面是一个可独立阅读的教学实现，使用 sleep 模拟远程检索，并非你仓库中的实际代码。

```python
import asyncio

async def search(name, delay):
    await asyncio.sleep(delay)
    return [f"{name}-doc1", f"{name}-doc2"]

async def run_tool(name, delay, timeout):

    try:
        data = await asyncio.wait_for(
            search(name, delay),
            timeout=timeout
        )

        return {
            "source": name,
            "success": True,
            "data": data
        }

    except TimeoutError:
        return {
            "source": name,
            "success": False,
            "error": "TIMEOUT"
        }

    except ConnectionError:
        return {
            "source": name,
            "success": False,
            "error": "CONNECTION_FAILED"
        }

async def memory_search():

    try:
        async with asyncio.timeout(1.5):

            results = await asyncio.gather(
                run_tool("Dense", 0.3, 0.8),
                run_tool("BM25", 0.2, 0.5),
                run_tool("Graph", 2.0, 1.0)
            )

            available = [
                r for r in results
                if r["success"]
            ]

            if not available:
                return {
                    "success": False,
                    "error": "ALL_SOURCES_FAILED"
                }

            return {
                "success": True,
                "sources": available,
                "degraded": len(available) < len(results)
            }

    except TimeoutError:

        return {
            "success": False,
            "error": "REQUEST_TIMEOUT"
        }

asyncio.run(memory_search())
```

在理想调度情况下：

| 时间 | 事件 |
| --- | --- |
| 0 ms | 三个检索任务开始 |
| 200 ms | BM25 成功 |
| 300 ms | Dense 成功 |
| 1000 ms | Graph 触发独立超时 |
| 约 1000 ms | gather 收集完成 |
| 随后 | 使用两路有效结果完成降级响应 |

为什么这个实现中没有设置 return_exceptions=True？

因为 run_tool() 已经将预期的超时、连接失败转换成结构化结果。

对于意料之外的编程错误，例如变量名错误或逻辑错误，仍然允许异常暴露。

这里也没有吞掉 CancelledError，因此整体请求取消仍然能够向下传播。

生产环境还需要处理未预期异常时兄弟任务的统一收尾，可以进一步结合 TaskGroup 组织这些任务。

## 9.2 同步 SDK 的隐藏问题

考虑下面的代码：

```python
await asyncio.wait_for(
    asyncio.to_thread(sync_search),
    timeout=2
)
```

两秒超时后，异步等待可以被取消。

但是已经运行的 sync_search() 工作线程可能仍在执行。

因为取消 asyncio Task 并不能强制杀掉底层操作系统线程。

所以 Agent 工具调度通常需要多层超时：

| 层次 | 目的 |
| --- | --- |
| HTTP SDK timeout | 限制网络连接与读写等待 |
| 单工具 wait_for | 限制单个工具的异步等待 |
| 请求 asyncio.timeout | 约束整体请求预算 |
| 任务生命周期管理 | 清理剩余任务和资源 |

这个问题对于 LLM API 尤其重要。调用方已经停止等待，并不必然意味着远程模型已经停止生成或计费。

---

# 三、第 4.2 讲面试 Cheat Paper

## 1. 并发 API 选型

| 需求 | 优先考虑 |
| --- | --- |
| 并发执行并按输入顺序收集结果 | gather |
| 部分失败允许继续返回 | gather(return_exceptions=True) 或业务层转换预期异常 |
| 等待最先完成的任务 | wait + FIRST_COMPLETED |
| 逐个处理已完成的结果 | as_completed |
| 任务失败时取消兄弟任务 | TaskGroup |
| 单个异步操作限时 | wait_for |
| 整个代码作用域限时 | asyncio.timeout |
| 隔离等待者向目标传播的取消 | shield |

## 2. 异常与取消行为

| 操作 | 需要记住的结论 |
| --- | --- |
| task.cancel() | 提交协作式取消请求 |
| CancelledError | 继承 BaseException |
| finally | 用于确保资源清理 |
| 默认 gather 子任务失败 | 其他任务通常继续运行 |
| gather 本身被取消 | 向尚未完成的子任务传播取消 |
| TaskGroup 普通子任务失败 | 取消其他组内任务并等待退出 |
| wait 超时 | 返回 done、pending |
| wait_for 超时 | 通常取消目标并等待清理 |
| timeout 超时 | 取消当前 Task，在作用域外转换为 TimeoutError |
| to_thread 的异步等待被取消 | 不保证底层工作线程停止 |

### 本讲最重要的四句话

- **并发任务的完成顺序与结果收集顺序可以不同。**
- **取消请求不保证任务立即终止。**
- **等待超时不保证底层工作已经停止。**
- **TaskGroup 使用明确作用域管理一组相关并发任务的生命周期。**

---

# 四、第 4.2 讲费曼考核

共八道题，满分 100 分。

本轮不考尚未展开的异步锁、Semaphore、异步 Queue、异步生成器等知识，也不要求背诵 asyncio 源码。

## Q1 · gather 的结果顺序与异常传播（15 分）

```python
async def work(name, delay):
    await asyncio.sleep(delay)
    return name

async def main():

    result = await asyncio.gather(
        work("A", 3),
        work("B", 1),
        work("C", 2)
    )

    print(result)
```

- 理论总耗时和输出分别是什么？
- 如果 B 在一秒后抛出 ValueError，默认 gather 会如何处理？
- A 和 C 会自动取消吗？
- 如果设置 return_exceptions=True，行为如何变化？
- 为什么有时运行实验会观察到 gather 失败后其他任务也被取消了？

## Q2 · wait 与 as_completed（10 分）

假设三个已经创建的 Task 分别耗时 1 秒、3 秒、5 秒，均正常完成且调度开销忽略不计。

```python
done, pending = await asyncio.wait(
    tasks,
    timeout=2
)
```

- 约两秒后，done、pending 中各有几个任务？
- 是否抛出 TimeoutError？剩余任务会不会自动取消？
- FIRST_COMPLETED 与 FIRST_EXCEPTION 有什么区别？
- 为什么 FIRST_COMPLETED 不等于第一个成功结果？
- 如果希望按照完成顺序逐个处理结果，应该选择什么 API？

## Q3 · Task 取消与 CancelledError（15 分）

```python
async def worker():

    print("Start")

    try:
        await asyncio.sleep(10)
        print("Success")

    except asyncio.CancelledError:
        print("Cancelled")
        raise

    finally:
        print("Cleanup")

async def main():

    task = asyncio.create_task(worker())

    await asyncio.sleep(1)

    task.cancel()

    try:
        await task
    except asyncio.CancelledError:
        print("Finished")
```

- 预测完整输出顺序。
- 为什么 task.cancel() 不代表任务已经立即终止？
- 为什么 except Exception 通常不能捕获取消异常？
- 如果删掉 except asyncio.CancelledError 内的裸 raise，最终行为如何改变？
- asyncio 的协作式取消与 Go Context 有什么相似之处？

## Q4 · TaskGroup 与结构化并发（15 分）

```python
async def a():
    await asyncio.sleep(1)
    raise ValueError("A failed")

async def b():
    try:
        await asyncio.sleep(5)
        print("B success")
    finally:
        print("B cleanup")

async def main():

    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(a())
            tg.create_task(b())

    except* ValueError:
        print("Group failed")
```

- 理论输出顺序和耗时是什么？
- 为什么 TaskGroup 在发现 A 失败后要取消 B？
- 什么时候能够离开 async with 作用域？
- 如果把 TaskGroup 换成默认 gather，并且保持事件循环运行，B 的行为有什么不同？
- 什么是结构化并发？它解决了什么工程问题？

## Q5 · ExceptionGroup 与 except*（10 分）

```python
try:
    raise ExceptionGroup(
        "Errors",
        [
            ValueError("Invalid"),
            ConnectionError("Failed")
        ]
    )

except* ValueError:
    print("A")

except* ConnectionError:
    print("B")
```

- 输出是什么？
- 为什么并发场景下需要异常组？
- except* 与普通 except 的匹配机制有什么区别？
- 如果异常组中还有未被捕获的 RuntimeError，它会被自动吞掉吗？

## Q6 · wait_for 与 asyncio.timeout（15 分）

```python
async def slow():

    try:
        await asyncio.sleep(10)

    finally:
        print("Cleanup start")

        await asyncio.sleep(2)

        print("Cleanup end")

async def main():

    try:
        await asyncio.wait_for(
            slow(),
            timeout=1
        )

    except TimeoutError:
        print("Timeout")
```

- 预测完整输出和理论总耗时。
- 为什么设置一秒超时后，程序仍可能执行约三秒？
- asyncio.wait_for() 与线程池 Future.result(timeout=...) 的超时语义有什么区别？
- asyncio.timeout() 与 wait_for 的作用范围有什么不同？
- 为什么通常需要在 async with asyncio.timeout(...) 外部捕获 TimeoutError？

## Q7 · 取消传播与 shield（10 分）

假设 slow 需要三秒才能正常返回 100。

```python
task = asyncio.create_task(slow())

try:
    await asyncio.wait_for(
        asyncio.shield(task),
        timeout=1
    )

except TimeoutError:
    print("Timeout")

print(await task)
```

- 一秒后会发生什么？
- 三秒后会发生什么？
- 如果删除 shield，通常会有什么变化？
- shield 能否保护任务免受所有形式的取消？
- 对 asyncio.to_thread() 的等待进行超时取消，能否保证底层工作线程已经停止？

## Q8 · EviEpoch 多工具调度综合场景（10 分）

假设 EviEpoch 的 Search 请求具有以下要求：

- Dense、BM25、Graph 三路检索必须并发执行。
- 允许部分检索源超时或失败。
- 单个检索源最多等待一秒。
- 整体请求最多等待两秒。
- 至少一路成功才能继续进行 RRF 融合。
- 用户主动取消请求时，应当尽量停止剩余异步检索任务并清理资源。

请解释你会如何组织这套异步架构。

重点说明 gather、TaskGroup、wait_for、asyncio.timeout、CancelledError 各自在该场景中的适用性，以及如何避免把请求取消误判成普通业务失败。

---

## 统一费曼答案输入区

本轮只使用一个统一作答区。当前回复无法嵌入之前那种带提交按钮的输入框，你可以直接在聊天输入框中按下面的格式连续语音作答。

```text
Q1：

Q2：

Q3：

Q4：

Q5：

Q6：

Q7：

Q8：
```

提交后，我会逐题评分，不补考，直接进入第四章最终讲 **4.3 异步锁、Semaphore、异步 Queue、异步上下文管理与 FastAPI 工程实践**。
