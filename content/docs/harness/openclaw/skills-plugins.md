---
title: "OpenClaw Skills 与 Plugins：Instruction、Capability 与 Extension"
weight: 6
---

## 同一 Agent 可以同时有说明、工具、Hook 和插件

| 机制 | 给系统增加什么 | 关键边界 |
| --- | --- | --- |
| Skill | 可按需加载的 SKILL.md 操作说明及辅助文件 | 说明不等于授权，也不保证对应工具可用 |
| Tool | 模型可调用的结构化 capability | 需要 schema、policy、执行与结果回写 |
| Hook | 对命令/生命周期或 Agent/Tool 阶段运行的 handler | Hook 类别不同，HTTP webhook 不是插件 hook |
| Plugin | 在 Gateway/Agent Runtime 内注册 Tool、Channel、Provider、Hook 等 | 是可执行代码，具有宿主进程权限 |
| ClawHub Package | 分发 Skill/Plugin/资源的生态 | 需要信任与来源审查 |

## 执行边界

Skill 可以告诉模型“如何用 Browser 搜索并引用来源”；若 Browser Tool 被禁用或当前 Runtime 不支持，Skill 不能凭文本创造 Browser capability。Plugin 则可注册能力、订阅 event、改写 prompt/工具调用，因而要按可执行依赖审查。

Hooks 有多个生命周期：agent:bootstrap 影响启动上下文；plugin hooks 可在 before_model_resolve、before_prompt_build、before_tool_call、agent_end 等时点观察/修改执行；外部 HTTP webhook 是触发入口，不是同一个机制。

## 安全与运维

分别记录 Skill 来源与插件代码来源；对远端安装内容 pin 版本、审查依赖、限制 tool allowlist，升级后再跑本地 Security Audit。不要把“不信任模型”问题全压到 Prompt 上；Tool policy、Pairing、Sandbox 才能限制权限。

## 实验与参考

- [Skills](https://docs.openclaw.ai/tools/skills)
- [Building Plugins](https://docs.openclaw.ai/plugins/building-plugins)
- [Agent Loop Hooks](https://docs.openclaw.ai/concepts/agent-loop#hooks)
- [src/plugins](https://github.com/openclaw/openclaw/tree/a6ee6a18a5d748a8ed8e395b63c4a5d2a6e02982/src/plugins)

创建只包含 Skill 的 Agent 与注册自定义 Tool 的测试 Plugin，比较 Prompt 中出现的说明/Schema和实际调用；分别卸载 Skill、禁用 Tool policy、移除 Plugin，观察哪一层改变。
