---
title: "DSH Security：Interaction、Credential 与 Sandbox"
weight: 10
---

## 安全不是一个 Approval 弹窗

一次模型提出的动作，至少穿过四层不同问题：

| 层 | 要回答的问题 | 例子 |
| --- | --- | --- |
| Interaction | 什么时候必须让人类参与？ | ask/approval、permission preset、ask-user Tool |
| Credential | 调用 Provider 时凭据从哪里来？ | secret reference、credential service、环境变量 |
| Policy | 当前 Agent 是否有资格请求这类能力？ | tool scope、allow/deny、执行规则 |
| Sandbox | 进程能接触哪些 OS 资源？ | workspace、文件系统、网络、子进程边界 |

Approval 是人机协作流程，不是文件系统隔离；Sandbox 是资源边界，不代表用户同意了动作。把一项能力放入 Tool Schema 也不能替代服务器端执行检查。

## 从 Model Request 到 OS

```text
Tool schema available
  → model proposes arguments
  → schema validation + scoped registry
  → policy / approval decision
  → sandbox chooses authority
  → subprocess executes
  → output is redacted / bounded / logged
```

Credential 应通过凭据服务解析，不要把 API key 明文塞入 patch、session、Tool result 或 system prompt。若一个 preset 使用 `danger-full-access`，它只说明 Sandbox/Approval policy 选择宽松，不能把它当作建议的安全默认值。

## 威胁与边界

- 不可信 repo 的 `AGENTS.md`、Skills 或 Plugin 可能是 prompt injection/code execution 入口。
- Plugin 与 Extension 本身是代码，在 Harness 进程权限下运行；安装前要信任来源。
- 进程执行权限取决于 OS account、subprocess provider 和 Sandbox；不能仅靠“模型承诺不访问”实现隔离。
- 审批可能出现等待和取消竞态；用户拒绝后不能继续跑同一 side effect。
- Tool timeout 结果不确定时先检查现实状态，避免重复写入或发送。

## 实验与源码入口

- [Sandbox packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/sandbox)
- [Credential packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/credentials)
- [Tool approval / interaction packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages)
- [Official Architecture security map](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)

在 disposable checkout 里分别尝试：策略拒绝、等待人工审批、Sandbox 拒绝路径外写入。比较日志和 OS 结果，确认拒绝在执行前发生；再断开审批客户端验证 pending operation 是否可取消并安全收尾。
