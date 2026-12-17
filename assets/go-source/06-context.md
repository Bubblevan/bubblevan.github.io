---
title: "第六章｜Context"
weight: 6
description: "ChatGPT 原始对话：Context 专项最终测验、作答、评分与复习清单。"
---

> 原始对话来源：[ChatGPT 分享页](https://chatgpt.com/share/6b1d39cb-2944-83ea-9afa-a22d427fc3f5)。以下以可读取到的 ChatGPT 对话正文为主体，保留提问、讲解、代码、测验、作答和批改；页面开头的交互图是对原有概念图的前端补充。

> 范围说明：此分享页中的第六章从第二讲最终费曼测试与评分开始；未包含第一讲完整讲解。

{{< go-chapter-hero number="6" title="Context" subtitle="按原始对话顺序阅读；Value 查找链和取消时序的交互示意放在相应讲解后。" topics="Value 链式查找|Key 冲突|取消与等待|errgroup" >}}

## ChatGPT 原始聊天

**你说：**
这是我的 Go 第六章 Context 专项第二讲最终费曼测试答案，满分100分，每题25分。请按照后端实习面试标准逐题评分，区分概念错误、知识遗漏和表达问题，重点核查 Context.Value、Key 冲突、Context 与 WaitGroup、errgroup 的错误传播、取消与等待机制。结合第一讲99分，给出Context专项最终成绩、薄弱点总结和精简面试复习清单。无论是否通过，不补考，正式结束Context专项，直接进入《小林 Coding Golang 面试题》第七章 Interface 专项。先核对教材完整目录，充分复用第一章已学过的接口、类型断言和Typed Nil知识，避免重复学习，以实习面试必会知识为主，源码细节只作可选拓展，不纳入正式考核。先讲后考，使用一个统一答案输入框。

五行依次输出的是：Tom、Tom、Jerry、admin、<nil>。其中 a.Value("name") 直接在 a 身上找到 Tom；b 自己只有 role，顺着父节点往上问 a 找到 Tom；c 自己身上就有新贴的 name = Jerry，直接命中并遮蔽了 a；c.Value("role") 顺着父节点往上问 b 找到 admin；而 a.Value("role") 因为只能往父节点 root 找、绝对不能往下看子节点 b，所以找不到而返回 <nil>
Context.Value 底层不是哈希表，而是一条单向向上的链表查找：当调用 ctx.Value(key) 时，会先比对当前 Context 节点自己存的 Key 是否相等，相等就直接返回 Value；不相等就顺着父 Context 指针一层层往祖先节点向上查找，直到找到第一个匹配的 Key 为止，若一直追到根 Context（如 Background）仍未找到则返回 nil。如果这条派生链的深度为 n n ，最坏情况下（目标 Key 在最顶层或根本不存在）需要从头到尾遍历整条链，因此最坏时间复杂度是O(n)
{{< go-context-chain >}}
因为 context.WithValue 是一个纯增量派生操作，永远不会修改原本的父 Context。每次调用 WithValue 都会在内存里创建一个全新的不可变子节点，把新键值对记在自己身上并指向父节点；因此在 c 上设置 "name": "Jerry" 只是在链表末端追加了一个新节点，从 c 开始查找时因为先遇到 c 就会触发“遮蔽（Shadowing）”而直接返回 Jerry，而原本写在老节点 a 上的 "name": "Tom" 依然原封不动，所以通过 a 或 b 去查时依然输出 Tom
三行依次输出的是：user-1001、order-2002、<nil>。因为 WithValue 接收的 key 类型是 any（接口类型），而 Go 判断两个接口值是否相等时，要求**“动态类型完全相同”并且“动态值也相等”**；虽然 UserKey("id")、OrderKey("id") 和普通字符串 "id" 里装着的文本都是 "id"，但它们分别是三种完全不同的类型，因此在 ctx 看来是三个互不干扰的 Key
为了避免不同模块或第三方库之间发生 Key Collision（键冲突）。string 是全项目共用的内置类型，假如包 A 用 "id" 往 ctx 里存了用户 ID，随后包 B 也用了 "id" 往同一个 ctx 里存了订单 ID，包 B 的值就会静默遮蔽掉包 A 的值，导致下游拿 "id" 去取数据时读到完全错乱的数据却没有任何编译报错。实际工程推荐在每个包内部定义一个**不导出的自定义类型（常用零内存占用的 type requestIDKey struct{}）**并暴露专门的读写函数，让其他包根本构造不出同一个 Key 类型
Request ID属于贯穿整条调用链给日志或链路追踪用的请求及元数据，它最适合通过context with value跨层传递，而商品购买数量是当前函数业务逻辑实打实依赖的核心入参，应该直接作为普通函数参数显示传入就你，如果把它塞进context里的话，它不仅会隐藏函数的真实依赖，还丧失了编译器的类型检查数据库连接池则属于服务全局共享生命周期，贯穿整个进程的基础设施依赖，应当在初始化时通过结构体字段依赖。注入保存在responsory或service对象里。
因为service结构体是全局长期存活啊，并被成百上千个并发请求复用的。一个ctx严格绑定的是某一次具体请求的到超时倒计时啊，取消状态和请求元数据，比如说request ID，如果把请求ctx存进service字段里面，不仅多个并发请求互相覆盖，字段会造成数据竞争和用户信息状态，而且只要那一次请求结束触发了cancel或超时，后续所有共用这个service的请求都会跟着直接报废失败，因此呃go的官方是要求context必须作为方法使用的第一个参数随请求传入生命周期就随请求结束而结束。
永久阻塞并触发死锁崩溃（fatal error: all goroutines are asleep - deadlock!）。原因在于主协程和后台 Worker 形成了典型的“循环等待”：主协程先执行了 wg.Wait()，死死等着后台协程跑完触发 defer wg.Done()；可后台协程此刻正堵在 <-ctx.Done() 这一行，死死等着主协程去调用 cancel() 关闭通道——由于主协程把 cancel() 放在了 wg.Wait() 后面，永远走不到那一行，最终两个协程双双睡死，被 Runtime 检测为全局死锁
cancel()  // 先发通知
wg.Wait() // 再等退出
fmt.Println("finished")
{{< go-context-cancel >}}
因为 cancel() 只是一个纯粹的“发通知开关”，它关闭 Done() 通道之后就会瞬间返回，根本不会等待任何 Worker 真正停止运行。Worker 收到信号后，可能还需要完成手头这轮循环、关闭本地资源（比如代码里的 ticker.Stop()）或者刷写日志才能走到 return，而且操作系统和 Go 调度器把被唤醒的 Worker 调度上 CPU 跑完收尾代码也需要时间——如果主协程刚调完 cancel() 就直接去关数据库连接或退出进程，Worker 极可能还没来得及收尾就被强行打断或报错
Context负责下达撤退指令，把取消信号或超时预算广播通知给所有的下游携程，而wait group负责清点撤退的结果，让主携程等在原地，直到所有收到信号的后台携程都真正完成社会工作并彻底退出之后再安全的释放公共资源或结束程序。
相比于只能傻傻的数人数连错误都要自己声明的普通的weak group，err group增加了四项工程能力，第一是免手动技术，每次都自动管理和启动技或者结束技术不会漏掉done，第二是自动收集程序错误g.wait会自动把组里出现的第一个非nil错误带出来返回，第三是错误自动联动取消配合err group with context能在在任意错误报错时，立刻取消派生出来的group ctx通知其他队友停下无效工作，第四是原发并深度限制调用g.set limit就能轻松把同一批任务的并发数卡死在n以内。
库存查询在第1秒返回非nil错误之后，err group内部第一时间会调用取消函数，把group ctx置为已取消状态并关闭group ctxdone，但价格查询并不一定会立刻停止，因为context本质上还是协作式取消价格查询能不能提前停下来取决于qu price内部有没有真正的去监听group ctxdone，比如把group ctx传给数据库或HTTP的客户端，如果支持取消的话，它就会很快的感知信号并提前报错退出。如果他内部根本没有理会group ctx，那他就会完全无视这个取消信号继续跑完。
G.wait不会在第1秒立立刻返回，因为err group严格遵守等所有已派出去的子携程全部退干净再收尾的原则，所以说哪怕库存查询在第1秒就报错，取消了group ctx g.wait依然会老老实实的等价格查询也返回之后才取消阻塞啊，避免子携程还在后台乱跑啊，读写共享变量，因此如果qu price内部不支持响应group ctx取消，那么尽管库存第1秒就失败了，整个g点。我一台设备价格查询硬生生拖到第5秒才会把错误给返回出来。
如果两个任务都成功的话，不能在wait返回之后继续使用group ctx发起新的htp请求，因为根据err group的设计规定，只要g.wait，一旦返回err group内部就会自动把group ctx取消掉啊，这是为了避免资源挂起泄露，如果在g.wait，后面顺手拿这个已报废的group ctx发新的HTTP请求的话，请求就会因为context conceleded直接失败。此刻必须换回呃我外面原本还有效的上游ctx或者说是基于上游ctx重新派生的子context。
可以直接在创建er group后调用g.set limit时设置上线之后循环你一次调用g.go投递是100个任务时，最多只会同时有10个go routine在活动运行，一旦跑满10个，后续的g.go就会调用，就会阻塞等待，直到前面有任务结束，弹出名额再放行下一个。
**ChatGPT 说：**
### 一、Context 第二讲费曼考核评分

本轮成绩：99/100 分。结合第一讲的 99 分，Context 专项最终成绩为 99/100 分。

本轮没有实质性的概念错误。你对 Context.Value 的查找方向、Key 的类型比较、WaitGroup 的等待机制以及 errgroup 的错误传播都理解得很准确。

仍然按照语音输入的实际语义评分，转写造成的术语拼写错误不扣分。

第二讲成绩
99 / 100
Context 最终成绩
99 / 100

Q1 Context.Value 链式查找

25/25

Q2 Key 冲突与使用规范

24/25

Q3 Context 与 WaitGroup

25/25

Q4 errgroup 后端应用

25/25

#### Q1 · Context.Value 链式查找：25/25

全部正确。

```text
Tom
Tom
Jerry
admin
<nil>
```


你已经准确掌握了三个核心知识点：

从当前 Context 沿父级链向上查找，找到第一个匹配的 Key 即返回。

标准派生 Context 的链式查找，最坏时间复杂度为 O(n)。

WithValue 创建新的派生 Context，不修改父级；同名 Key 只是遮蔽父级的值。

补充一个工程边界：你说的不可变子节点，指的是其保存的键值关联不会被 WithValue 原地修改，而不是 Value 所引用的业务对象一定不可变。

例如：

```go
p := &Product{Stock: 100}
ctx := context.WithValue(parent, productKey{}, p)
```


其他 Goroutine 如果同时修改 p.Stock，依然需要同步保护。

这个知识点在 Channel、RWMutex 和 sync.Map 中已经反复出现过，此处不扣分。

#### Q2 · Key 冲突与 Context 使用规范：24/25

三行输出全部正确。

```text
user-1001
order-2002
<nil>
```


你能够主动利用第一章学过的接口动态类型与动态值比较规则来解释这一现象，说明之前的 Interface 知识仍然掌握得不错。

数据传递方式也全部正确。

| 数据 | 推荐方式 |
| --- | --- |
| Request ID | Context.Value |
| 商品购买数量 | 显式函数参数 |
| 数据库连接池 | Service 或 Repository 的依赖字段 |





请求 Context


随请求作为函数参数传递

表达问题（-1）： Go 官方推荐 Context 作为函数的第一个参数，但这不是语言强制要求。

例如：

```go
func Search(query string, ctx context.Context) {
}
```


这段代码仍然可以通过编译，只是不符合常规 Go API 设计规范。

推荐写法是：

```go
func Search(ctx context.Context, query string) {
}
```


同样，不把 Context 保存到长期存在的共享 Service 中也是工程设计原则，而不是语法禁止。

以后面试时注意区分语言规则与最佳实践。

#### Q3 · Context 与 WaitGroup：25/25

全部正确，包括死锁原因与修复顺序。

错误时序

主协程 wg.Wait()
Worker 等待 ctx.Done()

双方互相等待，无法推进。

正确时序

cancel()
Worker 清理并 Done()
wg.Wait() 返回

你还主动提到了关闭数据库连接、停止 Timer 和日志刷写等资源清理工作。

这已经是 Graceful Shutdown（优雅关闭）的基本思想。

注意 WaitGroup 本质上仍然等待任务计数归零；只要按照本题约定在清理工作结束后执行 Done，就能保证后续资源释放的正确时序。

#### Q4 · errgroup 后端应用：25/25

五问全部正确。

尤其是下面三个容易混淆的问题，你没有答错。

问题


正确答案




| 一个任务报错，其他任务是否立刻结束？ | 不一定，需要支持协作式取消 |
| --- | --- |
| 一个任务报错，Wait 是否立即返回？ | 不一定，仍需等待全部已启动任务返回 |





所有任务成功后，groupCtx 是否仍有效？


不会，Wait 返回时也会取消它

假设库存查询在第 1 秒报错，价格查询完全不支持取消：

你的 SetLimit 回答也正确：它限制当前任务组的活动 Goroutine 数量，达到上限时，后续 g.Go() 可能阻塞。

只需要额外记住一个边界：errgroup 返回的是第一个非 nil 错误，而不是所有错误的集合。

本轮扣分汇总：

扣分类型


分数




| 概念错误 | 0 |
| --- | --- |
| 知识遗漏 | 0 |
| 表达问题 | 1 |


### 二、Context 专项正式结课
第六章 Context · 两讲等权平均
99 / 100

第一讲：基础与取消传播

99 分

第二讲：Value 与 errgroup

99 分

正式结课，不补考。

#### 2.1 薄弱点总结

Context 是目前你得分最高的 Go 专项。

两讲唯一扣分的地方分别是 WithCancel 的父级截止时间继承，以及 Context 使用规范与语言强制规则的区别。它们都属于保证边界问题，没有必要重新学习整章。

#### 2.2 面试前精简复习清单

Context 必会八题

0 / 8
Context 的三个作用与四个接口方法
WithCancel、WithTimeout、WithDeadline 的区别
父子取消传播与有效截止时间
为什么需要 defer cancel()
协作式取消与 Goroutine 泄漏
Context.Value 链式查找与自定义 Key
Context、WaitGroup、errgroup 的职责区别
errgroup 的错误传播、Wait、SetLimit 与派生 Context 生命周期

对于 Agent 开发实习，Context 尤其值得结合 LLM 调用超时、并行工具调用、检索任务取消，以及支付结果不确定性准备项目追问。

下面直接进入第七章。
