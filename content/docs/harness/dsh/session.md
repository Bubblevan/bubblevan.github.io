---
title: "DSH Session：Append-only Event Log 与 Projection"
weight: 2
---

## 日志是事实来源，messages 是读取视图

DSH 不把一个可变的 `messages[]` 当作唯一真相。Session 以有序的 `SessionEvent` 记录已发生的事实，模型历史、Transcript、UI 和恢复行为分别从事件投影得到。

```text
SessionEvent log (durable facts)
  ├─ deriveMessages() → Provider-compatible history
  ├─ session/event → UI / remote observers
  ├─ replay / fork / resume → restored Session
  └─ telemetry / query → diagnosis
```

常见 durable 事件包括 `turn/start`、`step/start`、`user/message`、`assistant/message`、`assistant/attempt`、`tool/call`、`tool/result` 和结束事件。Agent 运行中的 request、validation、status、stream chunk 等属于 live extension point；并非每个 UI delta 都应逐个写盘。

## 为什么 assistant attempt 与 message 要分开

`assistant/message` 表示一次已完成、能够成为后续模型历史的回答。`assistant/attempt` 保存失败、取消、重试或 stream error 的运行证据，但不会自动被塞回下一次模型上下文。这样既能解释“模型尝试过什么”，也不会把未完成的半截回答误认为已提交对话。

一个关键不变量是：**model-visible means logged**。任何可能影响后续模型推理的输入，都必须能从 event log 或显式注册的纯 projection 重建；仅存在 UI 内存里的隐藏状态，重启后就无法解释模型为什么这样回答。

## Projection 与持久化边界

- `deriveMessages()` 把事件折叠为当前 Provider 需要的 user/assistant/tool messages。
- Session projection 可注册纯变换，供在线 Agent 与 detached reader 使用相同定义。
- Persistence backend 管物理 JSONL framing、压缩、版本代次与独占写入；Session 层定义逻辑事件。
- Resume 会先取得写权限，再读取 event log；对于中断的末尾 Turn，Agent 层按规则补齐缺少的 tool error、`step/end` 和 `turn/end`。
- 迁移按相邻版本链完成；读取旧 Session 不应偷偷改写历史文件，写入时创建经过验证的新代次。

## 故障场景与实验

**故障**：进程在 Tool Call 已记录、结果尚未记录时退出。恢复时，不能静默地把该调用当成功；应看到 dangling call，并按照恢复策略记录未完成/失败结果。若结果里可能有外部副作用，重放前要检查世界状态。

**实验**：对一个 Session 连续发起带工具与不带工具的请求，保存日志快照；用 `deriveMessages()` 对照实际 Provider payload；再从旧 user message fork，确认共享父历史且后续两条分支互不覆盖。最后中断进程，观察恢复时产生的 closing events。

## 源码入口

- [`core/session`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/session)
- [`core/session-persistence`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/session/session-persistence)
- [`core/session-projection`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/session/session-projection)
- [Architecture: Session log](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)
