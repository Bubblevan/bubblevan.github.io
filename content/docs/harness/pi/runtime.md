---
title: "Pi Runtime：一次 Agent Loop 如何完成"
weight: 1
---

## 一次 prompt 如何成为一条完整轨迹？

Pi 的 Agent Loop 是围绕 `Agent` 状态的异步循环：接收当前 Context 和模型设置，发起流式 inference，累计 Assistant Message；如果响应包含 Tool Call，就解析、验证并执行 Tool，将 `ToolResultMessage` 追加回 Context，再请求模型。没有待执行的 Tool Call 时，run 结束。

```text
Agent.prompt(user input)
  → append user message
  → transform context / convert to provider messages
  → pi-ai stream response
  → AssistantMessage (text / reasoning / tool calls)
  → execute registered tools
  → append ToolResultMessage(s)
  → next inference if tool calls remain
  → agent_end / settled
```

## Loop 与 Harness 两层

`pi-agent-core` 负责模型消息与工具循环；`pi-coding-agent` 的 interactive harness 负责 Session、输入队列、重试、Compaction、TUI、Extension、退出和用户 steering。RPC 文档区分 `agent_end`（一次低层 run 结束）与 `agent_settled`（Pi 不会自动继续的时点）：compaction、重试、overflow recovery、steering 或 follow-up 仍可能在两者间发生。

因此，loop 的“模型本轮回答结束”不等于用户的操作结束。UI 和集成若只等待 `agent_end`，可能在真正完成前就把交互标成 idle。

## 流式与状态

Pi 的流不是最终消息本身。流式增量更新用于 UI 响应；最终 Assistant Message 与 Tool Result 才成为会话轨迹。Tool Call 需要与对应结果配对，否则 Provider 兼容的下一轮上下文可能无效。取消应停止当前 run 并保留可理解的终止状态；Provider error、tool error 与用户 abort 应分别可见。

Context 进入 Provider 前可能经过转换：Session Entry 不是所有 Provider 都接受的同一种 message 格式；适配器需要保留 tool call/result 关联、图片内容、thinking 与能力差异。

## 源码与实验

- [`packages/agent`](https://github.com/earendil-works/pi/tree/085c84e98e7f4c950f2be606466fff4f75d8fe7c/packages/agent)：`agent-loop.ts`、`agent.ts`、`types.ts`
- [`packages/coding-agent`](https://github.com/earendil-works/pi/tree/085c84e98e7f4c950f2be606466fff4f75d8fe7c/packages/coding-agent)：interactive harness、session manager 与 run control
- [官方 How Pi Works](https://pi.dev/docs/latest/how-pi-works)
- [架构导读](https://alejandro-ao.com/pi-architecture)

用一个只读问题与一个会调用两个工具的问题比较 JSON event stream。记录 user message、assistant delta、tool call、tool result、下一次 inference 和最终 settled 的顺序；然后分别让 Provider 报错、让工具返回错误、在工具执行中 abort，确认失败类型不会混为一个“模型回答”。
