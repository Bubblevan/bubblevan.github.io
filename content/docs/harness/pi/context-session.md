---
title: "Pi Context 与 Session：四种消息状态不相等"
weight: 3
---

## 存储、分支与请求是不同层

Pi 的 Session 是持久 JSONL 事件树。每个 entry 有自身 ID 和 parent ID；当前 entry 指向 active branch。切到旧节点不会删除其他分支，下一次请求只取当前分支路径，不把整棵树发给模型。

```text
JSONL session tree
  → active branch entries
  → context transforms / discovery
  → provider-compatible messages
  → actual model request
```

所以要区分：

1. **Session Entry**：长期保留的事实，包括消息、工具调用、Model change 和 compaction。
2. **Active branch**：当前选择的一条路径。
3. **Agent Context**：Core 正在使用的消息与状态。
4. **LLM Message**：转成特定 Provider schema 后发送的 payload。

四者可能内容重叠，但不是同一个对象。

## Branch、fork 与 clone

`/tree` 在同一个文件里切换分支；`/fork` 从较早 user message 创建新 Session；`/clone` 将 active branch 复制成新文件。原始 entries 保留，分支切换不会“重写历史”。某些入口会为离开的分支生成摘要并附在新分支上，但这仍是显式 Session 变化。

Compaction 会插入摘要 entry，后续请求使用摘要加最近消息；原始事件仍在 Session 文件里。它是在模型历史构造上的投影，不是删除 transcript。

## Context 文件不是 Memory DB

Base system prompt、项目上下文文件、Skills 描述、动态 Extension 内容、当前 user message 和工具结果可能通过不同路径加入请求。Skill 正文按需加载；Project Trust 决定是否加载受保护的项目资源，但普通 context file 仍可能影响模型。记录某句话“出现在 transcript”不一定足以证明它在每轮都进入模型。

## 实验与源

- [How Pi Works: Context](https://pi.dev/docs/latest/how-pi-works#context)
- [Sessions and Context](https://pi.dev/docs/latest/sessions)
- [Session Format](https://pi.dev/docs/latest/session-format)
- [`pi-coding-agent`](https://github.com/earendil-works/pi/tree/085c84e98e7f4c950f2be606466fff4f75d8fe7c/packages/coding-agent)

建立两条分支，在一边执行 Tool、另一边改 Prompt；导出 JSONL，分别计算 Session tree、active branch 与请求 messages。执行 `/compact` 后确认旧 entries 仍存在，但 active model history 变短。
