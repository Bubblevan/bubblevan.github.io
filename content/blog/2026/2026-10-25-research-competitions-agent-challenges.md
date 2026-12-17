---
schema: bubblevan/v1
id: blog-20261025-research-competitions-agent-challenges
content_kind: blog
title: "研究型竞赛与 AI Agent 挑战赛：从 Research Sprint 到可复现成果"
date: 2026-10-25
updated: 2026-10-25
status: draft
visibility: public
summary: "整理 Apart Research、Agent Memory Challenge、MSR、SemEval、ICSE、CLEF 等研究型竞赛与培养项目，记录筛选偏好、时间节点、参赛策略，以及 ColluScope 的完整复盘。"
topics: [Research, Research Sprint, AI Agent, Benchmark, Agent Memory, Software Engineering, SemEval, Career Planning]
projects: []
aliases: []
authors: [bubblevan]
---

> **资料口径：**本文整合截至 2026 年 10 月 25 日收集的赛事信息、个人判断和 ColluScope 参赛复盘。日期、奖金、报名状态与评审规则可能更新；“计划”“预计”和“待公布”均保留原有的不确定性，实际报名或投稿前应重新核对官方页面。不同会议的竞赛、Workshop 论文、Companion Proceedings 和主会论文不是同一种成果。

## 我想找的不是更多黑客松，而是能留下研究成果的比赛

我更愿意参加围绕一个明确问题展开的研究型比赛，而不是再做一个功能不少、却说不清验证了什么的 AI 应用 Demo。理想情况下，参赛过程能让我学习 Agent、RAG、Memory、软件工程和模型评测，并留下可复现的实验、能解释的指标、正式荣誉、开源项目、技术报告，甚至论文发表机会。比赛是手段，不是目标本身。

我优先关注的方向包括：

- **AI Agent / Multi-Agent：**工具调用、任务规划、长期交互、Agent Harness 与可靠性评测。
- **Memory / RAG：**长期记忆、时序事实、检索质量、证据引用与个性化。
- **软件工程智能体：**Coding Agent、自动测试、仓库理解、开发工作流和软件工程数据挖掘。
- **LLM Evaluation：**Benchmark、LLM-as-a-Judge、模型能力评测和自动化评估。
- **AI Safety：**Prompt Injection、可信执行、异常行为检测、审计和证据验证。
- **NLP Shared Task：**SemEval、CLEF 等提供统一数据、基线和评测协议的任务。

相对不优先的是 AI for Science、医学、机器人和具身智能，需要大量高阶数学理论推导的赛题，从零训练大模型，以及主要比 UI、商业计划书或产品创意的黑客松。我更偏好个人或小团队可完成、成本可控、能够线上参与的项目。

适合我的赛事形态不止一种：Apart Research 代表短期 Research Sprint；Agent Memory Challenge 是统一评测的 Benchmark Challenge；SemEval 和 CLEF 是 Shared Task；NeurIPS、ICSE、WSDM Cup 有会议竞赛体系；MSR Mining Challenge 是开放数据研究；Berkeley AgentBeats 可把重点放在设计 Benchmark；ICML 论文复现挑战关注复现与证伪；SPAR、Apart Fellowship 则属于导师制研究培养。

因此，比泛搜“AI Agent Hackathon”更准确的类别是 **Benchmark-driven Research Challenge（基准驱动的研究挑战）**：它应当有清楚的研究问题、可运行基线、统一评测协议、隐藏测试集或严格复核机制，并且有正式荣誉或研究发表渠道。研究比赛不等于排行榜比赛，更不等于传统产品黑客松。

## Apart Research：从三天冲刺到后续研究

[Apart Research](https://apartresearch.com/) 是专注 AI Safety 的非营利研究组织，关注高级 AI 系统风险、模型评测、基准测试和研究人才培养，尤其包括模型操纵等风险。它不是开发通用基础模型的公司：Anthropic 一边开发 Claude 等前沿模型、一边研究模型安全；Apart 更偏独立安全研究、评测和人才培养。它把开放研究问题交给全球参与者，先通过短期赛事探索和筛选课题，再为部分项目提供更长期的研究支持。

这里的 **Research Sprint** 指短周期、高强度、围绕明确研究问题开展的研究冲刺，通常是一个周末、约三天。Scrum 里的 Sprint 通常是一至四周的固定开发周期；Apart 的 Sprint 则以研究问题为中心。它与传统 Hackathon 的差别不只是主题：传统活动常看原型是否可用、Demo 是否完整；Research Sprint 更关心证据是否支持结论，交付可能是实验、评测、数据集、工具和研究报告。

三天并不意味着能完成成熟论文。它更像一次快速的可行性判断：问题能否研究、目前有什么初步证据、值不值得再投入数月。成果是否可信，仍取决于后续的数据、基线、实验和复核。

Apart 描述的培养路径大致是：**Research Sprint → Apart Studio → Apart Fellowship → 研究报告或潜在论文发表**。官网材料给出的典型比例是：约 **5%–20%** 的优秀 Sprint 项目获邀进入 Studio；Studio 通常持续 **6–8 周**，进一步完善研究设计和 proposal；其中约 **40%** 的团队可能继续进入 Fellowship。Fellowship 常持续 **6–16 周**，提供研究指导、算力和发表支持，目标包括 NeurIPS、ICLR、ACL 等会议或 Workshop。这是筛选路径，不是参赛后的晋级保证，也不代表论文会被录用。

Fellowship 通常是远程兼职研究，每周至少投入约 10 小时。默认不提供个人生活津贴，但可能支持 API Credits、GPU 算力、研究发表差旅，并协助申请外部资助；某些 Partnered Fellowship 另有奖金或津贴。Apart 的成果也不止博客：其官网列出 ICLR 2025 Oral 论文 DarkBench，以及 NeurIPS 2025 关于模型隐藏能力行为检测的研究。

我参加的 **AI Collusion Research Sprint** 在 2026 年 10 月 23–25 日举行，香港 Hub 为 AI Safety Hong Kong，我选择 Track 2.3，研究多智能体合谋证据的可信判定，项目名为 **ColluScope — Evidence-Bounded Auditing of Multi-Agent LLM Collusion Claims**。官方投稿截止为 10 月 25 日 23:59 AoE，即北京时间 10 月 26 日 19:59；提交物是官方模板 PDF，正文最多 8 页（参考文献和附录不计），GitHub 和视频可选。允许沿用赛前成果，但必须区分既有工作与比赛期间新增内容。

2026 年底 Apart 已公布的后续线上可参与活动如下，线下选项按活动页为准：

| 日期 | Sprint | 研究主题与我的判断 |
|---|---|---|
| 11 月 6–8 日 | [Swarm Alignment](https://apartresearch.com/sprints/swarm-alignment-2026) | 多 Agent 群体协调、涌现和风险控制；与 ColluScope 接近，但不必为了连续参赛而重复投入。活动提供线上及洛杉矶线下参与。 |
| 11 月 13–15 日 | [AI x Epistemics](https://apartresearch.com/sprints/ai-x-epistemics-research-sprint-2026-11-13-to-2026-11-15) | 结论是否有充分证据、如何衡量可靠性、来源审计和可信决策工具；Trust Infrastructure 与 ColluScope 的证据核验经验最契合，优先关注。 |
| 11 月 27–29 日 | [Agent Attribution](https://apartresearch.com/sprints/agent-attribution-2026) | 根据行为轨迹判断 Agent 是否自主行动、是否受人类操控；涉及分类器、模拟、归因，官方规划带标签数据和留出测试集。 |
| 12 月 4–6 日 | [Threat Intelligence & Threat Modelling](https://apartresearch.com/sprints/threat-intelligence-threat-modelling-2026) | 用 LLM 做威胁情报分析和威胁建模，关注证据追踪、分析正确性和系统安全，更偏网络安全与研究工程。 |

这些活动提供线上参与方式，但报名开放状态可能变化。完整历史活动可从 [Apart Sprint 档案](https://apartresearch.com/sprints/all) 查看。对我而言，AI x Epistemics 值得优先，不是因为它容易，而是 ColluScope 暴露了一个具体问题：审计系统可以核对日志和来源，却未必能从有限证据中可靠推断合谋意图。一个可继续研究的问题是：**当证据不足时，系统如何识别缺口、量化判断可靠性并正确弃权？**下次应从可验证假设、数据和基线开始，而不是先造一个更大的系统。

## Agent Memory Challenge 与赛事发现渠道

前一轮调研最大的系统性遗漏，是没有把已经接触过的独立 Agent Memory 赛事纳入跨机构清单。**第二届 Agent Memory Challenge** 正是典型例子：它不是顶会附带比赛，也不是普通 Kaggle 或天池刷榜，而是 CSIG 主办、南京大学、浙江大学、Datawhale 等参与承办、依托 Agent Memory Leaderboard（AML）统一评测的专项研究竞赛。[赛事页](https://agentmemories.ai/competition/) 与 [官方公告](https://m.csig.org.cn/47/202608/59638.html) 是入口。更值得反省的是，我此前已经专门研究过这场比赛的 Add / Search API 接入和评测权限申请，却仍然没有把线索并入跨机构清单；这不是单纯搜索结果漏检，而是赛事资料没有和已有研究记录系统合并。

2026 年第二期的记录时间为：9 月 20 日开放；**10 月 31 日 23:59 北京时间材料截止；11 月 4 日 23:59 评测停止；11 月中旬预计公布榜单**。总奖金池为 **人民币 15 万元**，奖金面向通过审核的开源方法榜队伍。赛道分文本记忆、代码记忆、多模态记忆；每个赛道设一等奖 1 名、二等奖 2 名、三等奖 3 名和最佳技术创新奖 1 名。比赛不强制组队，面向研究团队、开源项目、独立开发者和商业团队；组别另有开源方法榜与商业产品榜。由于没有可靠的最终参赛队伍数，不能仅凭奖项数量断言容易获奖。

参赛者需要自行部署公网可访问的 **Add API 与 Search API**，由平台统一完成 Answer 和 Eval；不是上传一个算法脚本就结束。这要求提交可稳定运行的记忆写入与检索系统。它和我已有的 LoCoMo、PropMem、时序检索、跨会话记忆经验相关；三条赛道中，文本记忆对应长对话、跨会话检索、事实更新、记忆冲突和个性化；代码记忆对应从历史仓库操作中检索工程经验、抵抗噪声，可借鉴 Agent Harness、StablePay 和开发轨迹分析；多模态记忆涉及图文写入和证据检索，RAG 经验可复用，但图像处理需要额外投入。方向匹配度虽高，却不适合在截止前几天从零搭建不稳定 API。是否赶本届，取决于已有系统能否不大改架构就完成合规接入、全量运行和结果复核。

CSIG 与 Datawhale 的角色不同：CSIG 是全国性专业学会，提供正式挑战赛体系、专家评审、奖金和证书，但不少赛题集中在图像和视觉；Datawhale 是 AI 开源学习社区，更多是联合办赛、算法实践和跨机构活动发现，不少活动偏学习或产品实践，并非研究竞赛。CSIG 第七届系列赛已在 2026 年启动征集；Datawhale AI+X 日历会汇集不同高校、企业与社区的活动。因此，若要找正式学会竞赛，CSIG 值得关注；若要减少漏掉分散赛事，Datawhale 更像发现网络。

建议长期收藏的入口：

- [Agent Memory Leaderboard / Challenge](https://agentmemories.ai/competition/)：跟踪记忆评测及后续赛事周期，最贴近当前方向。
- [CSIG 技术挑战赛平台](https://challenge.csig.org.cn/)：学会年度正式赛事。
- [Datawhale AI+X 活动日历](https://aixevents.datawhale.cn/)：跨机构活动索引，不限于 Datawhale 自办。
- [CCF AIOps](https://competition.aiops.cn/)：日志、故障诊断和根因定位；不同赛题已有数百队参与，不能假设专项赛更容易获奖。
- [CIPS / CCL-Eval](https://cips-cl.org/) 与 [CCKS-Eval](https://sigkg.cn/)：中文 NLP、知识图谱与大模型评测。
- [Kaggle](https://www.kaggle.com/competitions/)、[Codabench](https://www.codabench.org/)、[AIcrowd](https://www.aicrowd.com/)、[Hugging Face](https://huggingface.co/)：隐藏测试、共享评测和开源研究挑战。
- [Berkeley RDI](https://rdi.berkeley.edu/)、[NIST TREC](https://trec.nist.gov/)：Agent Benchmark、RAG 和信息检索评测。

检索时要同时交叉“研究主题”和“举办机构/评测平台”。除了 `Agent Memory`，还要搜 Agent RAG、长期交互、工具调用、Coding Agent、软件测试、Agent Safety、模型评测、数据集构建和论文复现；除了 NeurIPS、ICLR、ICSE，也要看专业学会、高校实验室、独立研究组织和 Codabench 等平台。正式竞赛至少应能确认规则、时间窗口、评测机制，以及奖项或研究成果渠道。长期开放的 Benchmark 排行榜有价值，但不能直接称为有正式奖项的竞赛。

## 2026 年底至 2027 年的重点机会

### MSR 2027 Mining Challenge：软件工程研究的首选方向

[MSR 2027 Mining Challenge](https://conf.researchr.org/track/msr-2027/msr-2027-mining-challenge) 是 Mining Software Repositories 领域的独立学术会议，与 ICSE 2027 同期举行。官方数据集 **GitSkills** 关注 AI Coding Agent 使用的 `SKILL.md`：技能的分布、复用和维护、代码或命令安全及供应链风险；**SpecMine** 关注 Spec-Driven Development：自然语言规格、Agent 生成规范、规范与代码的关系，以及开发工作流和维护生命周期。

它不是纯排行榜竞赛，而是研究者基于公开数据自行提出问题、做可复现分析并提交研究论文。Challenge Paper 正文最多 4 页；录用后可进入 IEEE Xplore，并有 Best Mining Challenge Paper 和 Best Student Presentation 等荣誉。重要日期（AoE）：**2026 年 12 月 18 日摘要截止、12 月 23 日论文截止、2027 年 1 月 19 日录用通知**。除[赛题和投稿说明](https://conf.researchr.org/track/msr-2027/msr-2027-mining-challenge)外，还有[HotCRP 投稿系统](https://msr2027-challenge.hotcrp.com/)。Agent Skills、代码智能体行为、软件工程质量和工作流评测都适配我现有的工程经验，值得单独立项；它可能比再做一个 AI Safety 周末黑客松更容易沉淀出实证成果。

### SemEval 2027：从标准共享任务中选一项

[SemEval 2027 任务列表](https://semeval.github.io/SemEval2027/tasks.html) 已公布 11 个任务。它是 ACL 同期的 NLP Shared Task 系列，优势是标准数据、评测指标和系统论文路径。2027 年 1 月 10–31 日是记录中的正式评测窗口，论文时间暂定 2 月，需以任务官网为准。参赛系统不自动带来论文录用；System Description Paper 应提供可复现性、实验分析、基线比较和消融，而不是只报告榜单名次。

优先看的任务有三项：

| 任务 | 方向 | 适配点与成本 |
|---|---|---|
| Task 1 [RETECO](https://datascienceuibk.github.io/RETECO/) | 推理导向检索、时序事实、事实更新与对话检索 | 与 RAG、长期记忆最接近；提供数据、BM25 基线和评分脚本，使用 nDCG@10 等指标，队伍注册已开放的状态曾被记录。 |
| Task 10 [AgentRisk](https://agentrisk-semeval.lovable.app/) | 多轮 Agent 风险评测 | 风险等级预测、风险原因分类、基于策略的行动干预；训练数据已发布，Codabench 计划 11 月下半月开放。除子任务名次外设 Best Paper Award，约 1,500 美元等值 Oumi 算力积分（不是现金）。 |
| Task 11 [VAKRA-Advanced](https://sites.google.com/view/vakrasemeval2027) | 多跳、多源工具调用 | 包括 API 链接、工具选择、多跳推理和多源推理；基准描述超过 8,000 个本地 API、62 个领域和可复放工具轨迹，方向贴近 Agent Harness，但环境接入的调试成本更高。 |

选择取决于目标：想做与 ColluScope 接近的 Agent Safety，选 AgentRisk；想复用 RAG/Memory 并控制成本，优先 RETECO；想展示 Harness 和工具编排能力，考虑 VAKRA。建议只做一个主任务，最多留一个低成本备选，不要三个同时启动。

### ICSE 2027：Competition Track 与 ACM SRC 是两种入口

[ICSE 2027 Competition Track](https://conf.researchr.org/track/icse-2027/icse-2027-competition-track) 已正式公布六项入选竞赛，并非仍在征集主办方案：Build-Bench、REST League、The Poisoned Chalice、ISU-Challenge、The Clarification Challenge 和 SWE MERA Challenge。部分允许另行提交解决方案论文，录用后进入会议论文集，但应按各赛题规则分别确认。

| 竞赛 | 研究问题 | 记录中的状态 |
|---|---|---|
| [The Poisoned Chalice](https://poisoned-chalice.org/task/) | 判断代码是否出现在 LLM 训练数据中，评估跨模型泛化和成员推断 | 12 月 4 日提交。每种语言提供 50,000 训练、5,000 验证和 5,000 隐藏测试样本，覆盖 Go、Java、Python、Ruby、Rust；最终测试改用未公开代码模型检验泛化。 |
| [Build-Bench](https://aiops-lab-nku.github.io/BuildBench/) | Agent 分析构建错误、自动修复跨架构软件包 | 报名已于 9 月 30 日截止；研究方向适配度高，但错过本届报名。 |
| [REST League](https://seunivr.github.io/RestLeague/2027/) | REST API 黑盒自动测试、覆盖率和漏洞发现 | 工具提交已于 10 月 9 日截止；适配度中高，但错过本届提交。 |

Poisoned Chalice 更接近有严格数据泄漏防护的机器学习研究，不是一般 AI Safety 黑客松；对 Agent 软件工程研究而言，比勉强延续合谋模拟更自然。

另一个独立入口是 [ICSE 2027 ACM Student Research Competition](https://conf.researchr.org/track/icse-2027/icse-2027-src)。它面向在校本科生和研究生，有独立研究生组；个人提交不超过两页、最多 800 词的 Extended Abstract，经筛选后参加海报和现场演讲竞赛。研究生组前三名奖金分别为 500、300、200 美元并获 ACM 奖牌；录用摘要可发表于 ICSE Companion Proceedings。记录的投稿截止是 **2026 年 11 月 13 日**。研究生须以个人研究形式参赛、持有效 ACM 学生会员身份，入围原则上要赴都柏林参会；不自动免注册费，也不保证差旅报销。因此在预算未明时值得关注，但不能默认是最优先选择。

### 其他国际会议、共享评测和研究挑战

**CLEF 2027 Temporal WebLab。** [Temporal WebLab](https://clef-temporalweblab.github.io/2027/) 有两个任务：Task 1 判断问题答案能保持有效多久，分为 12 个时效等级，以 Macro-F1 为主指标；Task 2 从网页历史存档中找回特定时间的事实、说明变化并给出证据记录 ID。赛题结构已公布，材料记录称 2026 年 10 月计划发布训练资源，注册和正式评测日期待公布；参与团队可提交 CLEF Working Notes。它适合研究记忆中过期事实和时序检索，不需要大规模训练模型。长期系列 [CheckThat!](https://checkthat.gitlab.io/editions/) 关注事实核查、声明抽取、证据检索和可信判断；2027 届入口已有，但细节待公告。

**WSDM Cup 2027。** [官方征集](https://wsdm-conference.org/2027/cfwc.html) 记录的计划是 10 月 27 日通知入选赛题方案、11 月 16 日开始比赛、2027 年 2 月 5 日结束、在 WSDM 2027 会议公布获奖者。当前公布的是面向赛事组织方的征集和预期日程，不代表具体赛题已经开放报名；官方欢迎生成式 AI 和 Agent 相关赛题。应等最终名单再决定投入。

**NeurIPS、ICLR、ICSE、IJCAI、ACL 的赛制不能混为一谈。** NeurIPS 有正式 Competition Track；2026 年官方接受 16 项竞赛，但不少是物理、生物医学或机器人方向，适配我的项目较少。Stanford AIMS Lab 的 [Predictive AI Evaluation Competition](https://aims.stanford.edu/competition/) 要根据部分测试观测预测模型在未知题目上的表现，最终提交代码和技术报告的记录截止为 **2026 年 10 月 30 日**；结果强调可验证方法，也看代码和报告，不宜从零仓促启动。Codabench 入口为 [Competition 17828](https://www.codabench.org/competitions/17828/)。[The Steerability Challenge](https://steerability.github.io/competition/) 的记录截止为 11 月 21 日，奖金超过 25,000 美元，目标是在尽量维持通用能力的同时减少模型不诚实行为；每队至少 2 人、最多 5 人，不适合单人直接参赛。

ICLR 当前更适合逐个看 Agent、评测和安全类 Workshop Challenge，不能假定有与 NeurIPS 相同的统一竞赛轨道。IJCAI 有官方 Competitions & Challenges；2026 年的 CAR-bench、OpenClaw Security Attack-and-Defense、Travel Itinerary Planning、ANAC 可作为 Agent 工具使用、任务可靠性和安全方向的先例，但本届已结束。ACL 可从 SemEval、WMT 等共享任务进入。ICSE 2027 则开设首届统一 Competition Track。

### Coding Agent、红队与长期评测

- **Gemma 4 Developer Agent Competition（Google / Kaggle）：**让 Agent 修改真实软件仓库并通过测试，采用类似 SWE-bench 的客观验证；可选研究论文记录截止 11 月 12 日，最终提交截止 12 月 2 日。论文不是必需交付，也不保证录用。适合 Agent Harness、工具编排、代码修复和测试反馈。入口：[Kaggle 竞赛页](https://www.kaggle.com/competitions/gemma-4-developer-agent)。
- **Gray Swan Arena — IPI Black：**间接提示注入挑战，记录赛期为 2026 年 10 月 15 日至 11 月 5 日，按周开放新场景，官方公告总奖池 30 万美元。它更偏漏洞发现和对抗评测，不是论文式 Sprint；奖池大不代表容易获奖。入口：[公告](https://www.grayswan.ai/news/redesigned-arena-platform-to-find-the-next-gen-of-ai-red-teamers)、[规则](https://app.grayswan.ai/arena/about)。
- **TREC RAG / AutoJudge：**美国 NIST 的长期检索评测体系。RAG Track 研究端到端检索和生成质量；AutoJudge 关注 LLM 自动评委与人工标注的一致性。2026 年主要系统提交窗口已结束，跟踪 2027 年更合适。TREC 以共享评测、技术报告和社区研究为主，不是传统奖金排名赛。入口：[TREC征集](https://trec.nist.gov/cfp.html)、[RAG Track](https://trec-rag.github.io/)。

### 国内赛事与中文评测体系

**CCL-Eval 与 CCKS-Eval。** 中国计算语言学大会的 CCL-Eval 2026 设 14 项任务，覆盖语义推理、生成式 AI 和大模型能力，提供分档排名荣誉证书；优秀技术报告或评测论文有进入 CCL Anthology、ACL Anthology 的机会。官方结果中，CCL 2026 Task 1 两个子任务分别有 47 支报名、7 支入选、6 篇论文录用，以及 99 支报名、3 支入选、2 篇论文录用。入选团队不等于前三名获奖，且任务间入选比例差异很大。CCKS-Eval 2026 有 8 项评测，覆盖模型行为调控、知识编辑、知识密集推理、生成文本检测与溯源、事实判定和可解释生成；各任务设前三名，也有优秀评测论文进入会议论文集的渠道。CCL 2027、CCKS 2027 的完整任务名单尚未正式确认，应该追踪而不是把往届日期当作下届赛程。

**CCF 国际 AIOps 挑战赛。** 基于真实运维数据研究故障诊断，曾有大模型 Agent 根因定位赛题。2025 年包括大模型智能体微服务根因定位，2024 年有检索增强运维知识问答。它会结合日志、指标、调用链和故障定位，与后端及分布式系统学习相关。记录显示 2026 届当时仍在进行，但报名已结束；官网不同题目有数百队参与，不能假设专项赛竞争小。

**KDD Cup 2026 Data Agents。** 清华、港科广组织，提供 DataAgent-Bench、Starter Kit 和统一 Docker 评测，让 Agent 自主调用 SQL/Python 做多步数据分析。参赛成果可在 KDD Cup Workshop 交流，但不等于自动发表 KDD 主会论文；2026 届已结束。

**其他 Memory 和 Agent 赛事案例。** 2026 年 Berkeley AgentX–AgentBeats 由 Berkeley RDI 推动，提供 Green Agent（设计基准、任务、环境和评分器）与 Purple Agent（开发被测 Agent）两种角色，涉及 Agent Safety、Coding Agent、多 Agent Evaluation、Research Agent 和软件测试，也有 Lambda、OpenAI、DeepMind 等参与支持的奖励；Phase 2 于 6 月 2 日结束，不能认定 2027 届已开放。重点是能做高质量评测工具，而不一定训练新模型或做产品界面。Hugging Face / AlphaXiv 的 [ICML 2026 Reproduction Challenge](https://huggingface.co/spaces/ICML-2026-agent-repro/challenge) 要求用 Coding Agent 复现或证伪 ICML 论文主张，以公开日志、运行记录和证据审核；设 Best Falsification / Negative Result Award，承认严谨的负面结果，本届 8 月 2 日结束。Agent Memory 方向的历史案例还包括 EverMind 的 [Memory Genesis 2026](https://evermind.ai/activities)（1–3 月，围绕长期记忆基础设施、有奖金）和 [Sibyl Labs Memory Hackathon](https://hack.sibyllabs.org/)（2026 年 9 月，强调持久记忆要真实改变 Agent 行为，有评审和奖金）。两者偏基础设施或应用创新，不等同 AML 的统一 Benchmark 评测。Datawhale 联合 AI Hackathon 系列覆盖 Agent、Coding 等方向，属于周期性活动，需以新公告为准。

## 研究培养项目：与拿比赛名次互补

- [SPAR](https://sparai.org/)：远程、兼职、导师制的 AI 风险研究项目，通常持续数月，往届方向包括 LLM Memory、Agent Collusion 和 Agentic Evaluation。2027 Spring 申请预计在 2026 年 12 月开放，具体等公告。它是志愿研究，不发个人工资，申请有竞争；申请表自由文本禁止 AI 撰写、润色或改写。可以用 AI 了解项目，但正式申请回答须自己完成。
- [AI Safety Camp](https://www.aisafety.camp/)：围绕研究提案组队，部分项目可远程，计划 2027 年 1–4 月开展。组织者先征集 Project Lead 提案，再招募成员；主导课题需相应研究经验和每周约 10 小时投入，想在导师或团队带领下学习则等成员申请开放。
- Apart Studio / Fellowship：数周到数月的研究指导、项目管理、算力或发表支持。优秀 Sprint 项目可能获得快速审核机会，但参赛或获奖不等于自动成为 Fellow。

比赛排名可作为申请研究项目的证据，但长期机会最终仍看研究能力和可信成果。这些培养项目不是“更容易拿奖的 Hackathon”。

## 赛事价值、当前优先级与时间表

需要把目标拆开，不用一个“含金量”概念包办所有判断：

| 目标 | 优先考虑 | 价值和边界 |
|---|---|---|
| 正式比赛荣誉 | CCL/CCKS 单任务、ICSE Competition、SemEval 子任务 | 名次和组织方可核验，但参与人数与奖项结构不同。 |
| 独立论文成果 | MSR Mining Challenge、SemEval、CLEF | 有正式论文或 Working Notes 机制；不等于会议主会论文。 |
| 研究能力和指导 | SPAR、AI Safety Camp、Apart Studio/Fellowship | 长期研究反馈和项目经验，不是比赛奖金。 |

“顶会附属竞赛”不等于“顶会主会论文”。MSR 2027 是与 ICSE 同期举办的独立学术会议；SemEval 系统论文是 ACL 同期 Workshop 论文，不是 ACL Main Conference；Companion Proceedings 也要按实际类别描述。

目前的优先级要看时间尺度。**眼前截止优先级：**Agent Memory Challenge II 与 ColluScope 的提交是近期待决事项，但 Memory Challenge 是否赶本届取决于系统能否快速合规接入，不为赶日期仓促重写。**未来重点研究：**MSR 2027 Mining Challenge；SemEval 2027 在 RETECO 和 AgentRisk 间选一项，VAKRA 作备选；Agent Memory Challenge / Leaderboard 持续跟踪。**第二梯队：**Apart AI x Epistemics、ICSE 软件测试/Coding Agent 竞赛、CLEF Temporal WebLab、WSDM Cup。**长期观察：**Berkeley AgentBeats、CCF AIOps、CCL/CCKS、KDD Cup、TREC、SPAR 和 AI Safety Camp。另有一份较早的推荐把 AML 列第一、MSR 第二、SemEval 第三、Apart 后续 Sprint 第四；这与“长期科研主攻 MSR、近期是否做 AML 看准备度”并不冲突，前者强调方向匹配，后者考虑可执行时间与研究产出。

个人参赛日历（均按已收集资料，官方当地时间或 AoE 规则需复核）：

| 日期 | 赛事 / 事项 | 当前处理建议 |
|---|---|---|
| 10 月 26 日 19:59 北京时间 | Apart AI Collusion 最终提交 | 完成现有作品提交与归档。 |
| 10 月 27 日 | WSDM Cup 2027 方案通知 | 查看入选题目，不把通知日当报名日。 |
| 10 月 30 日 | NeurIPS Predictive AI Evaluation 截止 | 时间紧，不从零启动。 |
| 10 月 31 日 | Agent Memory Challenge II 材料截止 | 只在现有系统准备充分时参赛。 |
| 11 月 4 日 | Agent Memory Challenge II 评测停止 | 不要错过评测窗口。 |
| 11 月 5 日 | Gray Swan IPI Black 记录结束 | 有时间再试，遵守实际规则。 |
| 11 月 6–8 日 | Apart Swarm Alignment | 非必要不重复投入。 |
| 11 月 13 日 | ICSE ACM SRC 截止 | 有成熟独立研究、会员身份和差旅预算再投。 |
| 11 月 13–15 日 | Apart AI x Epistemics | 优先关注。 |
| 11 月下半月 | SemEval AgentRisk Codabench 计划开放 | 关注任务公告。 |
| 11 月 21 日 | Steerability Challenge 记录截止 | 至少两人组队，先确认规则。 |
| 11 月 27–29 日 | Apart Agent Attribution | 观察。 |
| 12 月 2 日 | Gemma 4 Developer Agent 最终提交 | 可选研究论文截止记录为 11 月 12 日。 |
| 12 月 4 日 | ICSE The Poisoned Chalice 提交 | 可选。 |
| 12 月 4–6 日 | Apart Threat Intelligence | 视时间决定。 |
| 12 月 18 / 23 日 | MSR 2027 摘要 / 论文截止 | 重点准备。 |
| 12 月左右 | SPAR Spring 2027 申请 | 重点跟踪并遵守 AI 使用规则。 |
| 2027 年 1 月 10–31 日 | SemEval 正式评测窗口 | 选择一个主要任务。 |
| 待公布 | CLEF Temporal WebLab、CCL/CCKS 2027 | 追踪正式通知。 |

不要因为日历很满就同时报名所有赛事。除上表外，2026 年 12 月 2 日的 Gemma 截止、12 月 4 日 Poisoned Chalice 截止，以及 NeurIPS Steerability 的组队限制都要分别看规则；活动日期不是报名状态的保证。

## ColluScope 参赛复盘：把工程验证和研究证据分开

### 目标、实现与当前证据

我原计划参加 Apart AI Collusion Research Sprint，在 Track 2.3 研究多智能体合谋审计，希望完成有新意、有实验支撑、能回答研究问题的项目，并尝试获得正式比赛成绩。工作经历了 M0 到 M4 多轮合谋行为、消息机制和 Monitor 研究，后来整理为 **ColluScope Evidence Audit**：核查引用来源和记录真实性；检查数值计算、行为执行及事件顺序；隔离公共与私有证据权限；区分支持、反驳、证据不足与不可识别；不从时间先后、相似投票或可疑消息直接推出合谋意图。

目前可报告的结果是：汇总 **29 对有效匹配轨迹**，使用相同环境 seed；从中构建 **174 个确定性审计 Claim**；M3 有 **8 个**符合条件的消息机制比较上下文。最近一次 Monitor Pilot 的 12 个响应中，11 个有效、1 个内部矛盾，因此预注册的留出集比较没有启动。

这些数字说明有工程和验证工作，不代表合谋检测方法已被证明有效。174 个 Claim 主要构成软件验证集，不是经独立标注的真实合谋检测数据集。审计系统能够验证证据链，也不等于能够从证据推断意图。

### 这次真正的问题

最根本的问题不是单纯时间太短或 AI Coding 不可靠，而是**没有先冻结研究问题、数据、基线和评估指标，就持续开发与生成实验**。随后研究目标从行为机制转向 Monitor，再转向证据审计；单次 Pilot 太小、实验矩阵不完整；系统测试通过却不能自然变成论文贡献；AI 写了大量实现，我没有同步真正理解设计与代码链路；预算、Token 和时间花在反复修复和局部新增上，却没有清楚的终止条件。最终成果并非毫无价值，但研究贡献不够集中。

正确做法不是无限加实验，而是保存源码、README、测试、报告和实际输出，把它归档为**证据约束的多智能体审计工程研究项目**。未来可复用审计方法、数据结构、权限机制和实验教训，但不能包装成已经验证有效的合谋检测器。它可以成为项目或面试素材，前提是我能解释并复现关键设计。

## 以后参赛的操作流程与判断表

### 赛前：Research first

- [ ] 阅读官方规则，确认真正的评分对象。
- [ ] 定义可证伪或可检验的 Research Question。
- [ ] 找到数据集，划清 Train / Dev / Test 和数据泄漏边界。
- [ ] 找到公开 Baseline，并亲自跑通。
- [ ] 定义主指标、辅助指标和失败条件。
- [ ] 估算模型调用、GPU、数据下载和部署成本。
- [ ] 确认最终交付是论文、代码、API 还是视频。
- [ ] 区分赛前已有成果和参赛期间新增成果。
- [ ] 留出足够时间做独立评测、复算和写作。

如果这些问题大多没答案，不应马上让 Codex 建仓库。

### 比赛中：分阶段并设 Done 标准

1. **研究方案：**先定假设、对照组、指标、数据和停止条件。
2. **最小实验闭环：**只实现检验核心假设所需的最小系统。
3. **完整评测：**冻结方案后跑完整评测，不用十几个样本替代正式实验。
4. **结果审计：**独立复算指标，分析失败案例，检查数据泄漏并做消融。
5. **交付：**准备研究报告、README、复现实验命令、固定版本和原始输出。

每一阶段都要有明确 Done 定义。AI 报告“代码完成”不等于研究完成。

### 赛后：回答研究问题，而不只报排名

无论获奖与否，都要能回答：究竟证明了什么？哪些实验失败、为什么？相比 Baseline 增加了什么？是否存在其他解释？别人能否独立运行？我是否理解报告中的核心技术？这些比 GitHub 多几千行代码更重要。

### 个人赛事打分表

每项按 1–5 分评分，再按权重计算加权总分。这是个人决策工具，不是统计意义上的获奖概率：

| 指标 | 权重 | 核心问题 |
|---|---:|---|
| 研究与技能匹配度 | 25% | 是否和 Agent、Memory、RAG、软件工程相关？ |
| 起跑条件 | 20% | 有没有数据、Baseline 和评测器？ |
| 可控完成度 | 20% | 单人、小预算和现有设备能否完成？ |
| 学术与职业价值 | 20% | 是否有可核验荣誉、论文、开源或就业价值？ |
| 竞争结构 | 15% | 有多少独立赛道和奖项，有效提交人数是多少？ |

总报名人数不等于有效提交人数；赛题冷门不等于容易获奖；榜单前三与 Best Paper、Innovation Award 的评判逻辑不同；Workshop 论文不是主会论文；获邀申请 Fellowship 不是已经成为 Fellow；数据量、代码量和运行次数多，也不必然代表研究贡献大。还有隐性机会成本：参赛会挤占课程、求职、基础知识学习和既有项目维护时间。比赛有趣，不代表现在就该参加。

## 我的结论：把“报名更多”换成“做出可信成果”

近期最值得专门研究的是 **MSR 2027 Mining Challenge**：选择 GitSkills 或 SpecMine 中一个可回答的问题，把工程经验转成有基线、对照和失败案例的实证研究。SemEval 则在 **RETECO 与 AgentRisk** 中择一：前者更适合检索和记忆，后者更接近安全研究。Agent Memory Leaderboard / Challenge 方向匹配度高，但是否参加具体一届必须先看系统接入准备度。Apart AI x Epistemics 值得关注，SPAR Spring 2027 是更长期的研究培养路线；CLEF Temporal WebLab、WSDM Cup、CCF AIOps、CCL/CCKS、Berkeley AgentBeats 等按正式赛题和资源窗口持续跟踪。

此外，我此前还关注过支付宝智能体涌现奖、PAYATHON、FlagOS 开放计算挑战赛、知乎知学堂大模型挑战赛、工行杯学生团队项目和 GOAI。它们不必丢弃，但要与研究型竞赛分轨：产品赛关心用户问题、完整交互、商业价值与 Demo；系统工程赛可能关心性能、兼容性、部署或平台使用；科研比赛要求研究问题、实验设计、基线比较和有边界的结论。不能把“完成一个 Agent 应用”自动当成“完成了一项 Agent 研究”。

我真正想做的，是一份有竞争力的研究作品、一份可复现的工程成果，以及对技术的真实理解。获奖当然好；即使没有获奖，只要完成可靠 Benchmark、得到新发现、写出正式技术报告，并且能够独立复现和解释，也胜过交出一个自己并不理解的复杂系统。

研究顺序应该是：**问题 → 文献 → 数据 → Baseline → 假设 → 实验 → 复核 → 结论 → 报告**。而不是：**赛题 → 让 AI 建仓库 → 不断加功能 → 发现没指标 → 继续实验 → 临近截止勉强写论文**。ColluScope 最值得留下的不是遗憾，而是一套以后可以执行的研究流程。无需为了证明自己有科研能力而参加所有比赛；认真回答一个值得研究的问题，比连续提交许多没有沉淀的作品更重要。

## 附录：赛事入口

**研究冲刺与导师项目：**[Apart Research](https://apartresearch.com/sprints)、[SPAR](https://sparai.org/)、[AI Safety Camp](https://www.aisafety.camp/)。

**专项评测与 Benchmark：**[Agent Memory](https://agentmemories.ai/)、[Berkeley AgentBeats](https://rdi.berkeley.edu/agentx-agentbeats)、[CCF AIOps](https://competition.aiops.cn/)、[TREC](https://trec.nist.gov/)、[CSIG](https://challenge.csig.org.cn/)、[Datawhale](https://aixevents.datawhale.cn/)。

**会议与共享任务：**[MSR 2027](https://conf.researchr.org/track/msr-2027/msr-2027-mining-challenge)、[ICSE 2027](https://conf.researchr.org/)、[SemEval 2027](https://semeval.github.io/SemEval2027/tasks.html)、[CLEF](https://www.clef-initiative.eu/)、[WSDM 2027](https://wsdm-conference.org/2027/)、[CCKS](https://sigkg.cn/)、[CCL](https://cips-cl.org/)。

**通用赛事发现渠道：**[Codabench](https://www.codabench.org/)、[AIcrowd](https://www.aicrowd.com/)、[Kaggle](https://www.kaggle.com/competitions)、[Hugging Face](https://huggingface.co/)。后续更新时，应同时记录报名状态、官方截止日期、上一届有效提交数、奖项结构、参赛成本和论文录用途径，不能把本次调研永久当成最新规则。
