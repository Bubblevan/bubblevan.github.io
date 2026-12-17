---
title: "OpenClaw Runtime：一次 Prepared Turn 如何运行"
weight: 2
---

## Gateway accepted 与 Agent completed 是两个时点

从 Gateway RPC 开始，agent 请求校验参数、解析 Session 并立即返回 { runId, acceptedAt }；这只表示工作已被接纳，不代表模型已经开始或完成。后续 run 经 agentCommand → runEmbeddedAgent → selected runtime 执行，agent.wait 等待指定 run 的最终状态。

~~~
agent RPC → runId / accepted
  → resolve session + model/runtime policy
  → session controller reserves this session
  → global concurrency admission
  → prepare workspace / skills / context / transcript writer
  → build prompt → Agent Runtime
  → model stream ↔ tool calls/results
  → persist terminal messages/events
  → lifecycle end/error → channel delivery
~~~

## 为什么按 Session 串行？

同一个 Session 的多条消息共享 Transcript 与历史投影，同时写会导致旧 run 把过期 Context 写回新状态。Session controller 先按物理 Session identity 串行化 Turn，再进入全局容量队列。队列处理 steer、follow-up、collect、interrupt 等输入策略；嵌套 compaction 会借用当前已准入 Turn，避免等待自己结束造成死锁。

## Prepared Turn 做了什么？

Run 准备 workspace（sandbox 运行可重定向到隔离目录）、加载或复用 Skills snapshot、装配 bootstrap/context files，计算 System Prompt、model/tool limits 和 compaction 预算，再选择内置 OpenClaw Harness 或配置的其他 runtime。Runtime 负责实际 model loop；Gateway/runner 仍负责 Session lifecycle 与外部 channel。

运行期间，Gateway 订阅 Tool/Assistant/Lifecycle event 并转成 agent stream；工具写入 Transcript 时携带 expectedWriterRunId，同步事务检查 active writer claim，避免已被替换的旧 run 提交陈旧 transcript。

## Wait、timeout 与 cancellation

agent.wait 自己 timeout 通常只停止等待，不等于取消 Agent。Model attempt timeout、用户 Stop、Gateway shutdown 与工具 timeout 的语义不同：工具 timeout 可能处于“副作用结果未知”状态；模型 timeout 可触发配置中的 fallback；用户取消则停止整个 run。若使用 Codex 等 native runtime，对方可拥有自己的 stream deadline 与 terminal status。

## 源码与实验

- [Agent Loop docs](https://docs.openclaw.ai/concepts/agent-loop)
- [src/agents/embedded-agent-runner](https://github.com/openclaw/openclaw/tree/a6ee6a18a5d748a8ed8e395b63c4a5d2a6e02982/src/agents/embedded-agent-runner)
- [packages/agent-core](https://github.com/openclaw/openclaw/tree/a6ee6a18a5d748a8ed8e395b63c4a5d2a6e02982/packages/agent-core)

提交一个会运行较慢工具的任务，记录 accepted、session lane 入队、工具事件、最终 transcript commit 和 wait result。先让 waiter timeout，再单独检查 Agent 是否仍运行；随后用 Stop 取消，确认取消的 run 不再持有写权限或向渠道报告成功。
