---
schema: bubblevan/v1
id: blog-20261101-interview-bucket-map
content_kind: blog
title: "面经情报地图：公司桶与 JD 问题桶"
date: 2026-11-01
updated: 2026-11-01
status: draft
visibility: public
summary: "把已采集的牛客面经按公司与岗位方向分桶，列出语料中出现的招聘岗位、面试轮次和对应问题。"
topics: [Interview Preparation, Career Planning, AI Agent, Backend Development, LLM]
projects: []
aliases: []
authors: [bubblevan]
draft: true
---

## 这次分桶的口径

本文把已采集的面经拆成两个互相交叉的索引：

- **公司桶：**同一家公司及其业务单元下，收集出现过的岗位、面试轮次和帖子明确写出的结果线索。
- **JD 桶：**把不同公司里相近的岗位放在一起，查看这类职位实际问过哪些项目、工程、算法和系统问题。
- **一条原帖只在原始档案中保存一次。**公司桶和 JD 桶是检索视图，不另复制整篇面经。
- **“招聘情况”只指语料里观测到的岗位与面试记录。**这些帖子不能证明公司今天仍在开放 HC，也不代表招聘计划或招聘比例。

本次公司与问题样本来自牛客原始摘录，共 **480 条**（人工智能 240、后端开发 240）。知识星球另有 **162 条**交流，主要记录求职者提问与回复，不和企业面试样本混算。逐条原文见[牛客与知识星球面经原始摘录](/blog/2026/2026-11-01-interview-corpus-collection/)；公司与 JD 桶是该档案的检索索引。同一岗位可能有多篇帖子，因此“样本数”是帖子数，不能当成岗位数、HC 数或录用率。

## JD 桶总览

每条帖子按标题和岗位线索放入一个主 JD 桶；实际岗位可能跨桶，例如 Java 后端 Agent 项目会同时涉及后端工程和 Agent/RAG。

| JD 桶 | 面经数 | 覆盖公司桶 |
|---|---:|---:|
| 其他后端／软件开发 | 128 | 61 |
| AI 应用／Agent／RAG | 101 | 50 |
| Java 后端／服务端 | 79 | 52 |
| AI Infra／推理／算子／MLOps | 40 | 27 |
| 推荐／搜索／广告算法 | 39 | 25 |
| 大模型算法／训练／后训练 | 27 | 17 |
| 多模态／视觉／语音／具身／自动驾驶 | 23 | 18 |
| 全栈／通用软件开发 | 17 | 10 |
| 其他 AI 算法与数据岗位 | 10 | 9 |
| Go 后端／服务端 | 8 | 6 |
| 服务端基础设施／系统开发 | 7 | 6 |
| Node.js 后端／服务端 | 1 | 1 |

## 按 JD 看实际问法

下面保留原帖问题中的代表句，供定位岗位考察点；完整上下文与其余问题以原帖为准。

### AI 应用开发、Agent 与 RAG

- 阿里 AI 应用开发实习一面：挑一个实习中做过的 AI Agent 项目，重点讲讲长期记忆模块是怎么从需求做到上线的；Milvus 索引类型以及如何构建。([原帖](https://www.nowcoder.com/discuss/945984162802995200))
- 快手／可灵 AI 全栈开发一面：介绍项目中 RAG 的完整链路；Rerank 为什么通常能提升 RAG 效果？Cross-Encoder 和 Bi-Encoder 的本质区别是什么？([原帖](https://www.nowcoder.com/discuss/945980063550386176))
- 长鑫存储 Agent 开发工程师：设计 Coding Agent 时如何优化 Codex；市面上已有很多 Code Agent，为什么还要自己做；主流 Code Agent 的架构层次与多 Agent 场景；协调者模式的设计初衷是什么。([原帖](https://www.nowcoder.com/feed/main/detail/9d70e1b461fc481dba8f7d6875577d95))
- 科大讯飞羚羊 AI Agent/RAG 一面：Agent 项目是否实际落地；RAG 开发中遇到的技术挑战；复杂文档如何解析；VLM 识别出的流程图结果如何用于后续 RAG；稀疏与稠密向量模型如何选择。([原帖](https://www.nowcoder.com/feed/main/detail/e5141a1836ff4e8889edf42dcc85e86a))
- 字节后端实习中也出现了 Agent/RAG 集成追问：项目中精妙的设计是什么；RAG 使用什么向量召回算法；调用 LLM 时有哪些参数，输入和输出大致是什么。([原帖](https://www.nowcoder.com/feed/main/detail/6dafc1b05029449eae079c82e0c3cf94))

### 大模型算法、训练与后训练

- 百度大模型算法实习一面：介绍项目对应业务场景、基座模型大小、部署位置、数据规模与算力资源；SFT 训练时并行参数如何配置；解释 packing；OPD 与 GRPO 有哪些差异；on-policy 与 off-policy 有什么区别。([原帖](https://www.nowcoder.com/feed/main/detail/a088c30df8364f9eaab9aafe507fc277))
- 字节大模型算法岗：项目选型基座模型时为什么选它；数据方案如何确定；DAPO 对比 GRPO 解决哪些痛点；什么场景需要上下文压缩；FlashAttention 的底层原理；vLLM 的 PagedAttention 如何管理 KV Cache；手撕 Self-Attention。([原帖](https://www.nowcoder.com/feed/main/detail/ef1c94ea060f4dfdbb2b8e28ed40c489))
- 腾讯大模型算法一、二面：缩放点积注意力的底层原理；QKV 分头投影后 `transpose(1,2)` 的作用；多轮工具调用如何设计 RL 损失；Agent 强化学习与单轮 LLM 强化学习的区别；手写 Multi-Head Attention。([原帖](https://www.nowcoder.com/feed/main/detail/21495a0c52c74f5bac93ae94129de7f6))

### AI Infra、推理与算子

- 滴滴 AI Infra 算法一、二面：实习中做过哪些 Attention 架构优化；长序列如何界定；KV Cache 管理方案是什么；MLA 与 SFA 有什么区别；GQA 下 KV Cache 显存如何估算；DeepSpeed Zero2/Zero3 的通信开销来自哪里；手撕 CUDA RMSNorm、Softmax、Online Softmax、SwiGLU。([原帖](https://www.nowcoder.com/feed/main/detail/e5bfb229590649e585137484383a9f49))
- 中科芯算子方向一面（约 25 分钟、无笔试／手撕／八股）：矩阵乘规模多大、性能提升来自哪些优化、用什么语言和加速卡；是否了解 OpenMP、MPI、CUDA；用什么工具做性能分析；稠密与稀疏矩阵乘的优化思路有什么区别。([中科芯原帖](https://www.nowcoder.com/feed/main/detail/5cbbfe5350b54cb98400bf13d45aea53))
- 字节 TikTok ad-infra 的面经围绕 microbenchmark 如何减少环境噪声、CPU 资源隔离和性能测量展开。([字节原帖](https://www.nowcoder.com/feed/main/detail/e67a7683c6584c4e95e93cfa71957380))

### 推荐、搜索与广告算法

- 字节广告算法：生成式召回要如何修改模型结构；常用归一化方法；随机去掉部分负样本后 AUC 怎么变化；DPO 公式；MoE 激活分布如何判断效果；Adam 相对 SGD 做了什么改进。([原帖](https://www.nowcoder.com/feed/main/detail/2b53a462bcd94b5c8e54d13b09573a29))
- 搜广推与推荐算法岗位还会结合项目追问召回、排序、样本构造、指标变化和线上实验；具体记录可按公司桶里的字节、京东、快手、腾讯和美团条目继续展开。

### 多模态、视觉、语音、具身与自动驾驶

- 百度 AIGC 多模态智能体算法工程师二面：如何理解 Agent；Tool 如何定位；工具规模变大后怎样保证路由命中率；MCP 与普通 API 调用有什么区别；如何管理长上下文与记忆。([原帖](https://www.nowcoder.com/feed/main/detail/2d033fd6daa04e2aaad2282b75531bbc))
- 美团自动驾驶算法二面：数据流水线中的结构分析和样本回流怎么做；怎样理解高质量 SFT 数据集；如何判断数据集接近真实分布；如何调试算法核心代码中的类型错误和异常处理问题。([原帖](https://www.nowcoder.com/feed/main/detail/e8d80550c54142998826415f0de258a0))
- 这组样本会按具体 JD 再拆成视觉／传感器融合、语音与 TTS、机器人／具身、自动驾驶算法；不要把它们和通用大模型算法混为一类。

### Java 后端与服务端

- 拼多多服务端开发一面：Agent 运行在浏览器还是后端；Java 后端与大模型网关使用什么通信协议；如何处理流式返回；为什么选择 SSE。([原帖](https://www.nowcoder.com/feed/main/detail/45fc12c9500a43e4813682b95da65627))
- 顺丰 Java 后端一面：Redis 基础数据类型、跳表、非聚集索引是否必须回表、ThreadLocal 弱引用为什么仍会造成内存泄漏。([原帖](https://www.nowcoder.com/feed/main/detail/519b214520b940fa8e364a3ab152a676))
- 字节后端日常实习：项目设计与 RAG 向量召回之外，还问到如何描述项目中的关键设计；并有算法手撕。([原帖](https://www.nowcoder.com/feed/main/detail/6dafc1b05029449eae079c82e0c3cf94))
- 腾讯 IEG 后台开发：IO 多路复用及区别、TCP 与 UDP、Go map 是否并发安全、字符串加法手撕。([原帖](https://www.nowcoder.com/feed/main/detail/989b68f4749c400799725f7e0a290ae8))

### Go、Node.js 与其他服务端岗位

- 袋鼠云 Node.js 后端一面：Node.js 流式处理、TypeORM 实体关系、库存流水表字段与防止超扣、SQLite 到 MySQL 迁移、双写如何避免数据丢失。([原帖](https://www.nowcoder.com/feed/main/detail/5e0f7654ba6a438292f049dbce5c17ca))
- 作业帮 Golang 一、二面（原帖记录 10 月 21 日 OC）：对话 Agent 的上下文管理与压缩怎么做；长期记忆自研还是调用接口；敏感输入、安全护栏如何处理；MySQL 迁移 PostgreSQL 如何做到服务不停机、数据一致与新旧库路由；Agent Loop 如何避免死循环、失败如何恢复、权限拦截和路径沙箱如何实现。([原帖](https://www.nowcoder.com/discuss/942819943425245184))
- 美图 Go 后端日常一面：Feed 如何实现；Java 与 Go 有什么区别；三色标记 GC 中对象新获得引用怎么处理；访问百度网站经历哪些网络步骤；高访问帖子如何承接点赞／收藏；大表如何分库分表及保证一致性；如何用 `awk` 汇总上亿行文本中的字段。([原帖](https://www.nowcoder.com/feed/main/detail/20c309a52d8448209bc5a1c89b2ed4ec))
- Go 后端社招通用题还涉及 map 并发安全、GMP、channel、gRPC、GC、Redis/MySQL、限流、幂等与 K8s 场景题；该条原帖未标明公司，因此归在“未注明／匿名公司”。([原帖](https://www.nowcoder.com/feed/main/detail/0ff80b14973340b2b7dc1695c788c720))

### 全栈、通用软件开发与 HR／主管面

- 信锐网科软件开发样本记录了一面、二面和 HR 面：消息队列整体架构与链路、Protobuf 为什么替代 JSON、SQLite 持久化、重复消费、RAG/PDF 入库与召回、Linux 诊断和网络基础。([原帖](https://www.nowcoder.com/feed/main/detail/44b0d5f7bdf84a2cb0f7461ba821de24))
- 科大讯飞 AI 全栈开发 HR 面：为什么选择保研本校；GitHub 项目是什么；项目出于什么原因做、使用人数如何；怎么看 Agent 发展；怎么理解 AI 全栈开发岗位。([原帖](https://www.nowcoder.com/feed/main/detail/363d9a7d83774e16984c6ced4a20cf5f))
- HR／主管轮次还会问求职状态、工作地点、选择公司看重什么、实习留用情况和项目归属；这类问题与技术 JD 分开记录。

## 公司桶索引：语料里出现了哪些岗位

表中按公司或原帖主体聚合。岗位方向和轮次只代表已采集帖子；“未注明”或“匿名”说明原帖没有清楚给出雇主。结果线索只统计原帖明示的 OC／Offer／意向、挂／凉等字样，不是录用率。

| 公司桶（归并原帖中的单位别名） | 样本数 | 样本内 JD 方向 | 面试轮次样本 | 原帖样本 |
|---|---:|---|---|---|
| 字节跳动 | AI 29／后端 25 | 其他后端／软件开发 ×22；AI 应用／Agent／RAG ×16；推荐／搜索／广告算法 ×5；大模型算法／训练／后训练 ×4；AI Infra／推理／算子／MLOps ×2；多模态／视觉／语音／具身／自动驾驶 ×2；Java 后端／服务端 ×1；服务端基础设施／系统开发 ×1；全栈／通用软件开发 ×1 | 一面 ×34、二面 ×12、三面 ×3、终面 ×2、HR面 ×1、四面 ×1；OC／Offer／意向线索 1 条、挂／凉线索 10 条 | [字节跳动｜后端开发日常实习一面｜原帖发布于 2026-10-3…](https://www.nowcoder.com/feed/main/detail/6dafc1b05029449eae079c82e0c3cf94)、[字节跳动广告算法面经｜发帖人：算法打工人小旺｜原帖发布于：20…](https://www.nowcoder.com/feed/main/detail/2b53a462bcd94b5c8e54d13b09573a29) |
| 未注明／匿名公司 | AI 13／后端 14 | Java 后端／服务端 ×9；AI 应用／Agent／RAG ×8；其他后端／软件开发 ×3；多模态／视觉／语音／具身／自动驾驶 ×2；AI Infra／推理／算子／MLOps ×1；大模型算法／训练／后训练 ×1；推荐／搜索／广告算法 ×1；全栈／通用软件开发 ×1；Go 后端／服务端 ×1 | 一面 ×15、笔试 ×1、二面 ×1；OC／Offer／意向线索 1 条、挂／凉线索 5 条 | [广州小厂（20–99 人）｜AI 应用开发实习｜原帖发布于 2…](https://www.nowcoder.com/feed/main/detail/637283f5b2ef4767b8458b10b930e568)、[公司未注明（作者自述为 1000 人以上中厂）｜Java 实习…](https://www.nowcoder.com/feed/main/detail/3814337c8a314d7c89959d3f5cac0a15) |
| 腾讯 | AI 14／后端 8 | 其他后端／软件开发 ×8；AI Infra／推理／算子／MLOps ×6；大模型算法／训练／后训练 ×3；推荐／搜索／广告算法 ×2；多模态／视觉／语音／具身／自动驾驶 ×2；AI 应用／Agent／RAG ×1 | 一面 ×17、二面 ×7、HR面 ×1；挂／凉线索 2 条 | [腾讯 WXG｜日常后端一面｜原帖发布于 2026-10-31 …](https://www.nowcoder.com/feed/main/detail/51cd1f865629448fb15baa44974a3536)、[腾讯 IEG｜后台开发一、二面｜原帖发布于 2026-10-3…](https://www.nowcoder.com/feed/main/detail/989b68f4749c400799725f7e0a290ae8) |
| 拼多多 | AI 5／后端 16 | 其他后端／软件开发 ×16；大模型算法／训练／后训练 ×2；AI 应用／Agent／RAG ×2；AI Infra／推理／算子／MLOps ×1 | 一面 ×12、二面 ×6、三面 ×3、笔试 ×2、主管面 ×1、HR面 ×1；挂／凉线索 2 条 | [拼多多｜服务端开发主管面｜2026-10-27｜原帖发布于 2…](https://www.nowcoder.com/feed/main/detail/1c75016b87a5410fb581a4ae2a2c9359)、[拼多多｜服务端开发一面｜原帖发布于 2026-10-29 18…](https://www.nowcoder.com/feed/main/detail/45fc12c9500a43e4813682b95da65627) |
| 百度 | AI 11／后端 7 | 其他后端／软件开发 ×5；AI Infra／推理／算子／MLOps ×4；大模型算法／训练／后训练 ×3；多模态／视觉／语音／具身／自动驾驶 ×3；AI 应用／Agent／RAG ×1；全栈／通用软件开发 ×1；Java 后端／服务端 ×1 | 一面 ×12、二面 ×10、三面 ×4 | [百度｜大模型算法实习一面｜原帖发布于 2026-10-30](https://www.nowcoder.com/feed/main/detail/a088c30df8364f9eaab9aafe507fc277)、[百度后端（agent）｜发帖人：lucasian｜原帖发布于：…](https://www.nowcoder.com/discuss/945429221868904448) |
| 小红书 | AI 12／后端 2 | AI 应用／Agent／RAG ×7；其他 AI 算法与数据岗位 ×2；AI Infra／推理／算子／MLOps ×1；多模态／视觉／语音／具身／自动驾驶 ×1；大模型算法／训练／后训练 ×1；服务端基础设施／系统开发 ×1；其他后端／软件开发 ×1 | 一面 ×8、二面 ×2 | [小红书｜Agentic 端侧推理优化实习一面｜面试日期 202…](https://www.nowcoder.com/discuss/942544580111499264)、[小红书｜Agent 平台一面｜原帖发布于 2026-10-21…](https://www.nowcoder.com/feed/main/detail/bab2ccabb366403492901c712278329e) |
| 得物 | AI 2／后端 11 | Java 后端／服务端 ×4；其他后端／软件开发 ×4；Go 后端／服务端 ×3；AI Infra／推理／算子／MLOps ×1；推荐／搜索／广告算法 ×1 | 一面 ×8、二面 ×3、笔试 ×1；挂／凉线索 1 条 | [得物｜推荐算法实习一面｜面试日期 2026-10-26；原帖发…](https://www.nowcoder.com/feed/main/detail/a5a5c4100c4b42b1898c6284ab544f56)、[得物｜Java 二面｜原帖发布于 2026-10-26 18:…](https://www.nowcoder.com/feed/main/detail/0541e041563c4d8f8727fa4991c5d045) |
| 快手 | AI 10／后端 3 | AI 应用／Agent／RAG ×5；推荐／搜索／广告算法 ×4；多模态／视觉／语音／具身／自动驾驶 ×1；Java 后端／服务端 ×1；其他后端／软件开发 ×1；全栈／通用软件开发 ×1 | 一面 ×11、二面 ×6；OC／Offer／意向线索 1 条 | [快手／可灵｜AI 全栈开发一面｜原帖发布于 2026-10-31](https://www.nowcoder.com/discuss/945980063550386176)、[快手｜日常一面｜面试日期约 2026-09；原帖发布于 202…](https://www.nowcoder.com/feed/main/detail/ef59e5a5f47f45ec984300886d85e10a) |
| 美团 | AI 8／后端 4 | 其他后端／软件开发 ×4；AI Infra／推理／算子／MLOps ×3；推荐／搜索／广告算法 ×2；AI 应用／Agent／RAG ×2；大模型算法／训练／后训练 ×1 | 一面 ×8、二面 ×2；挂／凉线索 2 条 | [美团｜后端开发｜原帖发布于 2026-10-22 01:30](https://www.nowcoder.com/discuss/942593592181248000)、[美团｜后端开发｜原帖发布于 2026-10-22 01:29](https://www.nowcoder.com/discuss/942593388803547136) |
| 网易 | AI 5／后端 6 | 全栈／通用软件开发 ×5；AI 应用／Agent／RAG ×3；其他 AI 算法与数据岗位 ×1；推荐／搜索／广告算法 ×1；其他后端／软件开发 ×1 | 一面 ×8、二面 ×2、终面 ×1；挂／凉线索 1 条 | [网易云音乐｜全栈二面｜原帖发布于 2026-10-27 10:…](https://www.nowcoder.com/feed/main/detail/60de6801d0ff4faf9d5a0fb773e16c46)、[网易云音乐｜全栈开发一面｜面试日期 2026-10-16；原帖…](https://www.nowcoder.com/discuss/944165886930309120) |
| 恒生电子 | AI 2／后端 8 | Java 后端／服务端 ×5；其他后端／软件开发 ×3；AI 应用／Agent／RAG ×2 | 一面 ×5、二面 ×2、HR面 ×1、复试 ×1；挂／凉线索 1 条 | [恒生电子｜Java 二面｜原帖发布于 2026-10-19 1…](https://www.nowcoder.com/feed/main/detail/93f208b2751a4512963352bcdd954100)、[恒生电子java开发复试1019｜发帖人：唯你的长夏永不凋落｜…](https://www.nowcoder.com/feed/main/detail/fb175fe4f3184397b9d63a4cdae210f5) |
| 科大讯飞 | AI 8／后端 1 | AI 应用／Agent／RAG ×4；AI Infra／推理／算子／MLOps ×2；多模态／视觉／语音／具身／自动驾驶 ×1；推荐／搜索／广告算法 ×1；Java 后端／服务端 ×1 | HR面 ×3、一面 ×3、笔试 ×2、二面 ×1、三面 ×1 | [科大讯飞｜AI 全栈开发 HR 面｜面试日期 2026-10-…](https://www.nowcoder.com/feed/main/detail/363d9a7d83774e16984c6ced4a20cf5f)、[科大讯飞｜推理工程部 AI Infra 一面｜面试日期 202…](https://www.nowcoder.com/discuss/944283905056665600) |
| 顺丰 | AI 1／后端 7 | Java 后端／服务端 ×6；推荐／搜索／广告算法 ×1；其他后端／软件开发 ×1 | 一面 ×6、二面 ×2 | [顺丰｜Java 后端一面｜原帖发布于 2026-10-30 1…](https://www.nowcoder.com/feed/main/detail/519b214520b940fa8e364a3ab152a676)、[顺丰｜Java 后端二面｜原帖发布于 2026-10-24 0…](https://www.nowcoder.com/feed/main/detail/3e1ab5aef3094ec488c48c094a717b22) |
| 京东 | AI 3／后端 4 | 其他后端／软件开发 ×3；推荐／搜索／广告算法 ×2；AI 应用／Agent／RAG ×1；Java 后端／服务端 ×1 | 一面 ×6、二面 ×1、三面 ×1；OC／Offer／意向线索 1 条 | [京东｜后端技术岗一面｜原帖发布于 2026-10-23 22:…](https://www.nowcoder.com/feed/main/detail/1fa06a68a6434aa0afa3700967919d21)、[京东｜后端开发｜原帖发布于 2026-10-22 01:28](https://www.nowcoder.com/discuss/942593091574288384) |
| 阿里巴巴／淘天 | AI 6／后端 1 | 推荐／搜索／广告算法 ×3；AI 应用／Agent／RAG ×2；其他 AI 算法与数据岗位 ×1；Java 后端／服务端 ×1 | 二面 ×5、一面 ×4；挂／凉线索 1 条 | [淘天｜Agent 算法二面｜原帖发布于 2026-10-30 …](https://www.nowcoder.com/discuss/942871511608709120)、[阿里面经｜5年Java面阿里中间件，被一句“ZGC颜色指针为什…](https://www.nowcoder.com/discuss/945724989339111424) |
| 华为 | AI 4／后端 2 | AI 应用／Agent／RAG ×1；AI Infra／推理／算子／MLOps ×1；大模型算法／训练／后训练 ×1；其他 AI 算法与数据岗位 ×1；Java 后端／服务端 ×1；其他后端／软件开发 ×1 | 一面 ×5、二面 ×3、主管面 ×1、三面 ×1、笔试 ×1 | [华为 OD｜岗位未注明（作者资料标注 Java）｜原帖发布于 …](https://www.nowcoder.com/feed/main/detail/9e0c7d94a26d4d929478d14df4815adc)、[华为大模型算法岗一面面经｜发帖人：算法打工人小旺｜原帖发布于：…](https://www.nowcoder.com/feed/main/detail/8c42a8119ccb4cfa87e10361aad0939c) |
| 滴滴 | AI 4／后端 2 | 其他后端／软件开发 ×2；推荐／搜索／广告算法 ×1；AI 应用／Agent／RAG ×1；大模型算法／训练／后训练 ×1；AI Infra／推理／算子／MLOps ×1 | 一面 ×4、二面 ×1、笔试 ×1；挂／凉线索 1 条 | [滴滴大模型算法岗面经｜发帖人：算法打工人小旺｜原帖发布于：20…](https://www.nowcoder.com/feed/main/detail/3646509ff0344342958edf0a00a47ba6)、[滴滴｜Java／Agent 一面｜面试日期 2026-10-1…](https://www.nowcoder.com/feed/main/detail/5b57de7f52e94f3f8985ee51f1f78a43) |
| 虾皮／Shopee | AI 4／后端 2 | 大模型算法／训练／后训练 ×2；其他后端／软件开发 ×2；AI Infra／推理／算子／MLOps ×1；推荐／搜索／广告算法 ×1 | 一面 ×6、二面 ×2；挂／凉线索 1 条 | [Shopee｜应用研发一面｜原帖发布于 2026-10-29 …](https://www.nowcoder.com/feed/main/detail/28b9575948ce42ec93743f71802b61bf)、[虾皮后端一面（10.15）｜发帖人：艾坤日记｜原帖发布于：20…](https://www.nowcoder.com/feed/main/detail/8f218119d0df4086b92717f9bce4e3b5) |
| 满帮 | AI 0／后端 5 | 全栈／通用软件开发 ×4；其他后端／软件开发 ×1 | 一面 ×4、笔试 ×1、HR面 ×1 | [满帮｜全栈开发一面｜面试约 45 分钟｜原帖发布于 2026-…](https://www.nowcoder.com/feed/main/detail/a594d16291ca45498dd7bf094c0d1838)、[满帮全栈一面（后端）｜发帖人：歪waiy｜原帖发布于：2026…](https://www.nowcoder.com/discuss/940644933872984064) |
| 蚂蚁集团 | AI 5／后端 0 | AI 应用／Agent／RAG ×2；AI Infra／推理／算子／MLOps ×2；推荐／搜索／广告算法 ×1 | 一面 ×2 | [蚂蚁集团｜Agent 开发一面｜原帖发布于 2026-10-2…](https://www.nowcoder.com/discuss/944882575372275712)、[蚂蚁集团AI Agent 应用面经｜发帖人：算法打工人阿旺｜原…](https://www.nowcoder.com/feed/main/detail/665333fc21e249579b34fdf3f87c1592) |
| 携程 | AI 3／后端 1 | 推荐／搜索／广告算法 ×3；Java 后端／服务端 ×1 | 一面 ×3 | [携程大模型算法岗一面面经｜发帖人：算法打工人小旺｜原帖发布于：…](https://www.nowcoder.com/feed/main/detail/3b43866e32c148b78d033de9d898b5c1)、[携程agent一面｜发帖人：在抱佛脚的芝士很完美｜原帖发布于：…](https://www.nowcoder.com/feed/main/detail/9f492f65706f42ed85ecc2d294690638) |
| 深信服 | AI 2／后端 2 | AI 应用／Agent／RAG ×2；Java 后端／服务端 ×1；其他后端／软件开发 ×1 | 一面 ×4、二面 ×1；挂／凉线索 1 条 | [深信服｜Java 一面｜原帖发布于 2026-10-29 20…](https://www.nowcoder.com/feed/main/detail/125fd942ceb9451ebc78fd6e45740113)、[深信服 技术研发工程师 AI 潜力 一面凉经｜发帖人：1557…](https://www.nowcoder.com/feed/main/detail/f87c82a55c3d490fa93524781a633e12) |
| 长鑫存储 | AI 4／后端 0 | AI 应用／Agent／RAG ×2；AI Infra／推理／算子／MLOps ×1；推荐／搜索／广告算法 ×1 | 一面 ×3、HR面 ×1 | [长鑫存储agent开发实习一面｜发帖人：巴克什跑刀鼠鼠｜原帖发…](https://www.nowcoder.com/feed/main/detail/6b5af9c0f2cd4cd68709a0932656afd4)、[长鑫存储｜Agent 开发工程师｜2026-10-31](https://www.nowcoder.com/feed/main/detail/9d70e1b461fc481dba8f7d6875577d95) |
| 华盛通 | AI 0／后端 3 | Java 后端／服务端 ×3 | 二面 ×2 | [华盛通｜Java 后端实习二面｜原帖发布于 2026-10-2…](https://www.nowcoder.com/feed/main/detail/2c73abb03d564fd6beb08ee5511ec613)、[华盛通JAVA实习生二面｜发帖人：贾斯汀luo｜原帖发布于：2…](https://www.nowcoder.com/feed/main/detail/fd30324de36044c69ab16437026163d4) |
| 卓望 | AI 1／后端 2 | 大模型算法／训练／后训练 ×1；其他后端／软件开发 ×1；全栈／通用软件开发 ×1 | 帖子未注明 | [移动卓望AI面10.17｜发帖人：劝学爪喔｜原帖发布于：202…](https://www.nowcoder.com/feed/main/detail/2dcc16b1678d42beac2c7f5270f6ff0c)、[卓望-安全开发工程师-1面(坠机率99.9%)｜发帖人：想拿A…](https://www.nowcoder.com/feed/main/detail/ac5b785974e04f188b8201b72123411f) |
| 去哪儿 | AI 3／后端 0 | AI 应用／Agent／RAG ×2；大模型算法／训练／后训练 ×1 | 帖子未注明 | [去哪儿｜全栈开发 AI 面｜2026-10-06](https://www.nowcoder.com/feed/main/detail/f36f6f27d85f4c04bb7e830cc638934c)、[去哪儿｜Agent 应用开发／测试开发 AI 面｜2026-0…](https://www.nowcoder.com/feed/main/detail/4ef227c6b7c74394b487fbfa37c0f941) |
| 小天才 | AI 3／后端 0 | AI 应用／Agent／RAG ×3 | 一面 ×2、HR面 ×1；OC／Offer／意向线索 1 条 | [小天才｜AI 应用工程师（穿戴）HR 面｜面试日期 2026-…](https://www.nowcoder.com/feed/main/detail/cea8ab3a44b847278310b1eb6305b25c)、[小天才｜AI 应用开发一面｜面试日期 2026-10-21；原…](https://www.nowcoder.com/discuss/942444785531473920) |
| 小米 | AI 3／后端 0 | 大模型算法／训练／后训练 ×2；AI 应用／Agent／RAG ×1 | 一面 ×2、二面 ×2、HR面 ×1 | [小米汽车｜大模型算法一、二面｜面试日期 2026-10-20、…](https://www.nowcoder.com/discuss/942891405825802240)、[小米预测算法一面｜发帖人：小小豆苗｜原帖发布于：2026-10…](https://www.nowcoder.com/feed/main/detail/f4e8f2bb1f254bc29b2e22d2b9dfadaa) |
| 帆软 | AI 0／后端 3 | 其他后端／软件开发 ×2；Java 后端／服务端 ×1 | 一面 ×2、二面 ×1 | [帆软｜Java 二面｜2026-10-29｜原帖发布于 202…](https://www.nowcoder.com/discuss/943196850478145536)、[帆软｜后端开发一面｜面试日期 2026-10-20；面试约 3…](https://www.nowcoder.com/feed/main/detail/ab1aebffbc2444be83595326efcdc155) |
| 度小满 | AI 3／后端 0 | AI 应用／Agent／RAG ×2；推荐／搜索／广告算法 ×1 | 三面 ×1、二面 ×1、一面 ×1 | [度小满 - AI 全栈研发 - 三面｜发帖人：云上扣丁｜原帖发…](https://www.nowcoder.com/feed/main/detail/e98c29d76e854e2bbd1b40731d6ce715)、[度小满 - AI 全栈研发 - 二面｜发帖人：云上扣丁｜原帖发…](https://www.nowcoder.com/feed/main/detail/0bed1f22b62145f480d2c10c5ffd7951) |
| 水滴 | AI 3／后端 0 | AI 应用／Agent／RAG ×3 | 一面 ×3、二面 ×1 | [水滴｜AI 全栈工程师一面｜2026-11-01](https://www.nowcoder.com/feed/main/detail/ae70e9823b9f40cead0f8016b949b7c2)、[水滴科技｜AI 全栈（北京）一、二面｜2026-10-24](https://www.nowcoder.com/feed/main/detail/c23fe20e7a26451f98cf669d935427c7) |
| 海康威视 | AI 2／后端 1 | 多模态／视觉／语音／具身／自动驾驶 ×1；AI 应用／Agent／RAG ×1；Java 后端／服务端 ×1 | 一面 ×3；挂／凉线索 1 条 | [海康威视 9.12 Agent开发 线下一面｜发帖人：马甲掉完…](https://www.nowcoder.com/feed/main/detail/d9ffae547f2049eca64e49e0085701bf)、[海康威视｜Java 一面｜原帖发布于 2026-10-20 1…](https://www.nowcoder.com/feed/main/detail/b65327147a4e495e91c2d8628a1a98a0) |
| 虎牙 | AI 0／后端 3 | 服务端基础设施／系统开发 ×2；全栈／通用软件开发 ×1 | 二面 ×2、HR面 ×1、三面 ×1 | [虎牙｜后端容器岗三面｜2026-10-26｜原帖发布于 202…](https://www.nowcoder.com/feed/main/detail/c35c7647cf614fa58a3c0f304ae823d2)、[虎牙｜后端容器岗二面｜2026-10-21｜原帖发布于 202…](https://www.nowcoder.com/feed/main/detail/34719cc78c564de382ed5979bea84c82) |
| DeepSeek | AI 2／后端 0 | AI Infra／推理／算子／MLOps ×1；AI 应用／Agent／RAG ×1 | 一面 ×2 | [DeepSeek｜AI Infra 一面复盘｜原帖发布于 20…](https://www.nowcoder.com/discuss/944550924578459648)、[DeepSeek｜AI Agent 开发岗社招一面｜面试日期 …](https://www.nowcoder.com/discuss/942742180018376704) |
| Soul | AI 1／后端 1 | AI 应用／Agent／RAG ×1；其他后端／软件开发 ×1 | 笔试 ×1 | [京东后端开发技术岗笔试1024总结｜发帖人：Zxsoul｜原帖…](https://www.nowcoder.com/discuss/943520292674994176)、[Soul｜AI Agent 实习面经｜2026-03-04](https://www.nowcoder.com/feed/main/detail/44eb859c69dc442db03bf2f58d8c3b28) |
| XTransfer | AI 0／后端 2 | Java 后端／服务端 ×2 | 一面 ×2 | [XTransfer｜Java 后端一面｜原帖发布于 2026-…](https://www.nowcoder.com/feed/main/detail/b14f06bb8d6c490b8a5957da8b3211e5)、[XTransfer｜Java 后端社招一面｜原帖发布于 202…](https://www.nowcoder.com/discuss/943149836231102464) |
| 北京华宇信息 | AI 2／后端 0 | AI 应用／Agent／RAG ×1；推荐／搜索／广告算法 ×1 | 二面 ×1 | [北京华宇信息｜Agent 开发二面（部门经理、HR）｜面试日期…](https://www.nowcoder.com/feed/main/detail/e2786a129d554aefafbf2c9899165f9d)、[北京华宇信息｜Agent 开发社招｜2026-10-27](https://www.nowcoder.com/feed/main/detail/cdf15b93310e40f6936168a93db504c7) |
| 哔哩哔哩 | AI 0／后端 2 | Java 后端／服务端 ×2 | 一面 ×2；OC／Offer／意向线索 1 条、挂／凉线索 1 条 | [哔哩哔哩Java后端-交易一面凉经｜发帖人：Orio_｜原帖发…](https://www.nowcoder.com/feed/main/detail/d2150475019f47d4a2a1c8fbf6c03ed9)、[b站Java开发一面｜发帖人：同尘去｜原帖发布于：2026-1…](https://www.nowcoder.com/discuss/938405156461215744) |
| 多益网络 | AI 0／后端 2 | 其他后端／软件开发 ×2 | 一面 ×2 | [多益网络｜软件工程师一面｜原帖发布于 2026-10-31 1…](https://www.nowcoder.com/feed/main/detail/e28c1ee7078045939db8abe010852e2c)、[多益网络｜软件工程师一面｜原帖发布于 2026-10-17 1…](https://www.nowcoder.com/discuss/941032796443639808) |
| 大疆 | AI 2／后端 0 | 多模态／视觉／语音／具身／自动驾驶 ×1；AI 应用／Agent／RAG ×1 | 一面 ×1 | [大疆｜机器人算法一面｜原帖发布于 2026-10-15 21:…](https://www.nowcoder.com/discuss/940358513690226688)、[大疆创新｜AI Agent 开发｜面试时间 2026-08-11](https://api-cdn.nowcoder.com/feed/main/detail/bbd8f778c65e4401a53de3d7417e6f77) |
| 宇视科技 | AI 0／后端 2 | Java 后端／服务端 ×2 | 一面 ×2；挂／凉线索 1 条 | [宇视科技｜Java 一面｜原帖发布于 2026-10-27 1…](https://www.nowcoder.com/feed/main/detail/dc51311804b74e3596cd212708c1c51b)、[宇视科技｜Java 开发一面｜2026-10-26｜原帖发布于…](https://www.nowcoder.com/feed/main/detail/e3b9dfc725a949a9bb19e8d45af586c7) |
| 小鹏汽车 | AI 2／后端 0 | 多模态／视觉／语音／具身／自动驾驶 ×1；其他 AI 算法与数据岗位 ×1 | 一面 ×2 | [小鹏汽车｜智驾 VLA 算法一面｜原帖发布于 2026-10-…](https://www.nowcoder.com/discuss/940358397700878336)、[小鹏AI安全一面（10.8）｜发帖人：艾坤日记｜原帖发布于：2…](https://www.nowcoder.com/feed/main/detail/b370dc556c924fa6a2dedc5e1128085d) |
| 昆仑万维 | AI 2／后端 0 | 多模态／视觉／语音／具身／自动驾驶 ×1；推荐／搜索／广告算法 ×1 | 一面 ×1、二面 ×1 | [昆仑万维｜多模态算法｜原帖发布于 2026-10-22 16:…](https://www.nowcoder.com/feed/main/detail/2b41f626926d4284bf98a5973eabc1ca)、[昆仑万维｜AI Agent 开发二面｜原帖发布于 2026-1…](https://www.nowcoder.com/discuss/939624524243390464) |
| 月之暗面／Kimi | AI 2／后端 0 | AI 应用／Agent／RAG ×1；AI Infra／推理／算子／MLOps ×1 | 二面 ×1、一面 ×1 | [月之暗面｜AI Agent 开发二面｜原帖发布于 2026-1…](https://www.nowcoder.com/discuss/940355840790245376)、[Kimi AI Infra 算法一面｜发帖人：算法打工人阿旺｜…](https://www.nowcoder.com/feed/main/detail/dd88ab9aad6a4b88a9b8ce3e66dc7fbd) |
| 汽车之家 | AI 0／后端 2 | Java 后端／服务端 ×1；其他后端／软件开发 ×1 | 二面 ×1、一面 ×1 | [汽车之家 Java 后端二面面经｜27届校招 10.22｜发帖…](https://www.nowcoder.com/feed/main/detail/5701f5af812146c7812a5236e590bed8)、[汽车之家 后端 一面 10.17｜发帖人：hxyz61｜原帖发…](https://www.nowcoder.com/feed/main/detail/62f8cec4f90449cebba4b4374f51aaac) |
| 沐曦 | AI 0／后端 2 | 其他后端／软件开发 ×2 | 二面 ×2、HR面 ×1、一面 ×1、笔试 ×1 | [沐曦｜云原生开发二面｜原帖发布于 2026-10-23 16:…](https://www.nowcoder.com/feed/main/detail/911e93984eba46a194e06f095e0f5e6a)、[沐曦｜云原生开发一面｜原帖发布于 2026-10-20 15:…](https://www.nowcoder.com/feed/main/detail/a4da773dd5014416b792c8c3854f4c70) |
| 浩鲸 | AI 0／后端 2 | Java 后端／服务端 ×2 | 一面 ×2、HR面 ×1 | [浩鲸｜Java 一面｜原帖发布于 2026-10-29 19:…](https://www.nowcoder.com/feed/main/detail/dbdc69251fbe4796ba7a59973fded090)、[浩鲸｜Java 社招面试｜原帖发布于 2026-10-20 1…](https://www.nowcoder.com/discuss/942118361033342976) |
| 海信 | AI 0／后端 2 | 其他后端／软件开发 ×2 | 二面 ×1、一面 ×1 | [海信二面｜发帖人：音律｜原帖发布于：2026-10-13 18…](https://www.nowcoder.com/feed/main/detail/60a20f85a6de4be9a60bc3e6f3ffd6d3)、[海信一面｜发帖人：音律｜原帖发布于：2026-10-10 21…](https://www.nowcoder.com/feed/main/detail/d85c761c1e93484d9bdde8037807b11d) |
| 用友 | AI 0／后端 2 | Java 后端／服务端 ×2 | 一面 ×1 | [用友面经-Java开发｜发帖人：零微｜原帖发布于：2026-1…](https://www.nowcoder.com/feed/main/detail/4cbb1ff9b7e14581adc7a0ee90c09495)、[用友｜Java 开发｜原帖发布于 2026-10-26 16:…](https://www.nowcoder.com/feed/main/detail/1568041436634e658177f10f6b03d0bf) |
| 经纬恒润 | AI 1／后端 1 | 推荐／搜索／广告算法 ×1；Java 后端／服务端 ×1 | 一面 ×2；挂／凉线索 1 条 | [经纬恒润｜Java 后端一面｜面试日期 2026-10-29；…](https://www.nowcoder.com/feed/main/detail/23b533dc33674112a7392a2f718b7a81)、[经纬恒润ai应用开发一面面经｜发帖人：红豆包麻糬｜原帖发布于：…](https://www.nowcoder.com/feed/main/detail/32d60ac358504e86aab2d634a15b996b) |
| 腾娱互动 | AI 0／后端 2 | 其他后端／软件开发 ×2 | 二面 ×1、一面 ×1 | [腾娱互动丨后台开发实习二面 10.16｜发帖人：兄弟别回头我是…](https://www.nowcoder.com/feed/main/detail/3a48c1711b374ec2bd9102fae93ec513)、[腾娱互动 丨 后台开发实习一面 10.14｜发帖人：兄弟别回头…](https://www.nowcoder.com/feed/main/detail/7c406eb6e48f47b1ab5fd4a74760a860) |
| 金蝶 | AI 2／后端 0 | 推荐／搜索／广告算法 ×1；其他 AI 算法与数据岗位 ×1 | 一面 ×2；挂／凉线索 1 条 | [金蝶｜软件开发（AI）一面｜原帖发布于 2026-10-14 …](https://www.nowcoder.com/discuss/939924708173037568)、[金蝶｜软件开发 AI 岗一面｜2026-10-28](https://www.nowcoder.com/feed/main/detail/96615cf2fa874246b43c68bbc12dcc05) |
| 阳光保险 | AI 2／后端 0 | AI 应用／Agent／RAG ×2 | 二面 ×1、一面 ×1 | [阳光保险｜AI 应用研发一面｜原帖发布于 2026-10-19](https://www.nowcoder.com/feed/main/detail/20a1e12257c441d4804216625f11f8f4)、[阳光保险｜AI 应用开发二面｜2026-10-31](https://www.nowcoder.com/feed/main/detail/600fa3f292654e02ab227d923206a158) |
| 高标 | AI 0／后端 2 | 其他后端／软件开发 ×2 | 二面 ×1、一面 ×1 | [高标｜后端开发二面｜2026-10-29｜原帖发布于 2026…](https://www.nowcoder.com/feed/main/detail/cf06d50b74b44322bb15f5c759977871)、[高标科技｜后端开发一面｜原帖发布于 2026-10-23 17…](https://www.nowcoder.com/feed/main/detail/2a16e750f52345299a9a147974af3870) |
| 360 | AI 1／后端 0 | 推荐／搜索／广告算法 ×1 | 一面 ×1、二面 ×1、HR面 ×1 | [360｜AIGC 大模型算法一、二面｜一面 2025-12-2…](https://www.nowcoder.com/feed/main/detail/6c315a1d88674b27a6568dc3e062bd1a) |
| 4399 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 笔试 ×1 | [4399 AIAgent开发 笔试题｜发帖人：scary丶fl…](https://www.nowcoder.com/feed/main/detail/f1f8a4a71f73494f97faa173059ee3d0) |
| AppLovin | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [AppLovin｜后端工程师一面｜面试日期 2026-10-2…](https://www.nowcoder.com/feed/main/detail/24a504e40f964628b888dd369b1e5bab) |
| Awaken | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 一面 ×1 | [Awaken｜AI Agent 一面｜面试日期 2026-10…](https://www.nowcoder.com/discuss/943194203725570048) |
| BIGO | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1；挂／凉线索 1 条 | [bigo后台开发一面｜发帖人：upc｜原帖发布于：2026-1…](https://www.nowcoder.com/feed/main/detail/7312d95508d546f39940617178a109b9) |
| Binance | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 一面 ×1 | [9.30 binance AI全栈开发实习一面｜发帖人：中二的…](https://www.nowcoder.com/feed/main/detail/e2194645f6a44f68ab131372025297c1) |
| BOSS直聘 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 帖子未注明 | [BOSS 直聘｜Agent 开发｜原帖发布于 2026-10-…](https://www.nowcoder.com/discuss/944246887245271040) |
| cherry studio | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [cherry studio后端开发实习生面经｜发帖人：墨子Mo…](https://www.nowcoder.com/feed/main/detail/8e624bb1b5a04d4ab1718bffccf37fcb) |
| FunPlus | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1、二面 ×1 | [funplus 后台开发秋招一二面｜发帖人：简单人坤｜原帖发布…](https://www.nowcoder.com/discuss/940650314506555392) |
| Klook | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1、二面 ×1 | [Klook｜后端寒假实习一面｜原帖发布于 2026-10-29…](https://www.nowcoder.com/discuss/945431734336729088) |
| MiniMax | AI 1／后端 0 | 大模型算法／训练／后训练 ×1 | 一面 ×1 | [MiniMax｜大模型后训练一面｜原帖发布于 2026-10-…](https://www.nowcoder.com/discuss/940356115794018304) |
| RoboSense | AI 1／后端 0 | 多模态／视觉／语音／具身／自动驾驶 ×1 | 一面 ×1；挂／凉线索 1 条 | [RoboSense｜机器人算法一面｜原帖发布于 2026-10…](https://www.nowcoder.com/feed/main/detail/6bab968404434a9ca05e77646310e4cb) |
| VAST | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [VAST｜后端一面｜原帖发布于 2026-10-20 18:07](https://www.nowcoder.com/feed/main/detail/3e48d4e6208e49f7bc42c7790bc777dd) |
| ZBS POS | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1、二面 ×1 | [ZBS POS｜Java 一面｜原帖发布于 2026-10-2…](https://www.nowcoder.com/feed/main/detail/7b5c59fa6bb246ab951fe37d8930cd95) |
| 万类智生 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [万类智生｜后端开发｜原帖发布于 2026-04-15 11:51](https://www.nowcoder.com/feed/main/detail/64300300b2f64ee0ac7175aacc5e6776) |
| 三一树根机器人 | AI 1／后端 0 | 多模态／视觉／语音／具身／自动驾驶 ×1 | 帖子未注明；OC／Offer／意向线索 1 条 | [10.13三一树根机器人强化学习算法面经｜发帖人：玛卡巴卡_d…](https://www.nowcoder.com/feed/main/detail/53d2967fbb8449e7a3589186a15c4df9) |
| 三七互娱 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [三七互娱一面｜发帖人：泉此方1｜原帖发布于：2026-10-1…](https://www.nowcoder.com/discuss/939985134931935232) |
| 上海初创公司 | AI 1／后端 0 | 多模态／视觉／语音／具身／自动驾驶 ×1 | 一面 ×1 | [上海初创公司｜AI Agent 一面｜2026-08-05](https://www.nowcoder.com/feed/main/detail/2b0b443397cd427abd4f1837db1be5e9) |
| 东方财富 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [东方财富｜Java 一面｜原帖发布于 2026-10-20 1…](https://www.nowcoder.com/feed/main/detail/f5f6e17c6b064779be9121a88e771d1e) |
| 中国联通广西分公司 | AI 0／后端 1 | Java 后端／服务端 ×1 | 笔试 ×1 | [中国联通广西分公司｜Java 开发｜原帖发布于 2026-10…](https://www.nowcoder.com/feed/main/detail/9363faa95d3940149d6a4fad3c0ea84e) |
| 中核武汉 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [中核武汉－软件开发岗｜发帖人：在写周报的山羊很纠结｜原帖发布于…](https://www.nowcoder.com/feed/main/detail/4b2f931400214b74acb4ffdd7fb76e64) |
| 中电信量子科技 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [10.9-中电信量子科技-java开发一面｜发帖人：YukiY…](https://www.nowcoder.com/feed/main/detail/be8ac75a5f4042c990c523be5afc5cb5) |
| 中科星图 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [中科星图｜后端开发｜原帖发布于 2026-10-22 23:00](https://www.nowcoder.com/feed/main/detail/3871d10e9786458faf95ad62c680f643) |
| 中科曙光 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 一面 ×1 | [中科曙光 AI Agent 一面｜发帖人：小红不是绿｜原帖发布…](https://www.nowcoder.com/feed/main/detail/9ca655a5f5a9472da0c27670c8cc9d8c) |
| 中科芯 | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 笔试 ×1 | [1027 中科芯（算子）｜发帖人：镜子Miracoln｜原帖发…](https://www.nowcoder.com/feed/main/detail/5cbbfe5350b54cb98400bf13d45aea53) |
| 乐堡 | AI 1／后端 0 | 推荐／搜索／广告算法 ×1 | 一面 ×1 | [乐堡｜AI 应用开发四轮面试｜原帖发布于 2026-10-13…](https://www.nowcoder.com/discuss/939480702876123136) |
| 九方智投 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 一面 ×1 | [九方智投｜AI 应用开发（智能应用方向）一面｜面试日期 202…](https://www.nowcoder.com/discuss/941422536590434304) |
| 云徒 | AI 0／后端 1 | 全栈／通用软件开发 ×1 | 一面 ×1 | [云徒实习转正全栈开发一面｜发帖人：派大星062222｜原帖发布…](https://www.nowcoder.com/feed/main/detail/29677838e72a494299afa5d605a996f3) |
| 亚信 | AI 0／后端 1 | Java 后端／服务端 ×1 | 帖子未注明 | [亚信｜Java 面经｜原帖发布于 2026-10-19 14:…](https://www.nowcoder.com/discuss/941708782113939456) |
| 亿讯科技 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [亿讯科技面筋｜发帖人：dank1nggg｜原帖发布于：2026…](https://www.nowcoder.com/feed/main/detail/e636885e49574a3d852a724c73e83ee1) |
| 优博讯 | AI 0／后端 1 | 其他后端／软件开发 ×1 | HR面 ×1、一面 ×1、二面 ×1 | [优博讯软件开发面经｜发帖人：雷霆战马｜原帖发布于：2026-1…](https://www.nowcoder.com/feed/main/detail/afb1a9be80cf4b19b82a49b7e4209d37) |
| 传化智联 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [传化智联Java一面10.12｜发帖人：劝学爪喔｜原帖发布于：…](https://www.nowcoder.com/feed/main/detail/52fbdc53e752443e8d261246c7bcc491) |
| 传音控股 | AI 0／后端 1 | Go 后端／服务端 ×1 | 一面 ×1 | [传音控股｜Golang 一面｜原帖发布于 2026-10-26…](https://www.nowcoder.com/feed/main/detail/7baff56cb4d3450ebd2c2c7065407c6c) |
| 作业帮 | AI 0／后端 1 | Go 后端／服务端 ×1 | 一面 ×1、二面 ×1；OC／Offer／意向线索 1 条 | [作业帮Golang一二面（已oc）｜发帖人：lysheon｜原…](https://www.nowcoder.com/discuss/942819943425245184) |
| 佰聆数据 助理 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 一面 ×1 | [佰聆数据 助理AI应用开发工程师｜发帖人：睡不醒版｜原帖发布于…](https://www.nowcoder.com/feed/main/detail/3e95d47e9d4d40e09b1e5f2e8daf06c9) |
| 信锐网科 | AI 0／后端 1 | 其他后端／软件开发 ×1 | HR面 ×1、一面 ×1、二面 ×1 | [信锐网科秋招 软件开发｜发帖人：toM14｜原帖发布于：202…](https://www.nowcoder.com/feed/main/detail/44b0d5f7bdf84a2cb0f7461ba821de24) |
| 健康160 | AI 0／后端 1 | Java 后端／服务端 ×1 | 帖子未注明 | [健康160｜Java 开发实习电话面｜2026-09-18｜原…](https://www.nowcoder.com/discuss/943496145010020352) |
| 北京星龙数智科技 | AI 0／后端 1 | Java 后端／服务端 ×1 | 帖子未注明 | [北京星龙数智科技｜Java 后端实习面试复盘｜2026-05-…](https://api-cdn.nowcoder.com/feed/main/detail/124b6e9db981458e839e1771d9b4da04?sourceSSR=post) |
| 华勤 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1、二面 ×1 | [华勤｜IT 开发工程师一面｜原帖发布于 2026-10-27 …](https://www.nowcoder.com/discuss/941784760332963840) |
| 华钦科技／CLPS | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 帖子未注明 | [华钦科技 CLPS｜Agent 开发实习面试｜2026-10-…](https://www.nowcoder.com/feed/main/detail/9c022e75bbce4683985bee256e1eb8d0) |
| 华顺信安 | AI 0／后端 1 | Go 后端／服务端 ×1 | 笔试 ×1 | [华顺信安golang开发实习 VibeCoding笔试+面试｜…](https://www.nowcoder.com/discuss/940603493713207296) |
| 南方基金 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 一面 ×1、四面 ×1、笔试 ×1 | [南方基金 AI应用大模型方向 笔面试梳理｜发帖人：麻了啊｜原帖…](https://www.nowcoder.com/feed/main/detail/0d707380326e4d8cbd3fa310c3f6f441) |
| 友塔游戏 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [友塔游戏 服务端开发｜发帖人：代码练习生_code｜原帖发布于…](https://www.nowcoder.com/discuss/941015758404919296) |
| 启云方 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 一面 ×1、笔试 ×1 | [启云方｜AI 应用开发一面｜面试日期 2026-10-30](https://www.nowcoder.com/feed/main/detail/17d995811f6f4b509fdcef6389dcf54c) |
| 启元机器人 | AI 1／后端 0 | 多模态／视觉／语音／具身／自动驾驶 ×1 | 帖子未注明 | [启元机器人 机器人软件平台开发｜发帖人：评论是德国的｜原帖发布…](https://www.nowcoder.com/feed/main/detail/c01e635722d14d30b075667f721e56ff) |
| 哈尔滨工业大学（威海 | AI 1／后端 0 | 其他 AI 算法与数据岗位 ×1 | 帖子未注明 | [哈尔滨工业大学（威海）｜全栈开发面试｜原帖发布于 2026-1…](https://www.nowcoder.com/discuss/944674533917679616) |
| 商盟支付 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [商盟支付｜Java 开发实习一面｜原帖发布于 2026-10-…](https://www.nowcoder.com/feed/main/detail/2f4d1758eec043698c164af3d40ccaa5) |
| 国药控股广东生物科技 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 帖子未注明 | [国药控股广东生物科技｜AI Agent 面试｜面试日期 202…](https://www.nowcoder.com/feed/main/detail/18d271f86bda4d81afb30f02164352f1) |
| 多公司对照（美团／阿里） | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 二面 ×1 | [美团和阿里二面问题（主要都是在问nexus-agent-pro…](https://www.nowcoder.com/feed/main/detail/a9e773c96cae4a8ebbca23d84f59cb8c) |
| 天翼云 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [天翼云｜Java 一面｜原帖发布于 2026-10-26 11…](https://www.nowcoder.com/feed/main/detail/c90a58f37d564e4289f390de6ebe23e9) |
| 天翼视联 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [天翼视联 Java研发工程师 一面面经｜发帖人：抱月的樱｜原帖…](https://www.nowcoder.com/discuss/940732989581893632) |
| 太初 | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 一面 ×1 | [太初｜大模型算法一面｜面试时长 50 分钟｜原帖发布于 202…](https://www.nowcoder.com/feed/main/detail/115f19cdd18741238464efd4aa4a6044) |
| 安恒信息 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 一面 ×1 | [安恒信息｜Python Agent 开发实习一面｜面试约 30…](https://www.nowcoder.com/feed/main/detail/42ad85eefd20401a8a076203ec850175) |
| 安软 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 帖子未注明 | [安软｜AI 应用开发实习技术面｜2026-07-25](https://www.nowcoder.com/feed/main/detail/40920533fad14136bff01c3928c7e953) |
| 寰擎信息 | AI 0／后端 1 | Java 后端／服务端 ×1 | 帖子未注明 | [寰擎信息｜Java 开发｜面试日期 2026-10-29｜原帖…](https://www.nowcoder.com/feed/main/detail/8ca87f72070e49de8dcf8ce05ef5e3e1) |
| 岳阳小公司 | AI 0／后端 1 | Java 后端／服务端 ×1 | 二面 ×1 | [岳阳小公司｜Java 二面｜原帖发布于 2026-10-22 …](https://www.nowcoder.com/feed/main/detail/5b5c918c77d840c593d35438705b733e) |
| 巨人网络 | AI 0／后端 1 | 服务端基础设施／系统开发 ×1 | 一面 ×1 | [10.9巨人网络服务器开发一面｜发帖人：想要成为求职高手｜原帖…](https://www.nowcoder.com/feed/main/detail/908b4ac457ad4503aa0a66f37619b11d) |
| 平安银行 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [平安银行一面｜发帖人：音律｜原帖发布于：2026-10-13 …](https://www.nowcoder.com/feed/main/detail/b9278eb5974b4a189a1150c68cda0b00) |
| 广东亿迅科技 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [广东亿迅科技｜后台开发日常实习｜2026-10-27｜原帖发布…](https://www.nowcoder.com/feed/main/detail/7cfb34fbb0c14b39b92874e84cc4344e) |
| 广州卓越教育 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [广州卓越教育后端开发面经｜发帖人：墨子Mozi｜原帖发布于：2…](https://www.nowcoder.com/feed/main/detail/84ff04f6ff2c4db2bcb62ee60bd6a784) |
| 影石／Insta360 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 三面 ×1 | [影石 Insta360｜AI Agent 开发三面｜原帖发布于…](https://www.nowcoder.com/discuss/940356897104740352) |
| 微店 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 一面 ×1 | [微店｜AI 全栈一面｜原帖发布于 2026-10-16 16:…](https://www.nowcoder.com/discuss/940646573107650560) |
| 懂车帝 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [懂车帝后端开发秋招一面｜发帖人：DylanTheReal｜原帖…](https://www.nowcoder.com/feed/main/detail/f091d216802a4264a677c65982fb751a) |
| 拓璞数控 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [拓璞数控｜后端开发线下面试｜原帖发布于 2026-10-23 …](https://www.nowcoder.com/feed/main/detail/c282c8f3da3f44d29d90408f5ad6d10a) |
| 招银网络科技 | AI 0／后端 1 | Java 后端／服务端 ×1 | 二面 ×1 | [招银网络科技｜Java 二面｜原帖发布于 2026-10-20…](https://www.nowcoder.com/discuss/942118080807723008) |
| 摩尔线程 | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 一面 ×1 | [摩尔线程｜AI 算子库与高性能计算工程师一面｜面试约 1 小时…](https://www.nowcoder.com/feed/main/detail/8f03623a522e4c75a6391f9d3f721c7f) |
| 数字政通 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1、二面 ×1 | [数字政通｜开发岗位一面｜原帖发布于 2026-10-21 17…](https://www.nowcoder.com/feed/main/detail/f1c16b708f314732b27352d977c4858d) |
| 数盾股份 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 帖子未注明；挂／凉线索 1 条 | [数盾股份｜AI 应用开发实习｜2026-09-30](https://www.nowcoder.com/feed/main/detail/98d81ac1218340f39763399f11fca557) |
| 文远知行 | AI 1／后端 0 | 大模型算法／训练／后训练 ×1 | 一面 ×1 | [文远知行｜算法工程一面｜原帖发布于 2026-10-27 16…](https://www.nowcoder.com/discuss/944630571160829952) |
| 新东方 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [新东方Java开发工程师（AI Agent方向）一面｜发帖人：…](https://www.nowcoder.com/feed/main/detail/be13a125168546249689fa406527859a) |
| 新大陆集团 | AI 1／后端 0 | 推荐／搜索／广告算法 ×1 | 一面 ×1 | [新大陆集团｜大模型应用开发线下一面｜2026-06-15](https://www.nowcoder.com/feed/main/detail/1a85477771e0493086facc1e97cc3a48) |
| 星辉互娱 游戏 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [星辉互娱 游戏服务端｜发帖人：代码练习生_code｜原帖发布于…](https://www.nowcoder.com/discuss/945289366534881280) |
| 映客直播 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [映客直播｜后台开发转正实习一面｜原帖发布于 2026-10-2…](https://www.nowcoder.com/feed/main/detail/bfc42626374c48d3b904cddf8956b24e) |
| 景行锐创 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [景行锐创｜后端开发｜原帖发布于 2026-10-24 17:09](https://www.nowcoder.com/feed/main/detail/0b187fb07cdc4842ab88e66ab9a82912) |
| 智元机器人 | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 一面 ×1 | [智元机器人｜具身智能算法一面｜原帖发布于 2026-10-15…](https://www.nowcoder.com/discuss/940358189898280960) |
| 智加科技 | AI 1／后端 0 | 多模态／视觉／语音／具身／自动驾驶 ×1 | HR面 ×1、一面 ×1、二面 ×1、三面 ×1 | [智加 自动驾驶软件工程师｜发帖人：toM14｜原帖发布于：20…](https://www.nowcoder.com/feed/main/detail/26812880d26248e5a34b4358902509e8) |
| 曦望 Sunrise | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 一面 ×1 | [曦望 Sunrise｜高性能异构计算研究员一面｜2026-10…](https://www.nowcoder.com/feed/main/detail/caed883d565f427ba54e2fb5ffafe50f) |
| 曹操出行 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明；挂／凉线索 1 条 | [曹操出行后端实习面经｜发帖人：Pniubi｜原帖发布于：202…](https://www.nowcoder.com/feed/main/detail/63a82df55e034990a954ff48a264d500) |
| 最右 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [最右后端一面｜发帖人：歪waiy｜原帖发布于：2026-10-…](https://www.nowcoder.com/discuss/939961673719218176) |
| 杉川 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [杉川后端一面｜发帖人：歪waiy｜原帖发布于：2026-10-…](https://www.nowcoder.com/discuss/940640190928805888) |
| 杭州某小厂 | AI 1／后端 0 | 推荐／搜索／广告算法 ×1 | 帖子未注明 | [杭州某小厂｜大模型应用开发实习面试｜原帖发布于 2026-09…](https://www.nowcoder.com/feed/main/detail/b408252227d7435ca0d1a5ee940fa1a7) |
| 柏楚电子 | AI 0／后端 1 | Java 后端／服务端 ×1 | 终面 ×1 | [柏楚电子java终面｜发帖人：伯明翰123｜原帖发布于：202…](https://www.nowcoder.com/feed/main/detail/c09e8aff4d4b4ef882150275eddefbdc) |
| 某游戏公司 | AI 1／后端 0 | 多模态／视觉／语音／具身／自动驾驶 ×1 | 一面 ×1 | [某游戏公司｜AI Agent 应用开发一面（口腔医疗多 Age…](https://www.nowcoder.com/feed/main/detail/416c3118a9c84fe0a43dc00f9eb9bec2) |
| 模思智能（Moss | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 帖子未注明 | [模思智能（Moss）多模态voice相关测评｜发帖人：三本咋了…](https://www.nowcoder.com/feed/main/detail/f37ffb0525d6404b986e24f97225e909) |
| 欣旺达 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [欣旺达Java开发一面｜发帖人：牛客198246496号｜原帖…](https://www.nowcoder.com/discuss/939486691545436160) |
| 武汉亚信科技 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [武汉亚信科技｜后端开发｜原帖发布于 2026-10-22 23…](https://www.nowcoder.com/feed/main/detail/588918ea6b4d478b993f3fdf7f3705fa) |
| 汇川技术 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [汇川技术｜Java 后端一面｜2026-10-29｜原帖发布于…](https://www.nowcoder.com/feed/main/detail/6001b1123bff4e8f8b2cbae2887737b5) |
| 法本信息 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 帖子未注明 | [法本信息｜AI Agent 开发｜2026-07-24](https://www.nowcoder.com/feed/main/detail/d8f5de441b7a4f7ba32164ef37cce1fc) |
| 海底捞 | AI 1／后端 0 | 其他 AI 算法与数据岗位 ×1 | 一面 ×1 | [海底捞AI工程师实习生一面｜发帖人：ZenOngaku｜原帖发…](https://www.nowcoder.com/feed/main/detail/17ac832a4f644705a52b007f351bd485) |
| 深势科技 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [深势科技｜Java 后端一面｜2026-10-27｜原帖发布于…](https://www.nowcoder.com/feed/main/detail/5f05f981e7a94fdea443984f6cb47106) |
| 深圳客诺信息技术 | AI 1／后端 0 | 其他 AI 算法与数据岗位 ×1 | 一面 ×1 | [深圳客诺信息技术（武汉江夏）｜AI 产品全栈研发实习一面｜20…](https://www.nowcoder.com/feed/main/detail/1323d3769e6d415c91e062da3dd3fb87) |
| 深圳某小厂 | AI 0／后端 1 | Java 后端／服务端 ×1 | 帖子未注明 | [深圳某小厂｜Java 后端线上面试｜2026-03-16｜原帖…](https://www.nowcoder.com/feed/main/detail/9d65dcd114fa4667b73f866d8bc5d0a7) |
| 清微智能 | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 一面 ×1 | [清微智能｜高性能计算一面｜原帖发布于 2026-10-22 1…](https://www.nowcoder.com/feed/main/detail/d1a72fe70eb74446b8947a4648c7337a) |
| 游族网络 | AI 0／后端 1 | 服务端基础设施／系统开发 ×1 | 一面 ×1 | [游族网络 丨 服务器开发实习一面 10.12｜发帖人：兄弟别回…](https://www.nowcoder.com/feed/main/detail/6a813f34ff7a42d5bdc9f95525d426ef) |
| 烽火通信 | AI 0／后端 1 | Java 后端／服务端 ×1 | 笔试 ×1 | [烽火通信 软件开发java卷 1029笔试｜发帖人：唯你的长夏…](https://www.nowcoder.com/feed/main/detail/138bf4cb560d47bc8e7b525185c2b048) |
| 理想汽车 | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 一面 ×1 | [理想汽车｜算子方向一面｜2026-10-24](https://www.nowcoder.com/discuss/943400517017821184) |
| 百川云璟 | AI 0／后端 1 | Java 后端／服务端 ×1 | 帖子未注明 | [百川云璟｜Java 后端实习｜原帖发布于 2026-10-24…](https://www.nowcoder.com/discuss/941324379416166400) |
| 禾赛科技 | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 一面 ×1 | [禾赛科技｜AI Infra 一面｜2026-10-27](https://www.nowcoder.com/feed/main/detail/9223191e4b5f485aa0d83a3e7bd0b4dc) |
| 稳健医疗 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [稳健医疗面经｜发帖人：鱼专｜原帖发布于：2026-10-17 …](https://www.nowcoder.com/feed/main/detail/33c63a1139c64138b4a2b152f816c0e8) |
| 米哈游 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 帖子未注明 | [米哈游｜后端开发｜原帖发布于 2026-10-22 01:32](https://www.nowcoder.com/discuss/942594156583526400) |
| 美图 | AI 0／后端 1 | Go 后端／服务端 ×1 | HR面 ×1、一面 ×1 | [美图｜Go 后端日常一面｜2026-08-07｜原帖发布于 2…](https://www.nowcoder.com/feed/main/detail/20c309a52d8448209bc5a1c89b2ed4ec) |
| 联宝科技 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 帖子未注明 | [联宝科技秋招AI应用开发AI面面经｜发帖人：27届学院本誓死冲…](https://www.nowcoder.com/feed/main/detail/15a413ed04ef43e0a3061a82bd5ff6bb) |
| 航空工业／金航数码 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [10月12日 航空工业 金航数码 java开发工程师一面｜发帖…](https://www.nowcoder.com/discuss/939179064978309120) |
| 苏州睿芯 | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 一面 ×1 | [1009 苏州睿芯一面（算子开发）｜发帖人：镜子Miracol…](https://www.nowcoder.com/feed/main/detail/e364b45f08e24699865b8f19a56f49c4) |
| 荣耀 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 二面 ×1；OC／Offer／意向线索 1 条 | [荣耀｜二面｜原帖发布于 2026-10-20 18:43](https://www.nowcoder.com/feed/main/detail/c345cf4164564a37bc873a33d84b2701) |
| 莉莉丝 | AI 0／后端 1 | 服务端基础设施／系统开发 ×1 | 帖子未注明；挂／凉线索 1 条 | [莉莉丝｜服务器开发｜2026-09-24｜原帖发布于 2026…](https://www.nowcoder.com/discuss/932566419286290432) |
| 蔚来 | AI 1／后端 0 | AI 应用／Agent／RAG ×1 | 一面 ×1 | [蔚来｜AI 智能体应用研发一面｜原帖发布于 2026-10-26](https://www.nowcoder.com/feed/main/detail/c625966ca0b94facba8e18d9ad48e196) |
| 融通供应链 | AI 0／后端 1 | Java 后端／服务端 ×1 | 帖子未注明 | [融通供应链｜Java 后端开发｜原帖发布于 2026-10-3…](https://www.nowcoder.com/feed/main/detail/17434f82e2d94dca8ceefc05adc7600c) |
| 衡泰技术 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [衡泰技术｜Java 一面｜原帖发布于 2026-10-19 1…](https://www.nowcoder.com/feed/main/detail/c85e37ab35a6400581001204bcf404da) |
| 袋鼠云 | AI 0／后端 1 | Node.js 后端／服务端 ×1 | 一面 ×1；挂／凉线索 1 条 | [袋鼠云node.js后端一面（已挂｜发帖人：牛魔king｜原帖…](https://www.nowcoder.com/feed/main/detail/5e0f7654ba6a438292f049dbce5c17ca) |
| 视源股份／CVTE | AI 1／后端 0 | 多模态／视觉／语音／具身／自动驾驶 ×1 | 一面 ×1、笔试 ×1；挂／凉线索 1 条 | [视源股份 CVTE｜应用开发工程师一面｜面试日期 2026-1…](https://www.nowcoder.com/feed/main/detail/f2233c6940df4b42b818db288d59c232) |
| 贝壳 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [贝壳｜后端研发秋招一面｜面试时间 2026-10-19｜原帖发…](https://www.nowcoder.com/feed/main/detail/f294e92345f14ed3881a6c2f7c076449) |
| 赞同科技 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [赞同科技｜Java 后端一面｜原帖发布于 2026-04-21…](https://www.nowcoder.com/discuss/876195419062075392) |
| 超星 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1；挂／凉线索 1 条 | [超星｜Java 一面｜原帖发布于 2026-10-24 15:…](https://www.nowcoder.com/feed/main/detail/df3742117453450eb5afd50a876ef356) |
| 途虎 | AI 1／后端 0 | AI Infra／推理／算子／MLOps ×1 | 帖子未注明；OC／Offer／意向线索 1 条 | [途虎AI面（10.10）｜发帖人：艾坤日记｜原帖发布于：202…](https://www.nowcoder.com/feed/main/detail/a361f94bef3e45cab4adff6ffa3b8d9f) |
| 金银湖实验室 | AI 0／后端 1 | Java 后端／服务端 ×1 | 帖子未注明 | [金银湖实验室｜Java 开发面试｜2026-10-27｜原帖发…](https://www.nowcoder.com/feed/main/detail/d2b8b358524a4fa3b09fe7b2a408256b) |
| 零一万物 | AI 1／后端 0 | 大模型算法／训练／后训练 ×1 | 一面 ×1 | [零一万物 知识图谱算法实习生一面｜发帖人：ZenOngaku｜…](https://www.nowcoder.com/feed/main/detail/de81855bb25447bda52e11fe4d6af61d) |
| 高斯信息技术 | AI 1／后端 0 | 大模型算法／训练／后训练 ×1 | 一面 ×1 | [高斯信息技术，ai开发工程师，一面｜发帖人：匿名牛油｜原帖发布…](https://www.nowcoder.com/feed/main/detail/80a2ffb74adf42d9adec69ee3b7c73eb) |
| 高新兴科技集团 | AI 0／后端 1 | Java 后端／服务端 ×1 | 一面 ×1 | [高新兴科技集团JAVA开发实习转正一面｜发帖人：FZKkkkk…](https://www.nowcoder.com/feed/main/detail/345cb11c2a894d50a5ed3efc269ef1db) |
| 高驰 | AI 0／后端 1 | 全栈／通用软件开发 ×1 | 一面 ×1 | [高驰全栈开发面经｜发帖人：雷霆战马｜原帖发布于：2026-10…](https://www.nowcoder.com/feed/main/detail/6655306fcaba4873811c5db4b638625c) |
| 鸣鸣很忙 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [鸣鸣很忙丨后端开发管培生一面 10.16｜发帖人：兄弟别回头我…](https://www.nowcoder.com/feed/main/detail/ccf4ce1254c447229340e1170881baec) |
| 麒麟软件 | AI 0／后端 1 | 其他后端／软件开发 ×1 | 一面 ×1 | [麒麟软件｜后端研发工程师一面｜原帖发布于 2026-10-23…](https://www.nowcoder.com/feed/main/detail/dac0e63bf3014df387e37d39c165d813) |

## 后续新增记录的字段

每条新面经继续存入原始摘录一次，并给它打上可筛选字段：

- 公司与业务单元（未披露则标“未注明”）；
- JD 原称、标准 JD 桶；
- 校招／日常实习／社招，以及城市（原帖可见时）；
- 面试轮次、面试日期、原帖发布时间；
- 原帖明确写出的结果；
- 逐题保留的面试问题、追问、手撕题；
- 原帖 URL。

这样后续既能从公司桶看“这家公司有哪些岗位和轮次”，也能从 JD 桶横向比较“相近岗位实际问什么”。
