---
title: "Pi State Machine：Agent Loop 之上的 Harness 控制平面"
weight: 2
---

## Loop 是执行器，Harness 是控制面

一个 Agent Loop 只知道当前 messages、model response 和 Tool Call；交互式 coding agent 还要回答：输入到来时当前 session 是否忙、用户是在 steer 当前任务还是排一个后续任务、重试是否进行中、Compaction 是否占用运行、切换 Session 时如何取消旧 run。

```text
user input
  → Harness queue / mode selection
  → active Agent operation
  → retry / compaction / tool wait
  → settled or abort
  → update editor and session state
```

这些状态不应全部塞到 `agent-loop`，否则核心执行循环会依赖 TUI、编辑器和 session picker。反过来，Harness 也不能自行重写底层工具语义；它负责调度、状态展示和继续条件。

## 终止状态要看对层

- Provider response 完成：一次 model response 结束。
- Tool Result 已写入：一个 tool cycle 完成，模型可能还要继续。
- `agent_end`：一段低层 Agent run 结束。
- `agent_settled`：当前操作以及自动重试/继续工作完成。
- RPC command 成功：命令被接受，不代表异步模型任务已完成。

RPC 客户端应持续消费 event，并按关联 id 匹配 command response；真正等待用户任务完成时关注 `agent_settled` 或封装好的 `promptAndWait()`。

## 并发、切换与取消

同一个 Agent Session 的输入有先后语义。Steering、follow-up 与 abort 不能被当作三个拼写不同的 prompt：它们对正在生成的消息、队列和正在执行的工具有不同效果。会话切换/退出还需要收尾活动工具和扩展资源，不能只让 UI 变 idle。

## 实验与源码入口

- [`pi-coding-agent`](https://github.com/earendil-works/pi/tree/085c84e98e7f4c950f2be606466fff4f75d8fe7c/packages/coding-agent)
- [RPC run lifecycle](https://pi.dev/docs/latest/rpc#run-lifecycle)
- [Sessions](https://pi.dev/docs/latest/sessions)

在 RPC 模式先监听事件，再提交 prompt；prompt response 返回 accepted 后，继续等 `agent_settled`。在任务活动时发送 steer 与 follow-up，比较两者何时进入模型上下文；再切换 Session，确认旧操作不会继续覆写新 Session 的展示。
