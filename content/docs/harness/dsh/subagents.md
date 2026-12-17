---
title: "DSH Subagents：Spawn、Fork 与 Continuation"
weight: 8
---

## “多 Agent”至少有三种不同状态

1. **Forked Session**：从某个事件位置继承 history，创建独立分支；后续事件不会写回父 Session。
2. **Child Agent**：父 Agent 请求创建具有独立 ID、Session 和工具 scope 的 Agent，并可等待或继续它。
3. **External Runtime**：把任务交给 ACP/其他 Harness 进程；对方可能拥有自己的 Loop、上下文与工具语义。

这三类都可能表现为“委派”，但 ownership、history 和故障恢复不同。把它们混为一谈会让使用者误以为父模型能看到所有子工具调用，或子任务会自动与父 Session 事务一致。

## Fork 与 lineage

DSH Agent Registry 为创建/恢复 Agent 管理生命周期。Seed/Fork 可携带已有事件，并通过 `inheritedEventCount` 标识继承边界；父子关系需要记录 lineage，而不是从模型自然语言里的“我开了一个子 Agent”推断。Persistent child 还要考虑子 Agent 结束后如何再被继续、何时回收以及谁拥有其写句柄。

适合并行的任务应有明确输入、产物和收敛条件；共享 checkout 写同一文件时，应使用 worktree、锁或显式整合步骤。多模型并行不是数据隔离。

## 失败与恢复

Parent 取消不一定自动撤销已经提交的子 Agent side effect。父运行需要记录 spawn、join、timeout 和失败；子运行要能独立重试或恢复。外部 Runtime 崩溃时，Harness 只能根据 ACP/adapter 返回的生命周期与已同步 transcript 判断状态，不能假定工具未执行。

## 源码入口与实验

- [`core/agent`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/agent)
- [`core/agent-loop`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/agent-loop)
- [`subagent packages`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/subagent)
- [Architecture: agent registry and fork](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)

在 disposable repository 里生成一个有 seed 的 child Session，记录继承事件数；让 Child 与 Parent 修改不同文件，再取消 Parent、单独恢复 Child，观察哪些事实共享、哪些只在子 Session 中存在。
