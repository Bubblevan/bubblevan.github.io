---
title: "DSH Extensions：Plugin 生命周期与 Runtime 自修改边界"
weight: 11
---

## Plugin 可以动态，但不能绕开生命周期

DSH 的普通扩展机制是 Cordis Plugin：声明依赖的 Service，通过 Context 注册 capability/event，并把需要清理的资源交给 Effect/disposer。Plugin Manager 可以帮助发现或管理扩展；Profile 和 patch 决定哪些插件实际装入运行时。

```text
inspect candidate
  → operator / policy authorizes install
  → plugin mounted in Cordis context
  → services / events become available
  → unload starts → effects unwind → resources released
```

三个常被混为一谈的概念：

- **Skills** 是模型可读取的任务说明，不自动获得执行权限。
- **Plugin** 是在 Harness 进程运行的扩展代码，可以注册 Service 与事件处理器。
- **Model self-modification** 是模型建议/生成/安装新行为的流程；不能从“支持 mount/unmount”推出系统默认允许模型任意执行代码。

## 热更新风险

即使 Cordis 能撤销注册，插件也可能启动脱离生命周期的进程、保存外部状态或安装副作用。卸载不是回滚已经完成的外部动作。Profile-level HMR 是配置热重载的宿主机制，也不等于每个 Plugin 都能安全热更新。

## 实验与源码入口

- [Cordis concepts in the official Architecture](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md#cordis)
- [Plugin Manager packages](https://github.com/deepseek-ai/deepseek-harness/tree/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/packages)
- [Architecture: Profiles and plugin tree](https://github.com/deepseek-ai/deepseek-harness/blob/fcc0ad462172522aaf5c93a7b2e01f6b9f0b0159/docs/architecture.md)

创建仅注册一个临时 Service 的测试 Plugin，mount 后调用 Consumer，unmount 后再次调用。再给 Plugin 添一个 Abortable background task，验证 teardown 会等待/取消它。用只读 profile 与受控 patch 测试，不要在主运行环境实验未审查代码。
