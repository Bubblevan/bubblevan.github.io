---
title: "Pi Steering：执行中的输入、Follow-up 与 Queue"
weight: 5
---

## 新消息有不同的时间语义

Pi 官方区分 **steering** 与 **follow-up**：Steering 输入在当前 assistant turn 后接入；Follow-up 等 Agent 完成 pending work 后再进入。Abort 会停止当前 run，并把排队输入交回编辑器。它们不是同一输入的三个 UI 标签，而是决定当前 Tool/Model 工作是否继续，以及何时建立下一次模型请求。

```text
run active
 ├─ steer      → current turn settles → consume steering input
 ├─ follow-up  → pending work complete → start next turn
 └─ abort      → stop current run → return queued text to editor
```

通过 queue control 重新排序输入，会改变用户意图的顺序；若消息表达“不要继续改这个文件”，应优先停止或 steering，而不是把它排到当前任务之后。

## UI、RPC 与 Session 的责任

TUI 提供交互模式；RPC 客户端发 `steer`、`follow_up` 或 `abort` command，并持续读取事件。RPC 的成功 response 仅表示命令处理完成或被接受，Agent 仍可能运行；客户端应按 run/session 状态等待 `agent_settled`。UI 收到 stream delta 不代表 durable message 已提交。

工具正在执行时，steering 的落点取决于工具/Agent 当前安全边界：Harness 不能保证撤销已经写入磁盘或发送出去的副作用。要取消这些动作，需要工具支持 AbortSignal/终止机制，再检查现实状态。

## 实验与参考

- [How Pi Works](https://pi.dev/docs/latest/how-pi-works)
- [RPC Mode](https://pi.dev/docs/latest/rpc#run-lifecycle)
- [RPC Commands](https://pi.dev/docs/latest/rpc-commands)

分别在模型生成、Tool 执行、两次 inference 之间发送 steer/follow-up/abort。画出每条消息进入 active branch 的时间，检查 abort 后编辑器收到什么；不要只依据 UI 提示“已发送”。
