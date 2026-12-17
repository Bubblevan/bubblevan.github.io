---
title: "Pi Protocol：把 Harness 从 TUI 解耦"
weight: 8
---

## 多种入口，共用同一套 Agent 与 Session 机制

Pi 提供 Interactive TUI、print mode、JSON event stream、RPC 子进程模式和 TypeScript SDK。SDK 在 Node/Bun 进程内直接调用；RPC 以长期运行子进程和 JSONL 管道隔离进程，适合 IDE、其他语言和自定义 UI。

```text
TUI / print / JSON / SDK / RPC client
                 ↓
      Agent + Session + Tools
                 ↓
            pi-ai Provider
```

## RPC 不是一行文本输入框

RPC stdin 每行一个 JSON command，stdout 专门输出 response 和 session event；stderr 留给诊断日志。Command `id` 与 response 通过 ID 关联，异步命令不能假设响应顺序。Prompt command response 只说明输入已处理、排队或开始；模型/工具是否完成要由事件流确认。监听器应先订阅，再发送 prompt，避免错过快速完成。

```json
{"id":"p1","type":"prompt","message":"Inspect the project"}
```

`agent_end` 不等于 `agent_settled`；在重试、Compaction、Steering 或 Follow-up 后仍可能有新工作。客户端还要处理 child process 启动失败、stderr、unexpected exit、取消和自己的 deadline。

## 小实验

写一个简单 Python RPC client：启动 `pi --mode rpc`，发 prompt、关联 ID、持续读 stdout JSONL，直到对应 Agent settled；分别测试异步 Tool 更新、RPC parse error、stdin EOF shutdown。验证 stdout 的 Unicode 内容不会破坏按 LF 划分记录。

## 参考

- [RPC Mode](https://pi.dev/docs/latest/rpc)
- [JSON Event Stream](https://pi.dev/docs/latest/json)
- [TypeScript SDK](https://pi.dev/docs/latest/sdk)
- [`rpc-types.ts`](https://github.com/earendil-works/pi/blob/085c84e98e7f4c950f2be606466fff4f75d8fe7c/packages/coding-agent/src/modes/rpc/rpc-types.ts)
