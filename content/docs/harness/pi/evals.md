---
title: "Pi Evals：怎样证明 Harness 改动有效"
weight: 10
---

## “体验更顺”需要拆成可证伪主张

Pi 是可扩展 Harness，不意味着仓库提供一个能给所有 Agent 功能打总分的万能 evaluator。评估某项改动时，先说清楚变化假设：它应减少失败、降低上下文成本、改善 steering 延迟，还是让 Tool 成功率提高？再为该假设收集与之对应的证据。

| 改动 | 合适的 evidence |
| --- | --- |
| Loop / retry | 固定模型响应 fixture、事件序列、终止条件回归 |
| Tool schema / executor | 参数边界、Tool Result 配对、副作用与 abort |
| Context / compaction | 发送 payload 快照、保留目标/决策指标、token 用量 |
| Steering / queue | 同一时序下的消息归属与顺序断言 |
| Extension API | Hook 次序、reload cleanup、受信任/未信任项目行为 |
| Provider adapter | 合成响应、stream/error/timeout/取消兼容性 |

## 评估与 Benchmark 的边界

离线 trajectory 测试验证某段历史是否正确重放；task benchmark 测结果是否完成目标；生产 telemetry 检查真实成本与错误；人类审核确认风险或代码品味。单一成功截图不能同时证明这几件事。

在比较模型时固定 Prompt、Provider、Tool 版本、文件树与随机条件；记录成功率、重试、token、耗时和 side effect。区分 model variance 与 Harness 回归，避免将偶然一次更好的轨迹宣传为设计改进。

## 实验

为 steering 建一个小型确定性 fixture：Agent 正在 Tool、用户追加消息、工具结束、模型恢复。保存事件序列与 Session tree，改动前后比较输入何时进入 active branch。再安排一个真实模型 smoke run 验证 fixture 没覆盖的 Provider 行为。

## 参考

- [Pi repository and test suites](https://github.com/earendil-works/pi/tree/085c84e98e7f4c950f2be606466fff4f75d8fe7c)
- [How Pi Works](https://pi.dev/docs/latest/how-pi-works)
- [RPC Mode](https://pi.dev/docs/latest/rpc)
