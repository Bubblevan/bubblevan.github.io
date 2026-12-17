---
title: "DSH Protocol：SDK、API 与 ACP 边界"
weight: 12
---

## Client 变了，不代表 Harness Loop 变了

DSH 允许多个 Host/Client 连接相同的 Profile 能力，但入口与 loop ownership 要分开看：Web Profile 启动完整浏览器应用；headless Profile 执行一次命令；TypeScript SDK 与 Python SDK 连接 SDK profile；ACP Host 面向符合 Agent Client Protocol 的编辑器/自动化客户端。

```text
TS / Python / Editor / Web Client
        ↓ protocol or SDK
Host / RPC / ACP adapter
        ↓
Agent registry + Session persistence + Agent Loop
        ↓
Provider / Tools / Sandbox
```

Protocol 解决传输、类型、流事件和请求身份；SDK 是编程接口；ACP 是面向外部 Coding Agent Client 的交互契约。它们不应各自复制一个 Prompt→Tool→Model loop，否则取消、日志和 tool policy 会出现版本差异。

## 部署边界

Profile 把运行树带到具体场景：`sdk` 面向应用集成，`sdk-minimal` 给出最小显式 Service tree，`acp` 面向 ACP，`headless` 无需 Web Server。Python SDK 会启动同版本 runtime，而非把全部 TypeScript internals 直接重写一份；API/ACP adapter 仍需要清晰映射 Session、event 与 cancellation。

## 失败路径与实验

网络断开、RPC 超时或 Client 退出，不必然表示 Agent 已停止。检查协议中的 request/run id、stream terminal event 和 Session 状态。重复请求可能重复外部动作，side-effecting request 需要 idempotency 或结果查询。

启动 SDK 与 ACP profile，各执行一次带工具任务并从客户端取消；对照 Client 看到的事件和 durable Session Event。确认两个入口都把相同完成/取消事实交给同一个 Agent Loop。

## 源码入口

- [SDK packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/sdk)
- [ACP packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/acp)
- [App / Host packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages)
- [Official Architecture: profiles and application launch](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)
