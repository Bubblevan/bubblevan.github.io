---
title: "OpenClaw Multi-Agent：Routing、Child Agent 与 External Runtime"
weight: 8
---

## 三种“多 Agent”不是同一个机制

1. **Multi-agent Routing**：一个 Gateway 中配置多个独立 Agent；Binding 把 Channel/Account/Peer 路由到某个 Agent。
2. **Child Agent / subagent**：一个运行中的 Agent 通过工具委派后台子任务，存在 parent-child 运行关系。
3. **External Runtime**：把同一类任务交给 Codex、Claude Code 或 ACP/acpx；外部 Harness 可能拥有自己的 Thread、Loop 和工具。

## 每个 Agent 的隔离对象

Agent 可以有自己的 Workspace、agentDir、model registry/auth profiles 和 SQLite Session store。Workspace 是默认 cwd 和上下文文件来源，**不是 hard sandbox**；绝对路径仍可访问当前进程有权限的其他位置，除非启用 Sandbox。某些 Plugin storage 是共享的，不会因为新增 Agent 自动分开。

Binding 的优先顺序决定消息落到哪个 Agent；相同 Channel 下可以按 account 或 peer 区分。群组的 allowlist/mention gate 是额外入口控制，不要仅靠不同 system prompt 代替身份隔离。

## 委派边界

Parent Agent 得到 Child 的状态/结果，不意味着共享 transcript 或自动事务化 side effects。Child 超时、Parent 被取消、消息发往别的对话、Subagent tool policy 都有独立语义。External Runtime 则还要检查它能否使用 OpenClaw dynamic tools、context engine hooks、session memory、compaction 和 delivery contract。

## 实验与源码

- [Multi-agent routing](https://docs.openclaw.ai/concepts/multi-agent)
- [Sub-agents](https://docs.openclaw.ai/tools/subagents)
- [Agent runtimes](https://docs.openclaw.ai/concepts/agent-runtimes)
- [src/agents](https://github.com/openclaw/openclaw/tree/a6ee6a18a5d748a8ed8e395b63c4a5d2a6e02982/src/agents)

创建 research 与 personal 两个测试 Agent，分别绑定不同 Channel/Peer；确认 Workspace、agentDir、session DB 与可用 Tools。再让一个 Parent spawn Child 并分别测试 Child 完成、timeout 与 Parent stop，最后通过 ACP 调用一个外部 harness，比较 transcript 谁拥有。
