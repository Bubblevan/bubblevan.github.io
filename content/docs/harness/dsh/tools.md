---
title: "DSH Tools：Scoped Registry 与 Guarded Execution"
weight: 3
---

## Tool Call 是提议，不是执行授权

模型只能在本 Step 被准许的工具 schema 中提出调用。Harness 再验证参数、检查当前 agent/session 的 capability scope，并通过受控流水线执行；结果被记录后才成为下一次推理的 observation。

```text
LLM ToolCall
  → schema / registry lookup
  → tools/pre-execute (waterfall)
  → approval + policy
  → tools/execute (provider)
  → tools/post-execute (waterfall)
  → tool/result event
  → next Step
```

`pre-execute` 和 `post-execute` 是 waterfall：插件可以在调用 `next()` 前校验或拒绝，也可以在之后包装结果。Policy 与执行 provider 不应混在每个工具函数里，否则部署到远端 Sandbox 时就要复制所有工具实现。

## Scope 与并行

DSH 的 Tool Registry 可以按 Agent scope 组装，不同子 Agent 不必继承相同的工具集合。模型看到的 schema 只是可调用能力的目录，实际执行还要再次检查注册状态与 policy；不能把“schema 没显示”当作授权的唯一防线。

并行 Tool Call 只有在工具的副作用互不冲突、取消语义明确时才安全。写同一文件、启动长期进程、发送消息或操作同一外部资源时，需要串行化或为调用建立幂等键。Tool 失败要生成明确结果/失败事件，让模型知道动作没有按期望完成；如果超时但结果未知，先检查外部状态，不要盲目自动重放。

## 例：替换 Shell 执行环境

模型侧 `bash` schema 与 Shell provider 分开。`dsh-tool-bash` 负责工具 contract、输入/输出和执行策略，`ctx.shell` 描述 Shell service，`ctx.subprocess` 承载进程启动，`ctx.sandbox` 决定进程能接触的资源。将 provider 换为远端隔离环境后，同一个上层工具仍可调用，不必让模型学另一套 Tool API。

## 最小实验

先挂一个只读 Tool，再挂一个会写文件的 Tool。用 `pre-execute` 监听器拒绝目标目录外的写入，确认拒绝在副作用发生前被记录；再通过 `post-execute` 附加耗时元数据，确认调用结果仍可被模型读取。最后切换为无对应 Tool scope 的子 Agent，验证它既看不到 schema，也无法通过直接构造名称绕过 registry。

## 源码入口

- [`core/tools`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/tools)
- [Tool-related packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages)
- [Shell packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/shell)
- [Architecture: tool pipeline](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)
