---
title: "DSH Compaction：Projection、Spill 与 Durable History"
weight: 7
---

## 三种“变短”操作不是一回事

读 DSH 上下文代码时，把三种常被笼统称作 compact 的动作分开：

| 操作 | 目标 | durable log 是否被删改 |
| --- | --- | --- |
| Tool-result pruning | 减少历史 Tool 输出在后续请求中的占用 | 要查明被裁剪内容保存在何处、是否能按需取回 |
| Image offload | 减少图片 payload 对本轮 Context 的压力 | 明确 offload 引用、原图存储与失败时行为 |
| Conversation compaction | 以摘要或 projection 构造更短的后续模型历史 | 原始 Session Event 仍可供恢复与追溯 |

核心原则是压缩**模型读取视图**，而不是销毁用来重建它的 durable history。摘要也是一个有来源的状态变换，应该能追溯覆盖了哪些消息、留下哪些边界。

## 何时该做哪一种？

DSH 在固定源码中把 conversation compaction、image offload 和 tool-result pruning 拆成独立 packages；不要因为它们都能减少请求体积，就把它们当成同一种操作。针对某个具体结果，应先沿调用点追清：它是在模型请求 projection 中被剪短、转换成可取回引用，还是 durable event 本身就只保存变换后的数据。

对话跨很多 Steps 后才需要 session 级 compaction。只缩小图片/工具输出不能解决长期任务摘要；只做摘要也不能替代保护关键工具输出、审批和文件状态。

压缩失败时保留原始日志，不要提交半成品 projection。若摘要丢失当前目标、未完成的动作或文件/测试证据，应重新 compact 或从原始 history 建立 handoff；不要把“token 数下降”当成质量验收。

## 复现实验

用同一个长 Session 分别触发 tool-result pruning、图片 offload 与 conversation compaction。对比请求 payload 与 durable SessionEvent，确认每种机制分别改变了什么、是否存在恢复原始内容的引用；再让摘要 provider 返回错误，确认 Agent 保留已有 history 并暴露失败，而不是写出不可恢复的空 projection。

## 源码入口

- [Conversation compaction](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/compaction/compaction-basic)
- [Image offload](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/compaction/compaction-image-offload)
- [Tool-result pruner](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/compaction/compaction-tool-result-pruner)
- [Session projection](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/session/session-projection)
- [`core/agent-loop`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/agent-loop)
- [Architecture: session log and compaction](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)
