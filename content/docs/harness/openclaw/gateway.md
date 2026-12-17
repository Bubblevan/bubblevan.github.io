---
title: "OpenClaw Gateway：从 Channel 到 Agent 的入口"
weight: 1
---

## Gateway 是常驻控制面

Gateway 是一个 host 上长驻的 daemon，集中持有已连接的消息渠道、路由、Session 控制和运行事件。Telegram、WhatsApp、Slack 等 Channel adapter 负责平台通信；CLI、Control UI、macOS app 和 Device Node 则通过 Gateway WebSocket API 接入。它们是不同类型的入口，不能简单说成“所有渠道都用 WebSocket”。

~~~
Chat channel adapter ── inbound message ──┐
Control client / Node ── authenticated WS ──┼─→ Gateway
                                            ├─ binding / sessionKey
                                            ├─ agent request
                                            └─ response / event / channel delivery
~~~

## 握手、配对与路由

WS 客户端第一帧必须是 connect；Gateway 校验 JSON Schema、认证与设备身份，返回 hello-ok。新 Device ID 一般要 Pairing Approval，通过后可获得后续连接使用的 device token。共享 secret auth 与身份头认证是不同的 ingress 配置，但所有连接都仍要经过相应的 Gateway policy。

入站消息被标准化后，通过 bindings（channel、account、peer 等匹配）映射到 agentId 和 sessionKey。**Binding 决定由哪个 Agent 收件；Session 决定此次运行带哪些历史。** 配错绑定可能不是“模型答错”，而是不同身份共享上下文或权限。

副作用 RPC（如 send、agent）使用 idempotency key 避免网络重试产生双发；event stream 不承诺无限 replay，客户端看到序号缺口时应重新拉状态。

## Device Node 与 Client

Node 也连接同一 Gateway WS，但声明 role: node、能力和 commands；Gateway 负责设备配对和权限后，将 camera、screen、location 等能力路由到具体节点。普通 Control Client 调用 Gateway control-plane method。二者共用传输，不共用身份能力。

## 失败路径与实验

- 首帧不合法、auth 错误：握手中断，不进入 Agent Loop。
- Device 未获批准：身份不等于已授权 Node。
- Binding 未命中：检查 account/peer 优先级与默认 Agent，而非重试模型。
- WS event 缺口：刷新 Gateway 状态；不假设 event queue 会自动补齐。
- 回包 timeout：若 Agent RPC 已 accepted，先查 run/session 状态再发第二次副作用请求。

在本地 Gateway 建一个测试 Agent 和受控 channel account；分别验证已配对/未配对客户端、binding 命中/未命中和重复 request id。记录 runId、sessionKey 与最终 delivery receipt。

## 源码与参考

- [Gateway Architecture](https://docs.openclaw.ai/concepts/architecture)
- [Gateway Protocol](https://docs.openclaw.ai/gateway/protocol)
- [src/gateway](https://github.com/openclaw/openclaw/tree/a6ee6a18a5d748a8ed8e395b63c4a5d2a6e02982/src/gateway)
- [src/channels](https://github.com/openclaw/openclaw/tree/a6ee6a18a5d748a8ed8e395b63c4a5d2a6e02982/src/channels)
- [OpenClaw Architecture Deep Dive](https://www.heyuan110.com/posts/ai/2026-02-14-openclaw-architecture-deep-dive/)
