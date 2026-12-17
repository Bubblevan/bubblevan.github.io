---
schema: bubblevan/v1
id: blog-20261201-ftec5660-course-wrap-up
content_kind: blog
title: "FTEC5660 收尾课：FSB 工作流、个人系统与 Poster / Oral Exam"
date: 2026-12-01
updated: 2026-12-01
status: draft
visibility: public
summary: "按 12 月 1 日课程智能纪要整理 FSB 的问题定义、求解与部署闭环，课程方法向个人系统的迁移，以及 12 月 8 日 Poster / Oral Exam 的要求与待核对事项。"
topics: [FTEC5660, FSB, AI Agents, Reflection, Poster Session, Oral Examination]
projects: []
aliases: []
authors: [bubblevan]
---

12 月 1 日的 FTEC5660 是一次收尾课。前半段回到工程问题怎样从客户的真实需求走到可部署的方案，后半段把课程中的 agent、planning、memory、evaluation 等思路转到个人学习与生活；最后再说明 Homework 5、课程项目、poster 和 oral exam 的安排。

这份笔记依据当天的《Course Content Review》智能纪要，以及随附的 poster 说明 PDF 和两份 PowerPoint 模板。智能纪要不是逐字稿，并注明部分内容可能由 AI 生成；因此正文按它记录的时间线整理，涉及个人成长类的观点会标成课堂框架或类比。poster PDF 中可以直接确认的要求单独列出，课程代码、日期和分组方面的疑点留在末尾核对。

## 1. FSB：工程师从真实世界的问题开始

### 1.1 先理解客户所处的真实情境

00:02 的课程回顾从工程工作的对象开始：工程师处理的是现实世界里有人遇到、具有实际影响的问题。计算机、电机、土木等工程领域的工具不同，但在开始建模前都要和客户沟通，弄清楚问题、目标、约束、偏好，以及受这个方案影响的上下游参与者。

这一步需要把客户的自然语言描述变成可检查的需求。客户说“流程太慢”时，团队还要确认哪个环节耗时、谁在等待、当前处理量是多少、什么结果才算改善。没有这些信息，后续的技术指标就可能和客户真正关心的结果脱节。

### 1.2 Formulation、Solution、Deployment 分别解决什么

03:36 将工程流程分成三个阶段。**Formulation** 把现实世界中的物理问题转成技术世界中的问题，例如明确数学模型、数据、目标函数或代码任务；**Solution** 在技术问题上设计并计算方案；**Deployment** 再把技术世界里的结果变成能在现实环境中使用的产品或流程。

可以把它写成一条转换链：

```text
真实客户问题 ── Formulation ──> 技术问题
技术问题     ── Solution ─────> 技术方案
技术方案     ── Deployment ────> 可用的现实方案
```

三个阶段各自有输入和输出。Formulation 的输出是一份足够明确的任务定义；Solution 的输出是算法、模型或 agent 工作流；Deployment 的输出则要满足真实用户的操作方式、延迟、吞吐和验收要求。

### 1.3 为什么最后得到的通常是近似方案

07:06 的回顾解释了近似误差从哪里进入 FSB。Formulation 阶段掌握的信息有限，客户偏好和现实条件无法一次收齐；Solution 阶段的模型与 agent 可能产生错误；Deployment 阶段还受到延迟、吞吐量、成本和系统环境等条件限制。每次抽象和转换都会带来假设，最后的技术结果因此需要回到真实使用场景验证。

录音纪要把 FSB 说成适用于金融、保险、房地产等多个行业的工程框架。可迁移的部分是问题结构：不同领域都需要理解客户目标、明确约束、选择求解方法，再检查部署结果。行业细节仍需要各自的领域知识，不能只凭框架名称推导出解决方案。

### 1.4 从最终部署约束反推前面的设计

12:11 的重点是从最终产品的条件往回推。医疗场景可能重视可解释性；自动驾驶可能要求较低延迟。先把这些真实条件列清楚，再决定技术方案需要哪些性质，最后才选 formulation 和 solution 阶段的做法。

例如，低延迟约束会影响模型大小、检索过程、agent 调用次数和系统架构。若某些子任务可以并行执行，parallelization 可能缩短等待时间；若多步任务存在明确顺序，chaining 更适合；若不同请求需要不同工具或知识库，routing 才有作用。老师把这些 agent 设计模式放在端到端目标之下讨论，要求先确定问题与部署条件，再判断模式是否适用。

抽象也在这一步发挥作用：找出保险、金融和房地产问题之间可复用的结构，帮助工程师更快匹配求解工具。抽象的结果仍需回到特定行业的数据、法规、用户和运营限制中验证。

### 1.5 三个循环组成可部署的 agent 工作流

20:01 的课程总结把 agent 系统开发描述成三个反复推进的 loop：

1. **Formulation loop：** 通过多轮客户访谈收集需求，澄清成功指标、限制条件、业务流程和上下游依赖，逐步形成可执行的 specification。
2. **Solution loop：** 生成代码或 agent workflow，运行、评估，再按结果修改。课程前十周学到的 chaining、routing、parallelization、RAG 等方法都可能成为这个阶段的工具。
3. **Deployment loop：** 把 prototype 打包成可用产品，做负载测试和验收测试，并根据结果迭代。产品没有通过验收时，反馈可以回到 solution 阶段继续调整；如果目标或约束定义有误，也需要回到 formulation。

三个 loop 之间有明确的反馈关系。客户访谈给技术任务提供输入；solution 阶段产出的指标与错误帮助团队修正方案；deployment 阶段的测试则判断方案能否在实际条件下工作。课程纪要提到未来 agent 可能承担更多反向追踪和迭代工作；这是讲者对自动化方向的预测，不是目前已经实现的课程功能。

## 2. 把课程中的 agent 思路用来整理自己的行动

### 2.1 课程收尾的目标延伸到自我管理

38:02，老师让大家现场准备约五句话，回顾 13 周课程学到了什么。20:01 的课程收尾还提醒大家检查邮箱中的 confidential course feedback form；智能纪要称完成它与课程 credit 有关，具体提交状态要以邮箱通知为准。42:47 的说明把课程的目标延伸到“把自己的思维和身体也当作可以分析、调整的系统”：课程中的拆解、规划、评估和工具使用，可以帮助人处理复杂的现实问题。

这不要求把个人生活完全自动化。重点在于识别目标、约束和反馈，决定什么时候自己判断、什么时候借助工具、什么时候需要别人提供第二意见。下面几个方法都是课程里提到的概念在个人场景中的应用。

### 2.2 Routing：选择合适的思考方式

45:13 把 routing 和三种思考方式联系起来：**System 1** 是快速、自动的反应；**System 2** 是较慢、需要注意力的分析；老师又把有意识地交给 AI 处理任务的方式称作 **System 3**。这个 System 3 是课堂上的延伸框架，用来提醒人们给不同任务选择不同处理路径。

可以先问任务是否低风险且熟悉，再决定能否快速处理；涉及复杂判断时，为 System 2 留出时间；适合搜索、归纳或生成候选项的工作，可以交给 AI 辅助。最终责任仍需要由使用者检查输入、输出和决策结果。

### 2.3 Parallelization：同时生成多个候选方案，再比较

46:25 的课程回顾把 parallelization 解释为并行产生多个可选方案，再通过 benchmark 比较结果。工程中它能让团队并行测试不同路线；个人做决定时也可以先列出几种可行路径，再用时间、风险、资源和可逆性等条件进行比较。

纪要还把这一思路延伸到职业与生活选择：单一想象容易让人误以为只有一条路。尝试不同领域的小任务能够带来新的信息，之后可以依据结果更新自己的计划。探索需要与当前资源和优先级一起考虑。

### 2.4 Reflection、memory 和工具让经验进入下一轮

47:14 建议每天睡前用约五分钟回看当天：发生了什么、得到了什么经验、哪些信息值得留下。把经验整理为长期记忆后，后续遇到相似问题时更容易检索；日历、便签、计划表和工作模板则用于把想法转成下一步行动。

50:05 又把 memory management 和 knowledge distillation 放进持续学习循环。人每天接触的信息很多，若没有整理机制，之后难以找回有效经验。将事实、结论和来源存下来，再通过反馈更新旧判断，才能让记忆持续服务后续决策。

51:31 的纪要提到 MCP 和标准化模板，并举邮件、信件等场景为例。它将模板看作一种把常见外部交互整理成可复用形式的方法。纪要没有展开 MCP 的具体全称和接口细节，因此这里保留它在本节中的“标准化交互”含义，不补写协议实现。

### 2.5 Planning：长期方向需要可执行的系统

48:31 建议进行五年、十年尺度的长期规划，并把未来采用 AI 的方式纳入个人思考。52:13 回顾了 SMART 目标：Specific、Measurable、Achievable、Relevant、Time-bound。课程随后强调持续行动系统的重要性：长期计划需要被拆成阶段任务，并通过定期检查获得反馈。

纪要保留了一句课堂表达：“goals are for losers, systems are for winners.” 我把它作为讲者用来强调行动机制的短句记录。落到具体做法，就是给工作安排固定的复盘、优先级更新和进度检查，而非只写一个远期目标后不再查看。

课程也把 exception handling 和 recovery 纳入个人规划。经济变化、行业调整或突发事件可能打断原有计划，因此需要预留恢复空间，保留可以调整路线的资源。纪要用不同世代经历的危机说明，面对异常情况时，识别冲击并逐步恢复是长期行动的一部分。

### 2.6 Human-in-the-loop：保留人的判断与交流

54:55–57:06 讨论 AI 可能造成的 disempowerment，以及人与人交流的作用。老师建议保留线下讨论、主动邀请批评，并向他人获取 second opinion；遇到个人重大决定时，AI 可以提供信息和候选方案，最终选择仍由本人掌握。

同一段还回到 RAG 与 retrieval：系统需要找到合适的知识来源，embedding model 要经过反复比较，才知道哪些表示适合当前知识和检索任务。这里的技术工作与沟通能力并列出现：团队之间要用标准化方式交换信息，个人也需要练习 storytelling、沟通和 presentation。

### 2.7 Optimization：认清约束并安排精力

58:05 的课程总结把优化放在约束条件下理解。预算、食物、质量控制（QC）和整个系统都可能有上限；做规划时先识别可用资源，再决定如何分配。个人工作也可以观察自己的精力节律，把困难的技术调试安排在高能时段，并给睡眠留出时间。

59:24 的纪要记录了老师把梦境与机器学习中的 overfitting 作类比：日间环境相对安全，梦境中的威胁场景像是在模拟较少遇到的情况。这个说法属于课堂类比，纪要没有提供睡眠科学证据，我保留它作为讲课中的解释方式，不把它写成已验证的生理机制。相邻建议是每天争取至少 7.5 小时睡眠。

### 2.8 通过探索和复盘更新自己的模型

01:03:38 的回顾提到 deductive reasoning、inductive reasoning，也提到把 agent workflow 中的 gap value、self-evaluation、monitoring、prioritization、exploration 和 discovery 用来观察个人进度。纪要里 `gap value` 的确切术语和定义没有展开，之后需要回听课堂材料确认。

01:06:01，讲者鼓励大家接触不熟悉的领域，也可以每天做一件小而陌生的事。纪要举出讲者尝试用非惯用手完成日常任务的例子，并记录他从中联想到 physical AI 和 robotics。对这类实践，更适合把它看作观察和探索的练习；是否产生有用发现，需要由实际记录判断。

## 3. Poster Session 和 Oral Exam：按正式说明准备

### 3.1 日期、尺寸与现场设备

随附的 poster 说明 PDF 写明 poster session 日期为 **2026 年 12 月 8 日**，海报须为 **A0 竖版**，并在当天 **9:45 AM 前**贴好。每组有 **10 分钟**；现场提供一张小桌放 laptop，电脑只用于 demo，**不使用 slides**。具体场次表链接为[课程 Poster Session Schedule](https://docs.google.com/spreadsheets/d/1HbgErRdLImGUhDilZZHnf62mVPIXWksiBKXBl6F4fuw/edit?usp=sharing)。

说明 PDF 还写明，组员会以不预先指定的顺序被随机选中回答问题。每个人都要了解项目整体，而不只准备自己的分工。口试准备需要覆盖项目目标、方案理由、组件选择、替代方法、设计假设、遇到的困难、测试验证、结果、设计限制和后续改进。

![课堂现场拍到的可移动展板](/blog/2026/12-01/ftec5660-portable-poster-board.jpeg)

*图 1：课堂现场拍到的可移动展板。照片记录展板实物，不包含海报尺寸或组别安排信息*

![课堂拍到的桌子](/blog/2026/12-01/ftec5660-demo-table.jpeg)

*图 2：当天拍到的桌子。Poster 说明 PDF 另写明现场有小桌供 laptop demo 使用*

### 3.2 Oral Exam 可能问什么

**项目概述与目标**

- Explain your project in one minute.
- What is the main objective of your project?

**方法与设计选择**

- Why did you choose this particular approach?
- Why did you choose this component?
- What alternative approaches did you consider?
- What assumptions did you make in your design?
- What would happen if this component were removed or replaced?
- How would your design perform under different conditions?

**挑战、测试与结果**

- What was the most challenging part of your project?
- How did you overcome the challenges you encountered?
- How did you test and validate your design?
- What are the main findings or results of your project?
- Did your results meet your initial expectations? Why or why not?
- What are the strengths and limitations of your design?

**应用与下一步**

- What are the potential practical applications of your project?
- What would you do differently if you started again?
- How would you further improve your project if you had more time and resources?

### 3.3 两份 PPT 模板的页面尺寸需要复核

我检查了 `template 1.pptx` 和 `template 2.pptx` 的页面属性：两份文件的实际 slide size 都是 **36 × 48 英寸，纵向**。模板中的标题文字却写着 “Poster Template (Size: 48 inch x 36 inch)”，和实际页面宽高顺序不一致；官方 poster PDF 指定的是 A0 portrait。打印前应先在 Blackboard 确认这两份模板是否是本次活动的模板，并把最终页面设置成 A0 竖版。

两份 PPTX 都包含示例性 placeholder text。可读出的共同结构包括 Intro、Challenge and Related Work、Methods and Materials、Contributions、References、Conclusion and Future Work；不同版本对这些区块的摆放不同。模板中的通用海报建议，例如标题与图表的组织、控制文字量和图像大小，不等同于课程对项目内容的正式评分rubric。

poster PDF 页眉标注课程名为 “Agentic AI for Business and FinTech改”，而本次材料由我按 FTEC5660 收录。正式课程编号、poster 文件是否对应当前课程，建议一并在 Blackboard 核实。

## 4. 作业与时间安排：区分文件明确写明和纪要记录

| 事项 | 记录内容 | 证据状态 |
| --- | --- | --- |
| Poster Session | 12 月 8 日；A0 竖版；9:45 前张贴；每组 10 分钟；laptop 仅用于 demo，不用 slides；成员随机受问且须了解完整项目 | poster 说明 PDF 明确写明 |
| Poster / Oral Session 时间 | 纪要记为约 9:30–16:00，提供 breakfast、coffee 和 tea；15:45 公布奖项；共 3 个 best poster awards，其中 1 个由学生投票、2 个由 4 位考官评选；领奖者需到场 | 智能纪要记录，需与 schedule 表 / Blackboard 核实 |
| 项目报告与海报截止 | 纪要记为 12 月 20 日 | 智能纪要记录，需核对 Blackboard 提交说明 |
| 小组要求 | 纪要称课程项目按 3 人组完成；未获批准的个人项目扣总分 20% | 智能纪要记录，poster PDF 未列出分组要求 |
| Homework 5 | 可选，主题与 RSI 有关，纪要记为 12 月 24 日截止 | 智能纪要记录，需核对 Blackboard 作业页 |
| 课程反思 | 现场准备约 5 句话，回顾 13 周学习 | 智能纪要记录 |

纪要建议通过课程表格或现场表单提问，而非邮件；目前给出的 PDF 没有附提问表链接。需要提问时，先从 Blackboard 或课程通知中找到对应入口。

## 5. 现在需要确认的事项

1. 在 schedule 表中查到本组日期、场次、地点和 10 分钟时段，并安排组员提前到场。
2. 在 Blackboard 核对报告提交日期、Homework 5 的状态与截止时间、是否必须三人组，以及个人项目获批的流程。
3. 确认两份 PowerPoint 模板是否为当前活动版本。其页面尺寸为 36 × 48 英寸，而官方说明要求 A0 portrait。
4. 确认 poster PDF 页眉的 `SEEM5660` 与课程页面的 FTEC5660 对应关系。
5. 逐人练习 PDF 列出的 oral questions，确保每位组员能讲清项目整体、个人贡献、测试证据和限制。
