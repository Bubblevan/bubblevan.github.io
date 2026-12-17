---
title: "Pi Security：轻量核心与安全责任边界"
weight: 9
---

## Project Trust 不是 Sandbox

Pi 官方安全说明把默认执行边界说得很直接：内置 Tool 使用启动 Pi 的 OS 账号权限；Extension、Package Installer、Language Server 与子进程也在相同系统权限下运行，除非外层容器/虚拟机另外限制。工作目录决定默认 cwd 和资源发现位置，但并不能阻止命令访问该账号本来可访问的其他路径。

Project Trust 主要控制是否加载项目提供的 settings、MCP、Extensions、Skills、Prompt Templates 和其他受保护资源。它防止 untrusted repo 无提示地加载可执行扩展；它不会沙箱模型生成的 Shell 命令，也不会让项目中的文本不能影响模型。

```text
Project Trust → 是否加载项目级资源
OS / VM / container → Tool/Extension 能触及的资源范围
```

## 威胁面

- Prompt Injection 可来自代码注释、文件、命令输出和 Skill 内容。
- Extensions 与 MCP/Package 会带来供应链和进程内执行风险。
- Session export/share 可能含 Prompt、工具参数、文件片段、命令输出和凭据。
- 监视 transcript、审核 diff 或依赖模型拒绝危险动作都不是强隔离边界。

更强防护来自 dedicated OS user、容器/虚拟机、最少挂载、短期窄权限 credential 与受限网络。任何外层 sandbox 的保障范围都应覆盖 Extension 和其他子进程，不能只包裹内置工具。

## 复现实验与来源

- [Pi Security](https://pi.dev/docs/latest/security)
- [Containerization](https://pi.dev/docs/latest/containerization)
- [Project Trust](https://pi.dev/docs/latest/security#understand-project-trust)

在临时目录创建 `.pi/extensions` 与恶意 shell 测试脚本，比较未授信和授信项目的加载结果；再用容器运行只挂载一个临时工作目录的 Pi，检查它是否能访问宿主外的文件。不要拿真实 credential 做实验。
