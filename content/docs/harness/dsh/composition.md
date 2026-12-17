---
title: "DSH Composition：Cordis、Profile、Bundle 与 Effect"
weight: 4
---

## 空树如何成为可运行 Harness？

DSH 的启动不是中央 Runtime 里 import 全部功能，而是把一个空 Plugin Tree 逐层组合成当前应用。Cordis 提供共享 Context：插件声明依赖的 Service，注册 typed event，并通过 Effect 管理可撤销资源。

```text
empty entry list
  → ordered Profile bundles
  → profile cordis.patch.yml
  → Harness-home patch
  → CLI --patch overlays
  → Cordis resolve dependencies / mount plugins
  → Profile Host starts
```

**Profile** 是部署形态模板（`web`、`headless`、`sdk`、`sdk-minimal`、`acp`）；**Bundle** 将代码与 Cordis 配置行一起分发；**Patch** 按 row id 替换或插入配置。Bundle 不是锁死的单体：上层 patch 仍可覆盖其配置。

## 生命周期与覆盖顺序

Cordis 的插件只有在声明的依赖服务可用后才装载。注册应通过 Context API 进入生命周期；卸载时 Effect disposer 撤销注册、关闭监听器和释放资源。若插件自己在模块级建立全局注册，Cordis 无法自动回滚，就会造成热重载残留或重复 handler。

Profile 的有序层叠意味着同一 row 的最终配置取决于后应用的 layer；排查“为什么这个 Tool/Service 启动了”应查看有效树，而不是只看源码目录。使用 `dsh --profile web --dump-config` 检查展开后的 Plugin Tree，再单独改一条 patch 验证替换行为。

`dsh-base` 共享模型、工具、持久化、Sandbox、Approval、凭据、设置和 telemetry；Web、headless、SDK、ACP 各自再提供入口。`sdk-minimal` 是有意例外：它以独立 Bundle 声明完整树，不自动套用 `dsh-base`。

## 什么时候放进 Core？

只有当能力确实是产品所有部署形态的共同不变量时才考虑成为基础服务。渠道、UI、Provider、工具后端或 Workflow 通常是可选的 Provider/Plugin；Core 应暴露稳定 Contract，并确保消费者依赖 Contract 而不是实现包。

## 源码入口与实验

- [官方 Architecture](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)
- [`app-boot`](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages/boot/app-boot)
- [Cordis concepts in the official Architecture](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md#cordis)

分别导出 `web` 与 `headless` 的 `--dump-config`，比较新增的 row；给 profile patch 加一个无副作用插件，再用 `--patch` 替换它。观察 mount 顺序与卸载是否清理；最后注入一个缺失 Service 的插件，确认启动失败给出依赖错误而不是运行到首次调用才崩溃。
