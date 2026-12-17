---
title: "Pi Tools：从 Tool Call 到 ToolResultMessage"
weight: 4
---

## Tool 是 Schema、Executor 与回写协议

模型响应中的 Tool Call 是结构化动作请求。Pi 将它映射到当前启用 Tool 的定义，验证参数，执行异步函数，收集 text/media content 与扩展 `details`，再构造 Tool Result 回填上下文。下一轮 inference 需要收到与 Tool Call 对应的结果。

```text
assistant toolCall(name, id, input)
  → tool definition lookup
  → schema validation
  → execute(..., signal, onUpdate, context)
  → ToolResultMessage(callId, content, details, error?)
  → append + event
```

内置 Coding Agent 工具通常覆盖 read、write、edit、bash；Extension 可以加自定义 Tool 或 override 同名工具。JSON Schema/TypeBox 是模型与宿主之间的数据 contract，`execute()` 仍要做语义验证；模型提供的路径、命令和文件名都是不可信输入。

## 执行失败与并发

Tool 抛错、参数无效、用户拒绝或 abort 都应产生能够解释的结果或终止状态，而不是静默吞掉。多项 Tool Call 可以按工具定义和当前执行策略并发或串行；有共享副作用的 Tool（例如写同一文件、更新一个 todo、启动持久 REPL）需要明确的顺序与幂等语义。

自定义 Tool 的更新回调是进度输出，不是最终 Tool Result；异步执行仍必须响应 AbortSignal，并避免在 agent 完成后继续持有 UI/Session 对象。

## 源码入口与实验

- [`pi-agent-core`](https://github.com/earendil-works/pi/tree/085c84e98e7f4c950f2be606466fff4f75d8fe7c/packages/agent)
- [`pi-coding-agent`](https://github.com/earendil-works/pi/tree/085c84e98e7f4c950f2be606466fff4f75d8fe7c/packages/coding-agent)
- [Extensions: Custom Tools](https://pi.dev/docs/latest/extensions#custom-tools)

写一个延迟 Tool，记录 `toolCallId`、参数校验、进度、最终结果、错误和 abort。确认响应仍能与原 assistant tool call 配对；再定义一个可并发与一个必须 sequential 的 Tool，验证注册 contract 是否完整表达并发语义。
