---
title: "OpenClaw Security：Gateway Trust Boundary 与 Tool Sandbox"
weight: 9
---

## 一台 Gateway 预设一个信任边界

官方安全模型假设一个 Gateway 由一个受信任的 Operator 或互相信任的团队共同管理。OpenClaw 支持 Multi-user 和群聊，但不是让彼此对抗的租户共享同一个 Agent/Gateway 的强隔离平台；混合信任用户应拆成独立 Gateway，理想情况下使用不同 OS user 或 host。

## 五层安全控制

~~~
1. Ingress auth      token/password, pairing, channel allowlist
2. Identity/routing  sender、account、peer → binding / agent
3. Tool policy       per-agent allow/deny、elevated controls
4. Approval          人工确认高风险操作
5. Sandbox / OS      文件、进程、网络与设备能接触的资源
~~~

这几层不可互相代替。Gateway token 不会限制 Agent 能读哪些文件；Workspace 只是 cwd，不是 sandbox；Approval 不是 OS access control；Tool deny list 不会自动过滤已授权 Plugin 的任意代码。

默认普通 host install 绑定 loopback，DM 未知发送方走 pairing，群聊通常使用 allowlist/mention gate。容器镜像或显式 network exposure 配置可能公开 bind；对外暴露前设置认证并检查 firewall/reverse proxy。可用 openclaw security audit 检查安全配置漂移。

## Prompt Injection 与 Plugin

外部消息、网页、附件和 repo 文件是非可信数据，即使经过 Skill/Context 注入也不应变成 policy。Plugin 是进程内代码，能访问其宿主授权范围；审查来源、版本与依赖。需要对抗恶意用户时，分割 Gateway + credential + OS account，而不是增加更强 System Prompt。

## 来源与实验

- [Security trust model](https://docs.openclaw.ai/gateway/security)
- [Access control](https://docs.openclaw.ai/gateway/security/access-control)
- [Sandboxing](https://docs.openclaw.ai/gateway/sandboxing)
- [Tool and agent permissions](https://docs.openclaw.ai/gateway/security/tool-permissions)

先运行 openclaw security audit；在本机回环、LAN 和外部代理场景下分别测试 auth/pairing；确认不可信 agent 无法调用高权限 Tool 且 Sandbox 限制绝对路径。不要在共享 Gateway 上用真实对抗性用户来验证隔离。
