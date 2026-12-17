---
title: "Pi Providers：Harness 与 Model API 的解耦"
weight: 7
---

## 让 Agent Core 面向统一 stream contract

`pi-ai` 把不同 Provider 的请求、流式响应、模型目录与能力差异封装成统一接口，`pi-agent-core` 不需要为每个厂商复制一份 Agent Loop。`Model` 是一项可选的具体模型规格；`Provider` 则提供认证、请求格式、stream 转换和可能的 API 特性。

```text
Provider credentials / adapter
  → Model metadata + capabilities
  → stream(request, model, options)
  → normalized AssistantMessage events
  → Agent Core
```

要比较 Provider，关注是否支持 tool calling、thinking、image、cache usage、reasoning、stream abort，以及模型返回字段如何映射，不要只看 API URL 是否兼容。

## 为什么不能把 Provider 与 Runtime 混起来？

切换 Provider 改变的是请求传输和协议适配，不一定改变 Session、Tools、TUI 或整个 Agent Loop。反过来，切换 Harness Runtime 会改变谁调度模型、工具与上下文；两种替换边界不等价。

Credential 由 Pi 的配置/provider 机制解析，不能写进 Session、Prompt Template 或 Extension 日志。Fallback 可以在 provider/model 层处理，但必须让用户可观察它实际使用的模型。

## 实验与源码入口

- [Models](https://pi.dev/docs/latest/models)
- [Providers](https://pi.dev/docs/latest/providers)
- [`pi-ai`](https://github.com/earendil-works/pi/tree/085c84e98e7f4c950f2be606466fff4f75d8fe7c/packages/ai)

使用同一 Session、同一 Tool set，在两个兼容模型间切换，比较真实发送的 request 和 normalized stream；至少测试一次 tool call、一次错误和一次取消。确认切换 Provider 后 Session 事件语义不变，而能力缺失有明确处理。
