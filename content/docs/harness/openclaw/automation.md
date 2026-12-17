---
title: "OpenClaw Automation：Scheduled Jobs、事件触发与 Persistent Agent"
weight: 10
---

## 先更新旧版 Heartbeat 心智模型

OpenClaw 的 Automation 是 Gateway 内置 scheduler：保存 Job、在计划时唤醒运行并按配置投递结果。**截至 2026-11 的官方文档，旧式周期 heartbeat monitoring 已迁移成普通可编辑 Automation Jobs**，有各自 schedule、policy、scratch、run history 和 delivery；旧博客里“heartbeat 特殊抑制 HEARTBEAT_OK、cron 驱动 heartbeat”不是当前通用语义。Gateway WS 的 health/presence heartbeat 是基础设施 keepalive，应另行理解。

~~~
Cron / schedule / event watcher / webhook / Gmail PubSub
                         ↓
                 Gateway Scheduler
                         ↓
       Main / current / isolated / custom session run
                         ↓
           Agent Runtime + tool policy
                         ↓
              channel / webhook / none
~~~

## 不同触发机制的边界

- **Scheduled Automation**：持久化时间计划；重启后由 Gateway 重新装载。可选 one-shot、recurring、isolated run 与 delivery。
- **Event-triggered automation**：当 source/condition 满足才安排工作，不是固定轮询。
- **Inbound webhook**：外部系统发请求触发 /hooks/wake 或 /hooks/agent，需独立验证身份与 payload。
- **Standing Intent**：记住“条件成立时应做什么”的意图/触发规则，与纯 Cron 不同。
- **Subagent / background task**：是某次已开始工作里的委派或异步执行，完成后走 Session continuation，不一定需要周期 scheduler。

当前 Automation Job 可设置 session target、payload、model、工具与交付；idleOnly、active hours 和 scratch 是 Job policy。Scratch 是私有上下文，不是 scheduler，也不应存放秘密。NO_REPLY / no_change 可抑制正常结果投递，执行错误仍需留在 job history。

## 可靠性问题

Schedule 是否触发、Agent 是否成功、结果是否送到 Channel 是三个不同结果。重试应有上限/幂等语义；投递失败不能伪装成模型失败。重复 Cron job 可能重复外部操作，所以使用 idempotency key 或读后写流程。升级旧 heartbeat 配置应先用 Doctor 转成 Automation，再核对运行历史和 delivery。

## 实验与来源

- [Automations](https://docs.openclaw.ai/automation/cron-jobs)
- [Heartbeat migration](https://docs.openclaw.ai/gateway/heartbeat)
- [Standing Intents](https://docs.openclaw.ai/concepts/standing-intents)
- [OpenClaw architecture walkthrough](https://www.heyuan110.com/posts/ai/2026-02-14-openclaw-architecture-deep-dive/)

创建只读的每日检查 Job，配置 isolated session、短 scratch 与 no_change；重启 Gateway 后检查下一次计划仍存在。再模拟 Agent error、delivery failure 与重复 webhook，分别确认 scheduler、run history、delivery receipt 的状态。
