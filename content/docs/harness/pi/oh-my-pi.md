---
title: "从 Pi 到 Oh My Pi：Minimal Harness 的压力测试"
weight: 11
---

## Fork 展示了需求如何反过来改变最小核心

Oh My Pi（`omp`）是 Pi 的 fork，不是 Pi 官方插件包。它以“IDE wired in”为目标，将 LSP/DAP、持久 REPL、native tooling、更多 Provider、memory、collaboration 和专门 eval/benchmark 工具放进更完整的 coding-agent 产品。当前 README 将 Rust native crates、N-API 与 Bun/TypeScript runtime 并列；因此不能把 Oh My Pi 简称为“纯 TypeScript 的 Pi”。

| 问题 | Pi 主线 | Oh My Pi 的取舍方向 |
| --- | --- | --- |
| 工具扩展 | 用户用少量核心 Tool + Extension 组合 | 更多原生 Tool 和 IDE 服务随产品提供 |
| 代码理解 | 以 Shell/文件工具和 extension 为主 | LSP、AST、搜索与原生代码摘要 |
| 运行环境 | Node/Bun + TypeScript monorepo | Bun host + Rust native crates / binaries |
| 评估 | 用户/贡献者围绕源码与测试构建 | README 列出专门 benchmark/eval packages |
| 用户目标 | 自定义不同工作流 | 提供 batteries-included coding surface |

## 需要读出的设计代价

LSP 是结构化符号查询，不只是多一个 `grep` Tool；高频文件搜索与 patch 可能值得 Native 加速；持久 REPL 降低反复启动成本，却让进程和状态清理更复杂。每一种新能力会增加安装、兼容、权限和 eval 维护面。

独立项目的某个功能存在，不代表 upstream Pi 缺陷；它表示目标产品和默认假设不同。对比时先 pin 两个 commit，逐个追 Tool、Session、Extension 和 runtime ownership，不要仅凭 README 的 feature count 排名。

## 参考资料

- [Oh My Pi repository](https://github.com/can1357/oh-my-pi)
- [Pi repository](https://github.com/earendil-works/pi/tree/085c84e98e7f4c950f2be606466fff4f75d8fe7c)
- [Oh My Pi: The Harness Problem](https://blog.can.ac/2026/02/12/the-harness-problem/)
- [Pi architecture walkthrough](https://alejandro-ao.com/pi-architecture)
