---
title: "DSH Observability：Attempt、Replay 与 Runtime Diagnostics"
weight: 13
---

## 观察结果应能解释状态转移

DSH 的可观测性不是把 prompt 全量打进日志。它需要区分：

- **Durable SessionEvent**：已发生、需要恢复/审计的事实。
- **Assistant Attempt**：失败、取消、重试或 stream error 的一次尝试。
- **Live Agent Event**：执行中的状态与 stream chunk，可让 UI 实时跟进。
- **Telemetry/Diagnostics**：耗时、错误分类和运行健康数据；不应默认泄漏敏感内容。

```text
Turn/Step/Tool durable events ──→ replay / session query
Attempt ───────────────────────→ explain failed inference
Live stream ───────────────────→ responsive UI
Telemetry ────────────────────→ metrics / diagnosis
```

一次 assistant stream 的 chunk 是暂态观察；完整 stream settlement 才提交 `assistant/message` 或 `assistant/attempt`。如果进程在 settlement 前崩溃，系统不能声称存在完整的可恢复回答。

## 建立诊断链

保留稳定的 Session ID、Turn/Step/Attempt ID 与 Tool Call ID，把请求阶段、Provider error、Approval wait、Tool duration、结果状态和 cancellation reason 关联起来。对敏感 request 内容进行最小化记录或脱敏；“可重建”不等于“必须记录 API key”。

遇到模型沉默，需分清它在等待 Provider、等待用户批准、等待 Tool，还是 Loop 已失去 progress。UI 的最后一条日志不是状态真相；用 Session Query 对照 active Agent/Turn ownership 和 durable event。

## 实验与源码入口

- [Session log packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/session)
- [Session telemetry](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/session/session-telemetry)
- [Architecture: live vs durable event domains](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)

为一个成功工具调用、一个拒绝调用和一次取消分别画事件时间线。要求从 log 回放出最终模型 history，并能在 attempt 上解释为何没有 assistant message；再检查输出是否包含凭据或不必要的文件内容。
