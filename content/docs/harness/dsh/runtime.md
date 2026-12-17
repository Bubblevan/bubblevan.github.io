---
title: "DSH Runtime：Turn、Step 与 Agent Loop"
weight: 1
---

## 一次输入运行到哪里才算结束？

DSH 把运行明确分成 **Turn** 与 **Step**：Step 是一次模型请求以及该请求产生的工具调用和工具结果；Turn 是从输入被领取到所有后续工作完成的整体，可包含 0 个或多个 Step。模型没有提出工具时，Turn 也可以只有一次 Step；请求被拒绝或空输入，则可能没有 Step。

```text
turn/start
  claim Inbox input
  snapshot model selection
  assemble prompt sections + admitted tool schemas
  agent/pre-step → accept / rewrite / reject
  step/start
  prepareCall → reconcile system + user history
  freeze immutable request → llm/stream
  assistant/message 或 assistant/attempt
  tool/call → guarded execution → tool/result
  step/end
  有待办输入/工具结果 → 下一 Step
agent/turn-stopping
turn/end
```

## 执行链与状态提交顺序

1. **Inbox claim**：Loop 领取下一条输入，可连同一条排队消息一起消费；未领取消息不应提前成为模型历史。
2. **快照路由**：`AssembleContext.modelSelection` 在组装前固定 Provider、Model 与推理设置；重试仍使用同一选择，避免一条 Turn 中悄然换模型。
3. **预处理**：`agent/pre-step` 是 waterfall；监听器必须调用 `next()` 才继续。它可以重写已领取输入或拒绝 Step。首个输入被拒绝/改为空时，Loop 关闭 Turn，不制造虚假的模型调用。
4. **绑定请求能力**：Loop 在提交 system/user 消息前执行 `prepareCall()`。如果请求准备或取消失败，未提交的用户输入不会进入日志。随后按已绑定调用的能力修整 System Prompt，并冻结模型历史。
5. **Inference**：请求以 immutable request 送入 Adapter。流式 delta 是 live event；结束后才把完整 `assistant/message` 或失败 `assistant/attempt` 作为已提交事实记录。
6. **Tools**：一条 Assistant Message 可带多个 Tool Call；每个调用通过工具流水线，结果持久化后才决定是否继续下一个 Step。
7. **收尾**：`agent/turn-stopping` 是 serial event，不是 waterfall。Turn 关闭前处理未完成工具、取消和错误，并释放 session ownership。

## retry、abort 与失败

重试不重新 claim 输入，也不重跑 `agent/pre-step`；Loop 复用已组装的会话边界，刷新允许运行时更新的事实，然后构造下一次请求。工具超时和取消不能当成普通模型重试：若副作用是否发生不明，重复工具可能造成二次写入。挂起进程恢复时，Loop 根据已提交日志补齐受支持的 interrupted-turn 关闭事件，而不是假设模型调用已经成功。

## 读源码与复现实验

核心入口：[agent-loop package](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/agent-loop)，重点追 `index.ts`、`agent.ts`、`inbox.ts`、`assistant-stream.ts`、`tool-calls.ts` 与 `runtime-context.ts`；协议总图见 [Architecture / Turn flow](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)。

用同一个 profile 做两次实验：A 输入只要求解释文件；B 输入要求先读取文件再运行命令。检查 Session Event 时间线与 live stream：A 应只有一个模型 Step；B 应能看到工具调用、结果与后续 Step。再在流中取消请求，确认没有半条 assistant message 伪装成最终答案，而失败 attempt 与 Turn end 仍可追踪。

面试时把重点放在“提交边界”：claim、request preparation、持久化和 side effect 各自何时发生？这比只背 `LLM → Tool → LLM` 更能说明生产 Loop 的正确性。

## 参考

- [DSH Architecture](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)
- [DSH Agent Loop source](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/agent-loop)
- [Inside DeepSeek Harness (Habr)](https://habr.com/en/articles/1070958/)
