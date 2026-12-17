---
title: "OpenClaw：从 Gateway 到 Agent Runtime 的 Harness 架构"
weight: 1
---

## OpenClaw 的研究问题

OpenClaw 不只是 LLM → Tool → LLM 的 coding demo，而是一个长驻的 Agent Platform：它连接消息渠道、设备节点与 Web/CLI 客户端，按规则路由到 Agent Session，再准备 Context、调用可替换 Runtime，最后把运行结果持久化并送回来源渠道。

~~~
Channel / Client / Node
        ↓
Gateway：Auth · Pairing · Routing · Session · Scheduler
        ↓
Prepared Turn：Workspace · Skills · Context · Policy
        ↓
Agent Runtime：OpenClaw / Codex / ACP / plugin harness
        ↓
Model ↔ Tools / Nodes / External effects
        ↓
Transcript · Events · Delivery · Automation history
~~~

| 层 | 核心问题 |
| --- | --- |
| Gateway | 哪个入口发来消息？它是否获准？应该路由到哪个 Session？ |
| Agent / Session | 哪些工作空间、记忆和历史属于这一身份？ |
| Runtime / Harness | 谁拥有模型—工具循环、重试、取消和完成判定？ |
| Tool / Plugin | 能力怎样注册、过滤、授权、执行和清理？ |
| Automation | 用户没有实时发消息时，什么事件能再次唤醒 Agent？ |

Provider、Model、Runtime、Harness 和 Channel 是不同层；不要把 OpenAI provider、Codex runtime 和 Telegram channel 混成“Agent 类型”。

## 文章导航

| 页面 | 要回答的问题 |
| --- | --- |
| [gateway](gateway/) | 外部消息如何鉴权、路由、关联 Session 并返回？ |
| [runtime](runtime/) | 一个 Prepared Turn 怎样走过队列、模型、工具与持久化？ |
| [runtimes](runtimes/) | 哪个 Runtime 真正拥有 Agent Loop？ |
| [session-context](session-context/) | Session、Workspace、Prompt、Context Engine 如何分工？ |
| [tools](tools/) | Tool schema 如何变成受 policy 管控的实际能力？ |
| [skills-plugins](skills-plugins/) | Instruction、Tool、Hook 与 Plugin 各是什么？ |
| [memory](memory/) | Session 历史与长期 Markdown Memory 如何共同提供召回？ |
| [multi-agent](multi-agent/) | Agent 路由、Child Agent 和 External Runtime 有何区别？ |
| [security](security/) | Gateway 的信任边界、工具策略和 Sandbox 分别保护什么？ |
| [automation](automation/) | Scheduler 如何运行 Cron、Event-triggered jobs 和监控？ |

建议先读 gateway → runtime → runtimes → session-context → tools → security，再扩展到 Memory、多 Agent 与 Automation。

## 源码快照与导读

本组按 OpenClaw main commit [a6ee6a1](https://github.com/openclaw/openclaw/commit/a6ee6a18a5d748a8ed8e395b63c4a5d2a6e02982)（2026-11-07）固定源码。官方文档仍会滚动更新；重要结论尽量链接到 commit 下的代码，文档 URL 留作概念与运维入口。

官方总览：[Architecture](https://docs.openclaw.ai/concepts/architecture)、[Agent Loop](https://docs.openclaw.ai/concepts/agent-loop)、[Agent Runtimes](https://docs.openclaw.ai/concepts/agent-runtimes)、[Security](https://docs.openclaw.ai/gateway/security)。独立长文导读：[OpenClaw Architecture Deep Dive: How Automation Actually Works](https://www.heyuan110.com/posts/ai/2026-02-14-openclaw-architecture-deep-dive/) 对 Gateway、Skills、Nodes、Memory、Automation 给出了易读路线；它发表于更早版本，heartbeat 等具体机制需以当前官方文档为准。

## 版本提示

OpenClaw 的 Runtime、Plugin 与 Automation 面快速演进。读旧博客时先核对功能是否迁移：截至本快照，旧式 heartbeat monitoring 已转成普通 Automation Job；Gateway WebSocket 的 health/presence keepalive 则是另一回事。Provider 文档中的 Runtime 名称和配置形状也可能随 release 改动。
