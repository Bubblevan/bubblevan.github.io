---
title: "OpenClaw Runtimes：谁真正拥有 Agent Loop？"
weight: 3
---

## Provider、Model、Runtime、Harness、Channel

| 概念 | 意义 | 示例 |
| --- | --- | --- |
| Provider | 认证、模型目录与 provider/model 命名 | anthropic、openai |
| Model | 一次 Agent Turn 选中的模型 | provider/model-id |
| Agent Runtime | 实际驱动 prepared model loop 的 backend | openclaw、codex、claude-cli |
| Harness | 实现某 Runtime 的具体程序 | OpenClaw embedded runner、Codex app-server |
| Channel | 对话进入和离开的表面 | Discord、Slack、Telegram |

Current OpenClaw 有两类 Runtime：**Embedded Harness** 在 OpenClaw prepared loop 内执行（内置 openclaw 或插件注册的 harness）；**CLI backend** 启动本地 CLI process（例如 Claude CLI），但保留标准 Provider/Model ref。ACP 是另一条外部控制面，不能和 native embedded Codex runtime 混称。

## Ownership 决定兼容性

| 能力 | Embedded OpenClaw | Native 外部 Harness |
| --- | --- | --- |
| Model loop / tool continuation | OpenClaw 控制 | 外部 runtime 可能控制 |
| 主 transcript | OpenClaw 持有 | 可能由外部 thread 持有并镜像 |
| OpenClaw dynamic tools | 可按默认支持 | 取决于 adapter 映射 |
| Hook / context lifecycle | OpenClaw runtime 全面管理 | 需要 compatibility contract |
| Compaction 数据 | OpenClaw context engine | 取决于外部 Harness 暴露什么 |

选 Runtime 前问清：谁拥有重试、terminal status、Thread history、Tool execution、Context Engine hook、cancellation 和 post-tool verification。若 harness 明确不支持某个 OpenClaw 表面，不能因为 Config 能启动就说“功能等价”。

## 模型路由与实验

某些 provider/model 会按有效 endpoint 和 request overrides 选 native runtime；openai/* 前缀本身不自动意味着 Codex。显式指定 Runtime 时，缺失 Plugin 或不兼容 route 应报错，不能静默丢失 Auth/Headers/timeout 参数后继续。

用同一消息分别走 openclaw embedded 与 native harness，比较实际模型调用者、Tool ownership、Session transcript、compaction 和 terminal receipt。检查 Status 中的 Provider/Model 与 Runtime 两栏，避免把“模型名”当成“谁运行这个 Agent”。

## 参考

- [Agent Runtimes](https://docs.openclaw.ai/concepts/agent-runtimes)
- [Agent Runtime Architecture](https://docs.openclaw.ai/agent-runtime-architecture)
- [Plugin source tree](https://github.com/openclaw/openclaw/tree/a6ee6a18a5d748a8ed8e395b63c4a5d2a6e02982/packages)
