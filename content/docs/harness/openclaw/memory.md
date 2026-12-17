---
title: "OpenClaw Memory：Workspace 文件、检索与 Durable Recall"
weight: 7
---

## 没有被保存的内容，不会神秘地跨 Session 记住

OpenClaw 的长期 Memory 以可读 Markdown 为主，默认位于 Agent workspace。官方文档将记忆划分为不同用途：

| 文件/机制 | 职责 | 是否每轮自动注入 |
| --- | --- | --- |
| USER.md | 稳定用户偏好、沟通方式和个人上下文 | 通常作为小预算 bootstrap |
| MEMORY.md | 精简、编辑过的长期事实与决策 | Session 开始时注入（受大小预算限制） |
| memory/YYYY-MM-DD*.md | 当日记录、观察与中间材料 | 通常供检索，不把所有 daily notes 全塞进 Prompt |
| memory_search / memory_get | 找到并读取相关条目 | 按需检索 |
| Dreaming / consolidation | 从反复有用的短期材料筛选可提升的记忆 | 后台/定期流程，不等于模型任意改写历史 |

Session Transcript 记录“当时发生过什么”；Memory 写“未来还需要知道什么”。两者互补，不可互相替代。

## 一条可审阅的数据流

~~~
当前 Session / Daily note
  → 提取候选事实与来源
  → short-term recall / index
  → 检索时按相关性召回
  → 达到规则后 consolidation 到 MEMORY.md
  → 用户可读、纠错、版本控制
~~~

Compaction 前的 memory flush 给 Agent 一个机会把值得长期保存的信息写入 Daily note；它不保证模型一定挑选正确，也不应绕过正常 Workspace write policy。Dreaming/后台 consolidation 有分数、回忆频率、query diversity 和来源可信度等门槛；DREAMS.md 是可供人审阅的记录。

记忆有 provenance/taint：来自不可信或远端来源的文件不应自动升级为高可信事实。行动敏感记忆要写明适用条件、过期/解锁时点和权威来源；记忆能保留审批上下文，但不能替代权限系统。

## 实验与来源

- [Memory overview](https://docs.openclaw.ai/concepts/memory)
- [Memory architecture](https://docs.openclaw.ai/concepts/memory-architecture)
- [Memory search](https://docs.openclaw.ai/concepts/memory-search)
- [Memory provenance](https://docs.openclaw.ai/concepts/memory-provenance)

写一条明确的偏好、一条一次性观察和一条带权限边界的指令；观察分别进入哪个文件、是否自动进入 Prompt、检索结果是否展示来源。再执行 compaction 与 dreaming，将过期偏好标记 superseded，而不是留下互相冲突的两条 active memory。
