---
title: "DeepSeek Harness：当 Agent Loop 本身也是 Plugin"
weight: 4
---

## 先建立正确的问题

DSH（DeepSeek Harness）不是一个新的模型，也不只是 DeepSeek API 的 CLI。它是一个建立在 Cordis 上的可组合 Agent Runtime：模型适配器、工具注册表、Session Log、Agent Loop、文件系统、Shell、Sandbox、Approval 和 UI 都可以通过 Plugin 装入、替换或卸载。

Pi 适合看“最小 loop 是什么”；Claude Code、Codex 适合看“生产 Coding Harness 怎样管理状态和权限”；DSH 的独特问题是：**如何把整个 Harness 表达成有生命周期、有依赖关系、可以按部署组合的 capability graph？**

```text
用户输入
  ↓
Profile + Bundle + Patch 组成 Plugin Tree
  ↓
Agent Loop claim 输入并建立 Step
  ↓
immutable model request ⇄ Tool pipeline
  ↓
SessionEvent / Attempt / live stream
  ↓
Profile 对应的 Web、headless、SDK 或 ACP Host
```

## 关键抽象

| 抽象 | 负责什么 | 不要混淆成什么 |
| --- | --- | --- |
| Cordis Plugin | 注册 Service、typed event 和可撤销 Effect | 一个静态 npm 插件清单 |
| Profile | 选择应用由哪些 Bundle 组成 | 一个模型配置文件 |
| Bundle | 分发代码与 Cordis 配置行 | 不可修改的二进制包 |
| Service seam | 定义、实现、消费同一能力 | 仅仅定义一个 TypeScript interface |
| SessionEvent | 已提交、可恢复的运行事实 | UI 临时事件 |
| Step / Turn | 一次模型请求及其工具；若干 Step 的整体输入处理 | 两种同义的“对话轮” |

## 建议阅读路线

先读 [runtime](runtime/)，再读 [session](session/) 和 [tools](tools/)；随后读 [composition](composition/)、[capability-seams](capability-seams/) 与 [context](context/)；最后看 [security](security/)、[subagents](subagents/)、[workflow](workflow/) 和 [observability](observability/)。

| 页面 | 要回答的问题 |
| --- | --- |
| [runtime](runtime/) | 一个输入如何成为 Turn、Step、模型调用和工具结果？ |
| [session](session/) | 哪些事实写入 append-only log，如何恢复模型历史？ |
| [tools](tools/) | 模型提出的 Tool Call 如何经过校验、策略、执行与回写？ |
| [composition](composition/) | Cordis、Profile、Bundle 和 Patch 怎样组出运行时？ |
| [capability-seams](capability-seams/) | 怎样替换 FS、Shell、Subprocess 或 Sandbox provider？ |
| [context](context/) | 日志投影如何变成模型收到的不可变请求？ |
| [compaction](compaction/) | 如何缩短模型历史而保留可恢复的原始事实？ |
| [subagents](subagents/) | Fork、Child Agent 与外部 Agent Runtime 有何区别？ |
| [workflow](workflow/) | Workflow Engine 为什么不等于多 Agent？ |
| [security](security/) | Approval、Credential、Policy 与 Sandbox 各自守住哪道边界？ |
| [extensions](extensions/) | Plugin 的热装载和卸载如何受控？ |
| [protocol](protocol/) | Web、SDK、Python 与 ACP 客户端如何使用同一个 Harness？ |
| [observability](observability/) | 如何从 attempt、event 和 trace 解释一次运行？ |

## 源码快照与导读

这组笔记固定在 DSH `master` 的 commit [`fcc0ad4`](https://github.com/deepseek-ai/deepseek-harness/commit/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159)，检查日期为 2026-11-07。该快照合并了 `0.2.2-rc.1`；项目仍在快速演进，阅读或试验时先确认源码版本。

官方 [Architecture 文档](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md) 是总索引。第三方导读可看 [Inside DeepSeek Harness: Cordis, Session Events, Tool Pipelines, and Permission Boundaries](https://habr.com/en/articles/1070958/)；它适合建立心智模型，具体行为以对应 commit 的源码为准。

项目文档标明 DSH 仍是开发预览，配置与 Plugin API 可能破坏兼容。学习时把「架构事实」「当前实现」「对未来的设计推断」分开记录，不要将某个版本的 Profile 或包名当成永久 API。
