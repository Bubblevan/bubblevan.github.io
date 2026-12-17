---
title: "DSH Capability Seams：Definition、Provider 与 Consumer"
weight: 5
---

## 一个接口为什么还不构成可替换能力？

真正的 capability seam 至少有三个角色：

```text
Service Definition   ← 定义语义与调用 contract
        ↓
Service Provider     ← 给出本地、远端或沙箱实现
        ↓
Consumer             ← 通常是 Tool 或 Agent Service
```

单独抽一个 TypeScript interface，不会自动带来可替换性。Consumer 仍直接 import 某个本地实现，就没有 seam；Service Definition 也要说明错误、取消、权限和生命周期语义，而不能只列方法签名。

## 用文件与进程解释

例如 `fs`、`subprocess`、`shell` 与 `sandbox` 看起来都属于“执行工具”，实际上处在不同边界：

- `fs` 提供文件读写能力与路径策略。
- `subprocess` 负责启动和管理 OS 子进程。
- `shell` 给模型可见的命令执行语义，可使用持久终端或一次性进程。
- `sandbox` 限制进程可触及的工作目录、网络与资源。
- Tool Consumer 把模型的 JSON 参数映射成以上能力调用。

让 Shell 与 Filesystem 共用同一个 execution world，可以整体切到 remote sandbox；否则 Bash 在远端跑、文件读写却留在本地，会产生隐蔽的数据边界错位。

## 换 Provider 时检查什么

1. 共享 Service Definition，不复制 Tool 层。
2. Consumer 只依赖 Service；按 agent scope 决定注册哪一套。
3. Provider 对 `AbortSignal`、超时、错误类别与 cleanup 行为保持一致。
4. Path、cwd、身份和网络权限由 Sandbox/Policy 解决，不能由 prompt 保证。
5. 测试接口契约与 side effect，而不是只测某一个 Provider 的 happy path。

## 实验与源码入口

- [Capability seams in Architecture](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)
- [`core/scope`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/core/scope)
- [`filesystem` / `shell` packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages)

在一个 disposable checkout 里，用 local 和 sandbox provider 各执行一次同样的只读检查；比较输入 contract、日志和错误结果，再注入拒绝写操作的 provider policy。替换后模型 schema 应保持稳定，执行位置与资源边界则发生变化。
