---
title: "DSH Workflow：编排引擎不等于 Multi-Agent"
weight: 9
---

## Workflow 把什么变成 durable？

Agent 是模型驱动的执行者；Workflow 是由宿主定义的步骤、转移条件与恢复策略。Workflow Engine 可以在 worker thread 中运行长流程，配套模型可见 Tool 只是“启动、查询或等待流程”的接口。Ralph 类循环则是在明确终止条件下重复任务的策略，不等同于派生子 Agent。

```text
Workflow definition
  → durable workflow instance / state
  → worker thread executes step
  → Agent Tool starts or observes it
  → event/result returns to session
```

Workflow 的每一步由代码图控制，执行顺序并不依赖模型每次重新规划；Multi-Agent 则是多个拥有独立 Session/Loop 的模型运行。一个 Workflow 可以调用 Agent，一个 Agent 可以启动 Workflow，二者是可组合关系。

## 选择合适的抽象

- 固定步骤、重试语义和审计要求强：Workflow。
- 任务目标固定但执行路径需要模型选择工具：Agent Turn。
- 可独立并行、需要不同 Context/Policy 的子任务：Child Agent。
- 需要调用已有外部 Coding Harness：ACP/External Runtime。

避免把“自动化很多”直接翻译成“多 Agent”。如果一个流程可以用普通状态机可靠表达，让模型决定每个转移只会增加不必要的概率性。

## 故障与实验

Workflow worker 可以在模型 Turn 结束后继续运行，所以需要持久化工作状态、重试次数、取消与结果投递；只把启动 Tool Call 写进 Session 并不能恢复 Workflow。测试 kill/restart 在每个 step 之间发生时是否能从持久化状态继续，以及重复启动是否会创建双份副作用。

## 源码入口

- [Workflow packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/workflow)
- [Agent Tool/Workflow integration](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/tools)
- [Architecture: capability and extension map](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)
