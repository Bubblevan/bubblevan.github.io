---
title: "Pi Extensions：Minimal Core 如何扩展成 Coding Agent"
weight: 6
---

## Core 外有多种资源，不要统称 Extension

| 资源 | 主要作用 | 是否可执行代码 |
| --- | --- | --- |
| Skill | 按需加载的工作说明与支持文件 | 通常是说明；其中命令仍由 Tool 执行 |
| Prompt Template | 重用输入文本 | 否 |
| Theme | TUI 外观 | 否 |
| Extension | 注册 Tool、Command、Hook、Provider、UI、Session state 等 | 是，运行在 Pi 进程内 |
| Package | 分发上述资源 | 由具体内容决定 |

Pi 的扩展 API 可在 lifecycle event 上注入上下文、拦截 Tool、控制用户交互、注册新 Tool 和命令、加入 Session entry、渲染 TUI 组件或注册 Provider。这样核心不必内置每一种 Plan Mode、Permission Gate、模型路由和项目特化 workflow。

## 运行时边界

Extension 是 TypeScript/JavaScript 代码，在 Pi 进程中执行，拥有启动 Pi 的 OS 权限；它可以观察 Prompt、Tool 参数、文件和 Session。Project-local Extension 受 Project Trust 控制是否加载，但批准信任不代表代码无害。`/reload` 清理运行时资源，但无法撤销已经发生的外部 side effect。

Skill 则倾向于把流程写成 agent 可读的说明，按需加载；它不自动变成 Tool 或权限策略。若要新增真实能力，需要 Extension/Tool，并在执行端验证。

## 为什么保持可选？

默认安装越强，默认安全面和模型 prompt 也越大。Pi 将不少工作流放在可选 Extension/Package，使用户能为自己的交互习惯构造 Harness；代价是 Extension API、第三方资源供应链和版本兼容都需要自行治理。

## 源码与实验

- [Official Extensions docs](https://pi.dev/docs/latest/extensions)
- [Packages](https://pi.dev/docs/latest/packages)
- [`pi-coding-agent`](https://github.com/earendil-works/pi/tree/085c84e98e7f4c950f2be606466fff4f75d8fe7c/packages/coding-agent)

制作一个只给项目提示注入额外前缀的 Extension，再制作一个注册 Tool 的 Extension。逐项记录它们读写的 Session/UI/API；在未信任项目中确认 project-local 扩展未加载。对所有 Package 先检查 source 和 dependencies 再运行。
