---
title: "OpenClaw Session 与 Context：从 Transcript 到 Prepared Turn"
weight: 4
---

## Session 是状态容器，Context 是单次请求投影

Session key 标识对话身份与历史；workspace 是这一 Agent 的默认工作目录和指令/记忆文件所在位置；模型 Context 是为某次 Prepared Turn 重新组装的有限视图。它通常包含 base system prompt、Bootstrap files、Skills 描述、当前 transcript、工具 schema、插件注入和本轮 override，但不等于整个 workspace 或整个数据库。

~~~
Agent identity + binding
  → sessionKey / transcript history
  → workspace / bootstrap / skills / memory / plugins
  → Context Engine assembly + tool policy
  → token budget + compaction
  → Runtime request payload
~~~

OpenClaw 的当前 session store 是 Agent 的持久历史（官方文档当前描述为 SQLite-backed history）；不要沿用旧博客把所有持久状态都说成 JSONL。文件型 Memory 是另一层：Session 记录具体运行轨迹，Memory 文件记录被挑选留下的跨 Session 知识。

## Prompt Assembly 的影响

Context Engine 可在 assemble、ingest、after-turn、compaction 等生命周期接入 Memory/插件逻辑。Skills snapshot 通常按需挑选描述进入 Prompt；Workspace bootstrap file 有大小预算，文件存在也不代表完整内容已注入。工具结果和外部渠道消息需区分可信/不可信来源，并在 Prompt 侧保留标记。

Compaction 会把旧历史压成摘要并保留近期边界；如有 pre-compaction memory flush，目的是在压缩前保存对长期有用的事实。它不会把所有 Session 内容永久搬进 MEMORY.md。

## 最小对照实验

对同一个 Agent 做三轮：新 Session、继续旧 Session、从另一个 workspace 新建 Agent。保存 sessionKey、Workspace files、Skills list、Context detail 与实际模型请求摘要。调整 bootstrap 文件超限阈值再观察 truncation；运行 compaction 后比较 Context 变化与底层 Session 记录。

## 源码与参考

- [Agent Loop: session and workspace preparation](https://docs.openclaw.ai/concepts/agent-loop)
- [System Prompt](https://docs.openclaw.ai/concepts/system-prompt)
- [Sessions](https://docs.openclaw.ai/concepts/session)
- [src/agents](https://github.com/openclaw/openclaw/tree/a6ee6a18a5d748a8ed8e395b63c4a5d2a6e02982/src/agents)
