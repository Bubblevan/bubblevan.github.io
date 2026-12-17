---
title: "DSH Context：从 Session Projection 到 Immutable Model Request"
weight: 6
---

## 模型实际看到的是哪一个对象？

Session Event Log 不是模型请求本身。Loop 必须选择当前分支上的消息、投影持久化事件、组装 System Prompt 和 Tool Schemas，并应用当前 Step 允许的 runtime context，最后形成冻结的 Provider request。

```text
SessionEvent log
  → derive / projection
  → model-compatible messages
  + system prompt sections
  + admitted tool schemas
  + model selection / request controls
  → immutable request
```

`model-visible means logged` 为 Context 加了一条重要约束：从 `agent.inject()`、Workspace Instruction 或插件加入的内容，最终必须对应可重建的事件或注册的纯 Projection。否则日志虽能恢复对话，却不能解释一次真实请求。

## Prompt 与能力协同

System Prompt 由 `dsh-system-prompt` 的 sections 和已注册的指令提供者构成；Tool Registry 的 schema 进入同一轮请求。权限收紧必须同时影响实际执行与模型可见 schema，但 schema 过滤只是降低误用机会，不是授权边界。

Loop 在请求开始时快照模型选择。Provider 的 `prepareCall()` 可能声明对 system 更新、工具或消息格式的能力；只有绑定后的能力才决定 Prompt 如何 reconcile。请求冻结后，流式阶段不能再改变这次 request 的 messages/tool set。

Prefix cache 的效果依赖稳定前缀：固定 system sections、Tool 顺序和历史格式有利于复用；每次都把时间戳、随机排序或环境噪声插到前缀会让 cache 失效。把 cache 视为 Provider/request stability 的性能属性，不应改变日志语义。

## 实验与源码入口

- [`core/system-prompt`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/system-prompt)
- [`llm/llm`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/llm/llm)
- [`core/agent-loop`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/agent-loop)
- [Architecture: prompt assembly and immutable requests](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)

记录一次请求的 System Prompt hash、Message IDs、Tool schema names 与实际 Provider payload。分别注入 Workspace 指令和 `agent.inject()`，验证哪一条进入本次请求、何时进入日志；然后从 SessionEvent 重新投影 payload，并检查语义等价。不要在日志里暴露 API key 或未脱敏私密信息。
