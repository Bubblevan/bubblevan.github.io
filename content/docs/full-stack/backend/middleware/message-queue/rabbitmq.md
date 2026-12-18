---
title: "RabbitMQ 路由与可靠投递（更新中）"
weight: 3
description: "RabbitMQ Exchange/Queue/Binding/RoutingKey 路由机制、四种交换机交互演示、以及 Publisher Confirm/Return、持久化与 Consumer ACK 可靠投递四道关卡（暂未完结）。"
mq_widgets: true
---

# RabbitMQ 专项学习记录（未完结 · 更新至第二课）

> 注：本专题目前记录至 RabbitMQ 第二课（消息可靠投递的四道关卡），后续 TTL / DLX / Prefetch 等内容待补充。

## 二、RabbitMQ 第一课：从零理解它的消息路由

教材：《小林 Coding 消息队列面试题》第 42～45 页（RabbitMQ 的 AMQP、核心组件与交换机类型）

我们先不学 ACK、TTL、死信队列和仲裁队列。

今天第一课只解决一个问题：

**Kafka 和 RocketMQ 已经能发送消息了，为什么 RabbitMQ 还要在 Producer 和 Queue 之间增加一个 Exchange？**

### 1. 先从你熟悉的订单支付业务开始

假设用户支付成功后，需要三个服务执行任务：

- 积分服务：增加 100 积分。
- 仓库服务：安排发货。
- 通知服务：发送支付成功通知。

你在 RocketMQ 中已经学过：可以创建不同 Consumer Group，让不同组独立消费同一个 Topic。

RabbitMQ 也要实现一条业务事件通知多个服务，但它的典型做法有所不同。

RabbitMQ AMQP 0-9-1 的消息流转

**Producer：订单服务**

发布 order.paid 消息

**Exchange：交换机**

根据路由规则决定发给哪些 Queue

Binding

Binding

Binding

points.queue

积分服务

warehouse.queue

仓库服务

notify.queue

通知服务
这里假设 Exchange 配置为 Fanout，三条 Queue 均绑定了它，因此每条队列都会收到相应消息。
这是 RabbitMQ 最经典的消息路径：

**Producer → Exchange → Queue → Consumer**

接下来理解它为什么需要四个新概念。

### 2. Exchange、Queue、Binding、RoutingKey 分别是什么？

我们仍然用快递公司的例子来理解。

| 概念 | 快递类比 | 实际职责 |
| --- | --- | --- |
| Exchange | 快递分拣中心 | 按路由规则转发消息 |
| Queue | 存放包裹的待领取货架 | 保存消息并向消费者投递 |
| Binding | 分拣中心与货架之间的配送规则 | 建立 Exchange 与 Queue 的路由关系 |
| RoutingKey | 包裹上的配送标签 | Producer 发布消息时携带的路由信息 |

这里最重要的是：

**Exchange 一般不负责像 Queue 那样保存等待消费的消息。它的核心工作是路由。**

因此 RabbitMQ 不只是“Producer 往队列里放消息”，而是 Producer 先将消息发布给 Exchange，再由 Exchange 根据 Binding 规则选择目标 Queue。

#### 举一个更具体的例子

我们创建一个 Direct Exchange：

`order.exchange`

绑定关系如下：

**order.exchange**

Direct Exchange

Binding Key: order.paid

points.queue

Binding Key: order.created

audit.queue

现在 Producer 发布消息：
```python
exchange = "order.exchange"
routing_key = "order.paid"
message = {"order_id": 1001, "status": "PAID"}
```

因为路由键 `order.paid` 与积分队列绑定时使用的 Key 匹配，消息便进入 `points.queue`。

而 `audit.queue` 绑定的是 `order.created`，所以不会因为这条 `order.paid` 消息而收到它。

有一个细节要分清：

**RoutingKey 属于发布消息时提供的路由信息；Binding 是 Exchange 与 Queue 之间配置的关系。** 在 Direct Exchange 中，通常使用 Binding Key 与 RoutingKey 做精确匹配。

## 三、RabbitMQ 的四种交换机

{{< mq-exchange >}}

这部分对应 PDF 第 43～44 页，是 RabbitMQ 与 Kafka、RocketMQ 在入门时最值得重点区分的能力。

**Direct Exchange：精确匹配**

RoutingKey 与 Binding Key 精确匹配时，消息会被路由到对应队列。

例如 `order.paid` 匹配 `order.paid`，不匹配 `order.created`。

注意：如果多个 Queue 绑定同一个 Key，Direct 也能将消息路由到多个 Queue，不是只能一对一。

**Fanout Exchange：广播到绑定的队列**

不考虑 RoutingKey，消息会路由到所有绑定了该 Exchange 的 Queue。

例如订单支付成功，积分、仓库和通知三个队列都需要收到事件。

它广播的是**绑定的 Queue**，并不是直接让每一个 Consumer 实例都收到一份。

**Topic Exchange：通配符匹配**

RoutingKey 以点号划分词段，支持两种通配符：

`*` 匹配恰好一个词段，`#` 匹配零个或多个词段。

例如 `order.*` 可以匹配 `order.paid`，但不能匹配 `order.paid.success`；而 `order.#` 可以匹配两者。

**Headers Exchange：根据消息头匹配**

不主要依赖 RoutingKey，而是根据消息 Headers 中的键值对选择队列。

例如要求消息头同时满足 `region=CN` 和 `tier=VIP`。可以通过 `x-match=all` 或 `x-match=any` 等规则控制匹配方式。

PDF 将 Direct、Fanout、Topic 和 Headers 列为四种核心交换机，前三种更常见。

### 四种路由方式快速对照

交互演示：发送一条消息，哪些队列会收到？

Producer 发送

RoutingKey = order.paid.success

**Topic**** Exchange**

Queue 1

order.*

未收到

Queue 2

order.#

收到

Queue 3

order.paid.*

收到

order.* 不能匹配三个词段，order.# 和 order.paid.* 可以匹配。

这一部分最容易犯的错误，就是把 RabbitMQ 的 **Topic Exchange** 和 Kafka 的 **Topic** 当成同一个概念。

Kafka 的 Topic 是一种消息分类，下面划分多个 Partition。

RabbitMQ 的 Topic Exchange 则是一种消息路由器，它根据 RoutingKey 的通配符匹配规则决定把消息发往哪些 Queue。

它们名字相似，但概念层次不一样。

## 四、还有两个很容易混淆的问题

### 1. RabbitMQ 的一条消息为什么可以让多个业务服务消费？

假设 `order.events` 是 Fanout Exchange，绑定了：

`points.queue` 和 `warehouse.queue`

这两条队列会各自接收对应消息。

但如果 `points.queue` 后面部署了 C1、C2 两个积分消费者呢？

**在 RabbitMQ 典型的竞争消费模式下，一次消息投递由其中一个消费者处理，而不是 C1、C2 各加一次积分。**

所以这里需要区分：

| 情况 | 消费效果 |
| --- | --- |
| 一个 Exchange 绑定两个 Queue | 两条队列各自收到一份路由结果 |
| 一个 Queue 后面接两个竞争消费者 | 消费者分担该队列的消息 |

这和你之前学习的 Kafka Consumer Group 有相似的业务效果，但底层组织方式不同。

### 2. AMQP 和 RabbitMQ 是什么关系？

AMQP 是消息通信协议，RabbitMQ 是支持相关协议的消息中间件实现。

你现在学习的 Exchange、Queue、Binding、RoutingKey，主要属于 RabbitMQ 常见的 **AMQP 0-9-1 模型**，不能认为 AMQP 的所有版本都采用完全相同的路由模型。

此外，你后面还会遇到 Connection 和 Channel：

Connection 是客户端和 RabbitMQ 之间的 TCP 连接；Channel 是在连接上创建的轻量级通信信道，减少频繁创建 TCP 连接的成本。

这两个概念先认识名字即可，下一课讲发送确认时再深入。

## 五、RabbitMQ 第一轮费曼测试

这轮只考我们刚才讲过的架构和路由，不会提前考尚未介绍的 ACK、TTL、死信、prefetch、仲裁队列。

**RabbitMQ 第一轮 · 费曼考核**

第 4 / 4 题

Q4 · 队列与消费者
一个 Fanout Exchange 绑定 points.queue 和 warehouse.queue。points.queue 又连接了两个消费者 C1 和 C2。订单支付成功事件会进入几条 Queue？积分服务 C1、C2 是否都要处理同一条消息？为什么？
下一课我们会解决一个你在 RocketMQ 和 Kafka 中已经反复遇到的问题：

**Producer 把消息交给 Broker，是否就意味着消费者一定能成功处理？**

在 RabbitMQ 中，这个问题会被拆成 Publisher Confirm、Return、消息持久化和消费者 ACK 等不同机制。我们仍然从故障场景推导，而不是直接背定义。

---

这轮可以通过，而且你对 RabbitMQ 路由机制的理解已经比较准确了。尤其是 Q2、Q3，你已经能够根据 Binding 规则推断一条消息最终进入哪些 Queue。

但 Q1 里有一个概念混淆：**RoutingKey 不是 Producer 到 Exchange 之间的连接；它是消息携带的路由信息。** 另外，RabbitMQ 消费者不一定主动拉取消息，常见的 `basic.consume` 是由 Broker 主动投递。

## 一、RabbitMQ 第一轮费曼测试批改

第一轮 · 架构与交换机路由

## 36 / 40
通过
| Q1 · 基础架构 | 8 / 10 |
| --- | --- |
| Q2 · Direct Exchange | 10 / 10 |
| Q3 · Topic Exchange | 9 / 10 |
| Q4 · Queue 与 Consumer | 9 / 10 |

### Q1：RabbitMQ 为什么需要 Exchange？8/10

你的整体链路完全正确：

`Producer → Exchange → Queue → Consumer`

而且你理解 Exchange 可以把同一条消息路由到一个或多个 Queue。这正是 RabbitMQ 相较于另外两种 MQ 很有辨识度的设计。

需要纠正三处。

**① Exchange 的核心目的是解耦消息发布与消息路由，不是因为它没有共享物理存储。**

Producer 只需要知道发给哪个 Exchange、使用什么 RoutingKey，不必在代码中决定最终由积分队列还是仓库队列接收。

后续修改绑定关系，就可以调整消息分发，而不一定要修改生产者。

**② RoutingKey 和 Binding 并不是两座桥。**

你可以这样区分：

| 概念 | 具体含义 |
| --- | --- |
| Exchange 名称 | Producer 指定向哪个交换机发布 |
| RoutingKey | Producer 随消息提供的路由标签 |
| Binding | Exchange 与 Queue 之间配置的路由关系 |
| Binding Key | Direct、Topic 等交换机用来匹配 RoutingKey 的规则 |

例如 Producer 发出：
```python
exchange = "order.exchange"
routing_key = "order.paid"
```

前者指定收件的 Exchange，后者帮助该 Exchange 判断消息应该进入哪些 Queue。

**③ RabbitMQ 的消费者不一定主动 Pull。**

你说消费者从 Queue 中“拉取”消息。在 `basic.get` 模式下可以这样理解，但常见的 `basic.consume` 是注册消费者，由 Broker 主动投递消息。

这与传统 RocketMQ PushConsumer 底层通常依靠客户端拉取的实现有所区别。

### Q2：Direct Exchange — 10/10

你判断 **Q1 和 Q3 收到，Q2 收不到**，完全正确。

因为 Direct Exchange 的匹配条件是 RoutingKey 与 Binding Key 精确相等。

这还证明了一件事：

**Direct 不意味着只能有一个目标队列。**

如果三个 Queue 都绑定了 `order.paid`，三个 Queue 就都可以收到对应消息。

### Q3：Topic Exchange — 9/10

你判断：

- Q1：`order.*` 不匹配 `order.paid.success`。
- Q2：`order.#` 可以匹配 `order.paid.success`。

全部正确。

仅纠正一个术语：这不是普通正则表达式匹配，而是 RabbitMQ Topic Exchange 自己的**词段通配符匹配**。

`*` 匹配恰好一个由点号分隔的词段，`#` 匹配零个或多个词段。

例如：

| Binding Key | order.paid | order.paid.success |
| --- | --- | --- |
| order.* | 匹配 | 不匹配 |
| order.# | 匹配 | 匹配 |
| order.*.success | 不匹配 | 匹配 |

### Q4：Fanout 与竞争消费 — 9/10

你回答得对：

Fanout Exchange 会把事件分别路由进 `points.queue` 和 `warehouse.queue`。

而积分队列有 C1、C2 两个消费者时，在常见的竞争消费模式下，**同一条队列消息的一次投递通常由其中一个消费者接收，而不是两人各处理一次。**

但我想补一个你下一课马上会用到的细节：

假设 C1 收到了消息，给用户增加积分，却在确认消费成功前宕机。

Broker 可能重新把这条消息投递给 C2。

所以：

**“同一时刻只分配给一个消费者处理”不等于“这条消息一生只会被处理一次”。**

重复投递与 ACK 机制有关。这就是我们下一课的核心。

### 两道针对性的理解追问

这两题先保留给第二轮考核，不需要现在单独补考。

**追问 A：** 如果 Producer 把消息发布给一个存在的 Exchange，但 RoutingKey 没有匹配任何 Binding，消息会发生什么？生产者会收到成功还是失败？

**追问 B：** 如果 C1 已经从 `points.queue` 收到了消息，更新 MySQL 成功后宕机，没有发送消费 ACK，C2 是否可能再次收到同一条消息？为什么？

这两题分别引出 Publisher Return 和 Consumer ACK。

## 二、RabbitMQ 第二课：消息可靠投递的四道关卡

对应教材：RabbitMQ 可靠性保障、Confirm/Return、消费者 ACK 与消息持久化章节。

### 1. 先理解：Producer 调用发送成功，就等于业务成功了吗？

假设还是订单支付成功后发放 100 积分。

订单服务向 RabbitMQ 发布：

`OrderPaid(orderId=1001)`

我们想要的最终结果是：

**积分服务的 MySQL 真正增加了 100 积分，而且重复投递时不会多加。**

但这中间可能发生四种故障：

**Producer：订单服务**

发布订单支付成功事件

① Broker 有没有接受发布？

**Exchange**

② 有没有匹配到业务队列？

**points.queue**

③ 消息有没有可靠保存？

**Consumer：积分服务**

④ MySQL 更新是否完成？

RabbitMQ 把这几个环节拆成不同机制。

| 机制 | 主要解决的问题 |
| --- | --- |
| Publisher Confirm | Broker 是否确认这次发布 |
| Publisher Return | 消息是否无法路由到目标队列 |
| 持久化 | Broker 重启后是否还能恢复消息与队列 |
| Consumer ACK | 消费者是否已经完成该次投递对应的处理 |

我们一个一个推导。

### 2. Publisher Confirm：Broker 收到了吗？

假设 Producer 发布消息 M1。

没有发送确认时，Producer 调用完发送方法，就不容易准确判断 Broker 是否真正处理了消息。

开启 Publisher Confirm 后，Broker 可以向 Producer 返回确认：

- **ACK**：这次发布已经按相应条件被 Broker 确认。
- **NACK**：Broker 未能成功完成这次发布的确认。

注意！Publisher Confirm 的 ACK **不是消费者的 ACK**。

例如 Broker 确认消息已经可靠地进入目标持久化队列，并不代表积分服务的 MySQL 已经完成更新。

还有一种情况：Producer 发送后超时，没有收到 Confirm。此时结果不确定，重发可能导致重复，因此需要发送记录和稳定的业务幂等键。

### 3. Publisher Return：Exchange 找不到 Queue 怎么办？

现在回到你第一轮学过的路由。

假设有一个 Direct Exchange：

`order.exchange`

只存在一条绑定：

`order.paid → points.queue`

结果 Producer 发布了：

```text
Exchange: order.exchange
RoutingKey: order.refunded
```

没有任何队列能匹配 `order.refunded`。

此时可能出现一个容易误判的情况：

**Broker 确实接受并处理了发布，但消息没有路由到任何业务队列。**

如果配置 `mandatory=true`，RabbitMQ 可以通过 `basic.return` 把不可路由的消息返回给 Producer。

你可能先收到 Return，再收到 Publisher Confirm 的 ACK。

因此：

两个确认关注的问题不一样

**Confirm ACK**

Broker 确认发布

不等于消费者成功处理

**Return**

消息未能路由到队列

需要检查 Binding、Key 等

这里讨论的是 AMQP 0-9-1 的普通发布路径；备用交换机等配置会影响不可路由消息的处理方式。

再补一个区别：

如果发布目标 Exchange **根本不存在**，通常产生 Channel 级别的协议错误，而不只是一个普通的不可路由 Return。

所以面试官问“有了 Confirm 还需要 Return 吗”，你应该回答：**需要，因为它们验证不同的事情。** 

### 4. 消息持久化：队列存在，不代表消息不会丢

假设现在消息已经正确路由到 `points.queue`。

但 Broker 突然重启。

队列和消息能不能恢复？

这里需要区分三个设置：

| 配置 | 意义 |
| --- | --- |
| Durable Exchange | 重启后保留交换机定义 |
| Durable Queue | 重启后保留队列定义 |
| Persistent Message | 请求将消息按持久化语义保存 |

在普通经典队列场景中，Producer 可以把消息设置成持久化消息，例如 AMQP 0-9-1 的 `delivery_mode=2`。

但只设置：
```python
queue_declare(queue="points.queue", durable=True)
```

并不等于每一条消息都持久化了。

你可以把它理解成：

**保住仓库的房间结构，不代表房间里的每一个包裹都已经可靠保存。**

对于重要业务消息，通常还要结合 Publisher Confirm。若需要抵抗单节点损坏，还应该评估 RabbitMQ 的 **Quorum Queue（仲裁队列）** 等副本方案。

部署多个 RabbitMQ 节点，也不等于每条经典队列的消息都自动复制到了所有节点。

这点和你学习 Kafka 副本、RocketMQ 主从时的可靠性思路是一致的。

### 5. Consumer ACK：处理完才能确认

假设积分消费者 C1 收到了消息 M1。

RabbitMQ 常见的手动确认处理顺序是：

**C1 收到 M1**

**执行 MySQL 本地事务**

积分流水插入 + 积分更新

**事务提交成功**

Consumer 发送 basic.ack

为什么不能一拿到消息就 ACK？

因为如果消息已经确认，但 MySQL 尚未更新，消费者突然宕机，Broker 就可能认为这次投递已经完成，不再为这次失败重新投递。

反过来，如果 MySQL 已经更新成功，C1 还没来得及 ACK 就宕机，RabbitMQ 会在相应连接或 Channel 关闭等情况下重新投递未确认消息。

C2 可能收到同一条消息。

因此仍然需要你在 RocketMQ 和 Kafka 里反复学过的**消费者业务幂等**。

#### 消费失败时，ACK、NACK、Reject 又有什么区别？

| 操作 | 含义 |
| --- | --- |
| basic.ack | 消费者确认这次投递已处理成功 |
| basic.nack | 消费者否定确认，可以指定是否重新入队，也支持批量处理 |
| basic.reject | 拒绝单条消息，也可以选择是否重新入队 |

尤其注意：

**不发送 ACK，不等于消息会立即重新入队。**

在手动确认模式下，消息通常先处于 Unacked 状态。连接或 Channel 关闭等情况可能触发重新投递。

如果明确知道业务处理失败，通常使用 NACK 或 Reject，并根据是否属于暂时性故障选择重入队或进入死信处理流程。

还有一个工程问题：如果数据库一直故障，简单设置 `requeue=true` 立即重新入队，可能造成消息反复快速投递。

因此可靠重试应设计间隔和上限，结合死信队列、告警及补偿。下一课我们会详细学 TTL、DLX 和 prefetch。

## 三、把 RabbitMQ 的可靠性串成一句面试回答

如果面试官问：

**RabbitMQ 怎样保证消息可靠投递？**

你现在可以沿着三个系统边界回答：

**生产者到 Broker：** 使用 Publisher Confirm 确认发布结果；通过 `mandatory=true` 配合 Return 等机制处理无法路由的消息；不确定结果要记录并补偿。

**Broker 存储：** 使用持久化拓扑、持久化消息，结合 Confirm；需要节点故障容灾时使用有合适副本保障的队列。

**Broker 到消费者：** 关闭自动确认，消费者完成数据库事务后再 ACK。失败时采用受控重试与死信机制，重复投递通过业务幂等处理。

但这整套机制仍然不能解决“订单已经提交 MySQL，但还没开始向 RabbitMQ 发送就宕机”的问题。此类跨系统发送缺口通常还需要 Transactional Outbox 等机制。

## 四、RabbitMQ 第二轮费曼测试

这次四道题，全部是刚刚讲过的内容。你可以用口语化的方式回答，不用死背协议命令。

**第二轮 · 可靠投递机制**

第 1 / 4 题

Q1 · Confirm 与 Return
Producer 向一个真实存在的 Direct Exchange 发布消息，但 RoutingKey 没有匹配任何 Queue。现在开启了 Publisher Confirm 和 mandatory=true。Producer 有没有可能收到 Confirm ACK？Return 又是用来说明什么的？
这一课真正要内化的不是三个英文单词，而是三个完全不同的确认对象：

**Confirm 确认发布，Return 报告路由失败，Consumer ACK 确认消费处理。**

把这三个责任边界分清楚，RabbitMQ 可靠投递就掌握了最重要的一半。
