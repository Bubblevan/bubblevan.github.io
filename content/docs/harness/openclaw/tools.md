---
title: "OpenClaw Tools：从 Capability 到 Turn-visible Tool"
weight: 5
---

## Model Tool schema 只是能力链的可见入口

Tool 可由 OpenClaw 内置 Runtime、Plugin、Channel、Node 或所选 External Runtime 提供。当前 Turn 会根据 Agent、Channel、Runtime 能力、policy 和配置筛选 schema；模型发出 call 后，执行端仍需验证身份、参数、权限、Approval、Sandbox 与副作用。

~~~
registered capability
  → agent / channel / runtime filtering
  → tool schema in prepared request
  → native tool call
  → before_tool_call / policy / approval
  → sandbox or node executor
  → output sanitization / persistence
  → tool result → next model step
~~~

OpenClaw 的动态工具（message、sessions、cron 等）不一定能被任意外部 harness 使用；Compatibility contract 要分别说明 dynamic tools 和 runtime-native tools。技能里提到一个命令，并不代表该 Agent 已获得相应权限；allow/deny tool list 管 capability，Skills 提供使用方法。

## 管控点

- Schema 约束模型参数结构；执行器还需验证真实资源与当前状态。
- Tool policy 决定某个 Agent 是否能看到/调用能力；per-agent allow/deny 可进一步缩小范围。
- Approval 决定人是否确认动作；Sandbox 决定动作能访问什么。
- Node command 需要 device pairing 和 Node-side 权限，不是 Gateway 收到 Tool Call 就可任意执行。
- Tool output 可能含外部网页/仓库文本，应当作为不可信内容传回模型。

## 失败与安全实验

对一个只读 Tool 和一个有副作用 Tool 测试 allow/deny、Approval、超时和取消。确认拒绝发生在副作用前；强制 timeout 后先检查目标状态，再决定是否重试。测试 Tool Schema 有效但资源权限不足的情况，确保错误回到 Agent 而不是静默成功。

## 来源

- [Tools overview](https://docs.openclaw.ai/tools)
- [Tool and agent permissions](https://docs.openclaw.ai/gateway/security/tool-permissions)
- [Agent Runtime compatibility contract](https://docs.openclaw.ai/concepts/agent-runtimes#compatibility-contract)
- [src/agents](https://github.com/openclaw/openclaw/tree/a6ee6a18a5d748a8ed8e395b63c4a5d2a6e02982/src/agents)
