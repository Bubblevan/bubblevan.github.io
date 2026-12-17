---
title: "Pi：从 Minimal Agent Loop 到 Agent Harness"
weight: 5
---

## 先问：什么才是 Harness 的最小核心？

Pi 是一个可扩展的终端 Agent Harness。它把核心抽象压在 Agent Loop、消息、工具、模型请求和 Session 上；交互 TUI、RPC、SDK、Skills、Prompt Templates、Extensions 与 Packages 则按需要叠加。这里的 minimal 不是“功能很少”，而是**核心 loop 不替用户内置过多 workflow 假设**。

```text
pi-ai                 Provider / Model / stream
    ↓
pi-agent-core          Agent state + tool cycle
    ↓
pi-coding-agent        Session / TUI / resources / controls
    ↓
TUI | print | JSON | RPC | SDK
```

它适合作为 Agent Runtime 的教材：把一条 user prompt 怎样成为 model request、tool call、tool result 和新一轮 inference 看清楚，再观察 Extension 如何增加计划模式、权限门、UI 或集成。

## 阅读路线

| 页面 | 要回答的问题 |
| --- | --- |
| [runtime](runtime/) | 一条 Prompt 如何穿过 Agent Loop？ |
| [state-machine](state-machine/) | 为什么 interactive harness 比 loop 多一层控制状态？ |
| [context-session](context-session/) | Session Tree、Active Branch 与 Provider Messages 有何区别？ |
| [tools](tools/) | Tool Call 如何变成真实操作和 ToolResult？ |
| [steering](steering/) | 执行中追加、排队或中断输入的差异是什么？ |
| [extensions](extensions/) | 哪些能力在 core 外扩展，哪些代码会直接运行？ |
| [providers](providers/) | `pi-ai` 如何把不同 Provider 接成统一接口？ |
| [protocol](protocol/) | TUI、RPC 与 SDK 怎样共享一个 Agent？ |
| [security](security/) | Project Trust 为什么不是 Sandbox？ |
| [evals](evals/) | 如何用可重复证据评估 Harness 修改？ |
| [oh-my-pi](oh-my-pi/) | Minimal Pi 遇到 IDE 与性能需求后会增加什么？ |

推荐先读 `runtime → state-machine → context-session → tools → steering`，再读扩展、协议与安全。

## 固定源码快照

主线固定研究官方仓库 [`earendil-works/pi`](https://github.com/earendil-works/pi)，不是第三方 Rust port。检查日期为 2026-11-07，commit [`085c84e`](https://github.com/earendil-works/pi/commit/085c84e98e7f4c950f2be606466fff4f75d8fe7c)。Pi monorepo 中 `pi-ai`、`pi-agent-core` 和 `pi-coding-agent` 是学习的主要层次；源码可能继续变化，实验前以当前 `pi --help` 和锁定的仓库版本为准。

官方入口：[How Pi Works](https://pi.dev/docs/latest/how-pi-works)、[Sessions and Context](https://pi.dev/docs/latest/sessions)、[Extensions](https://pi.dev/docs/latest/extensions)、[Security](https://pi.dev/docs/latest/security)。独立导读：[How Pi Works: Agent Architecture, Tools, TUI, and Skills](https://alejandro-ao.com/pi-architecture) 把主线讲得直观，行为细节以官方文档和固定源码为准。

## 和其他 Harness 的坐标

| 项目 | 学习价值 |
| --- | --- |
| Pi | 用较小 Loop 观察 Agent 必需状态 |
| Claude Code | 生产 Coding Harness 的长期运行、权限和任务完成验证 |
| DSH | Plugin-first 的 capability composition |
| OpenClaw | Gateway、Channel 和常驻 Agent Platform |
| Oh My Pi | fork 如何将 IDE、native tools、性能和 eval 加入核心 |
