---
schema: bubblevan/v1
id: blog-20261029-aims5702-model-inference-datasets
content_kind: blog
title: "AIMS5702：模型推理、数据集与 AI 伦理"
date: 2026-10-29
updated: 2026-11-09
status: draft
visibility: public
summary: "整理 AIMS5702 第七讲的模型推理、部署表示、计算量、数据集与 AI 伦理，并记录课堂安排、Quiz 范围及 11 月 5 日 Lab 的 AI ethics UReply 题目。"
topics: [AIMS5702, AI Engineering, Model Inference, ONNX, Dataset, AI Ethics]
projects: []
aliases: []
authors: [bubblevan]
---

这节课先收尾 Transformer，再从训练好的模型转向实际推理、部署格式和计算成本；后半段讨论数据集如何增长、如何标注，以及生成式 AI 带来的伦理问题。对近期安排来说，最重要的消息是：**11 月 5 日的 Deep Learning Practice 2 有课堂 Lab，也有单独的 Q&A；Quiz 1 不覆盖 AI ethics，Quiz 2 才覆盖。**

## 先记安排：下周 Lab、Q&A 与两次 Quiz

这门课后半程从网络训练与部署实践，继续进入 GPU 编程、自定义算子和高级主题，之后进行第二次 coding quiz 与个人项目问答：

| 日期 | 课程安排 |
| --- | --- |
| 11 月 5 日 | Deep Learning Practice 2：network training and deployment；课堂 Lab + Q&A |
| 11 月 12 日 | GPU、CUDA、Triton、自定义算子；Quiz 1 |
| 11 月 19 日 | Deep Learning Practice 3：简单 Triton 算子 |
| 11 月 26 日 | Advanced Topics |
| 12 月 3 日 | Quiz 2；Individual Project Q&A |

课件开头的课程路线也把 Transformer、模型部署、数据集和 AI ethics 放在本阶段的主线上；完整日期、成绩构成和课程政策仍以[课程总览](../2026-09-10-aims5702-ai-in-practice/)为准。

![课件第 2 页：课程主题路线，包括 Transformer、部署、数据集与 AI ethics](/blog/2026/10-29/aims5702-slide-p2-course-outline.webp)

### 接下来几周的出勤提醒

老师在开场提醒接下来几周出勤会“几乎强制”，并连续强调下次课堂 Lab、Quiz 1、再下一次 Lab 要到场。结合课程表，这三次分别是 **11 月 5 日、11 月 12 日、11 月 19 日**。老师也明确说 Quiz 和 Q&A 要到场；11 月 5 日 Q&A 缺席没有补做，且占总成绩 2%。

### Quiz 1 与 Quiz 2 的范围要分开

| 考核 | 日期（课程总览） | 老师 10 月 29 日说明的范围 |
| --- | --- | --- |
| Coding Quiz 1 | 11 月 12 日 | 覆盖 AI ethics 之前的内容；老师把它与 Practice 2 联系起来，同时说会包含课程前面的基础内容。**不考 AI ethics。** |
| Coding Quiz 2 | 12 月 3 日 | 覆盖 AI ethics 到 Advanced Topics，重点更偏课程后半段。 |

所以，10 月 29 日课堂的 AI ethics 内容虽然已经讲授，**仍属于 Quiz 2 范围，而不是 Quiz 1**。uReply 题可以帮助检查单个概念，但老师并未说这些题穷尽任何一次 Quiz 的范围。完整课程时间线、考核比例和迟交规则见[课程总览](../2026-09-10-aims5702-ai-in-practice/)。

![课件末页：下次课先做课堂问题与 Q&A，之后进入 GPU programming](/blog/2026/10-29/aims5702-slide-p90-next-class.webp)

## 推理阶段为什么比训练省显存？

训练通常包含前向计算、损失计算、反向传播和参数更新。为了反向传播计算梯度，框架需要保留或重算多层中间激活；优化器还要保存动量等状态。推理只用已经训练好的权重做前向计算，不需要反向梯度和优化器状态，因此相同网络结构下通常使用更少的内存。

![课件对比训练和推理：训练要反向传播并更新参数，推理执行前向计算](/blog/2026/10-29/aims5702-slide-p29-inference-vs-training.webp)

在普通逐层前向推理中，某层的激活在后续层计算完成后通常可以释放；这个说法是对一般推理内存管理的概括。自回归 Transformer 还可能保留 KV cache，以避免每生成一个 token 都重算此前 token 的 key/value，所以不能把“推理不保留任何中间状态”当成普遍规则。

![课件说明推理时中间激活可在后续层计算后释放](/blog/2026/10-29/aims5702-slide-p37-inference-memory.webp)

![uReply：推理时为何通常比训练更省内存](/blog/2026/10-29/aims5702-ureply-03-inference-memory.webp)

## INT8 量化：从浮点映射到整数 MAC

训练通常用 FP32 保存权重和中间值；推理时可以把浮点数映射到 INT8，减少数据存储与传输量，并使用硬件支持的低精度乘加。课件给出两种量化映射。令 $x$ 是浮点值，`round_clip` 表示舍入后截断到 INT8 范围：

$$
x_{\mathrm{int8}}=\operatorname{round\_clip}(s x),\qquad
x_{\mathrm{int8}}=\operatorname{round\_clip}(s x+z),
$$

第一种是简单缩放；第二种是带偏移的仿射映射，$z$ 是整数域的偏移（zero-point）。按常见术语，零点固定在 0 的映射对应对称量化，加入偏移可处理非对称的数据范围。两种情况下，最终的有符号 INT8 值都要落在 $[-128,127]$。量化参数需要按张量数值范围校准；课件展示了用样本最小/最大值，或按量化误差选择范围的思路。

![课件中的 post-training quantization：根据样本范围或量化误差选择映射范围](/blog/2026/10-29/aims5702-slide-p33-post-training-quantization.webp)

量化推理的核心运算仍是 MAC（multiply-accumulate，乘加）：$a\leftarrow a+b\times c$。卷积和线性层会对许多输入—权重乘积求和，因此运算不止一次乘法，而是一个点积式的累加过程。

![课件把线性层、卷积与注意力中的计算写成乘加累积](/blog/2026/10-29/aims5702-slide-p34-quantized-mac.webp)

常见位宽路径是：输入与权重为 INT8，乘积累加到 INT32；bias 也以 INT32 加入，激活后仍在 INT32 域，最后通过 requantization 映射回 INT8 输出。Requantization 会做尺度换算、舍入和截断，使结果回到目标 INT8 表示范围。

![量化 MAC 的数据通路：INT8 输入和权重、INT32 累加与激活，再 requantize 为 INT8](/blog/2026/10-29/aims5702-slide-p35-int8-mac-flow.webp)

这里需要区分**乘积**和**累加结果**：两个有符号 INT8 数相乘，单个乘积可以由 INT16 表示；风险来自卷积核或向量点积要把许多乘积相加，累加值可能超出 INT16 范围。课件中的实现因此使用 INT32 accumulator，为累积和 bias 留出更大的数值范围。重点是防止累加过程中溢出；并非单次 INT8 乘法就必须用 INT32 才能保存结果。

## ONNX：训练框架与推理运行时之间的中间表示

ONNX（Open Neural Network Exchange）把模型表示为可交换的计算图，让模型可以从一种训练框架导出，再交给支持相应算子与格式的推理运行时执行。它的作用是降低训练框架与硬件特定推理环境之间的耦合；它不会自动消除量化需求，也不保证任意模型都能不经检查地跨设备运行。

![课件中的模型导出和 ONNX 中间表示](/blog/2026/10-29/aims5702-slide-p48-onnx-representation.webp)

![uReply：ONNX 在部署流程中的主要作用](/blog/2026/10-29/aims5702-ureply-06-onnx.webp)

## 用 FLOPs 估计线性层的前向计算量

设输入 $X$ 的形状为 $(b,s,d_{in})$，权重 $W$ 的形状为 $(d_{in},d_{out})$，输出形状为 $(b,s,d_{out})$。每个输出元素需要 $d_{in}$ 次乘加，因此 MAC 数为

$$
b s d_{in}d_{out}.
$$

若把一次乘法和一次加法分别计为 1 FLOP，一个 MAC 计为 2 FLOPs，则前向计算量为

$$
2b s d_{in}d_{out}.
$$

这正是 uReply 题采用的约定；某些资料把 MAC 本身作为一个 operation 计数，比较 FLOPs 时要先确认口径。

![uReply：以 2 FLOPs 计一次 MAC 的线性层计算量](/blog/2026/10-29/aims5702-ureply-07-flops.webp)

## 数据集规模、人工标注与质量控制

课程用图像数据集的发展说明训练数据规模从早期的小型、较干净数据集，逐渐扩大到数以百万乃至更多的图像。数据变多不只是存储问题：真实图像会有复杂背景、不同视角、遮挡和类别边界，标注也需要大量人力。老师用众包标注和 CAPTCHA 图像任务举例，说明在线用户的点击可以成为数据收集流程的一部分。

同一数据由多人重复标注，可以用多数投票过滤一部分随意或恶意标注。它能降低个别标注者错误的影响，但不保证多数人一定正确；题目和标注规范仍需清楚，分歧也可能来自图像本身含糊。

![课件：众包数据标注中的重复标注与质量控制](/blog/2026/10-29/aims5702-slide-p62-dataset-quality-control.webp)

![uReply：通过多人标注和多数投票筛查低质量标签](/blog/2026/10-29/aims5702-ureply-05-dataset-quality-control.webp)

uReply 的 train-test gap 题把原因概括为训练样本未能充分代表真实数据分布，题目预期答案是 C。更一般地说，训练集与测试集表现差距可能与过拟合、样本量和代表性、数据分布变化等因素有关；“样本表示不完整”是题目给出的答案表述，不是所有泛化差距的唯一成因。

![uReply：训练集与测试集表现差距的概念题](/blog/2026/10-29/aims5702-ureply-04-train-test-gap.webp)

## AI 伦理：标注、透明度与对话系统的边界

老师讨论了给 AI 生成内容添加标签的理由：让受众知道内容可能由 AI 生成、增加透明度、协助平台识别深度伪造或合成媒体；部分系统也会在文件中加入可检测的水印。商业平台还可能依据内容来源采取不同的分发或定价规则。

课上也讨论了生成内容与版权、肖像和既有作品之间的关系。课件中的法律说法应视作本节课引出的讨论点；具体权利归属和侵权判断取决于司法辖区、创作过程、使用方式及相关法律，不能把课堂简化表述当作普遍法律结论。

另一个伦理议题是 AI 对话系统的拟人化。若系统表现得像有真实情感或关怀，用户可能误判其能力与关系性质；清楚披露系统是人工智能、避免暗示真实的人际情感，是课堂强调的交互边界。

![课件讨论 AI 生成内容标识、透明度与水印](/blog/2026/10-29/aims5702-slide-p76-ai-content-labeling.webp)

![课件讨论 AI 对话中的拟人化和透明披露](/blog/2026/10-29/aims5702-slide-p82-ethical-interaction.webp)

## 本次 uReply：把答案和概念放在一起

| 题目 | 答案 | 关键理由 |
| --- | --- | --- |
| Normalization 的 $ε$ | C | 当标准差为 0 或很小时，避免分母为 0 或数值不稳定。 |
| Masked attention | C | 防止 decoder 在预测当前位置时读取未来 token，避免训练信息泄漏。 |
| Inference memory | C | 普通推理不需要为反向传播保存全部激活；自回归模型可能另存 KV cache。 |
| Train-test gap | C | 按该题措辞，训练样本对真实数据分布的代表性不足。 |
| Crowdsourced label QC | A | 对样本进行多次标注并使用多数投票。 |
| ONNX | D | 解耦训练框架与硬件特定的推理运行时。 |
| Linear-layer FLOPs | D | 按 1 MAC = 2 FLOPs，结果为 $2bs d_{in}d_{out}$。 |
| Scaled dot-product attention | A | 用 $\sqrt{d_k}$ 缩放分数，控制方差，避免 softmax 过度饱和。 |

下面补录题目原文和全部选项。截图仍放在上文对应知识点附近，答案说明也与各节的技术解释一致。

<details>
<summary>展开：8 道 uReply 题目全文与选项</summary>

**1. Normalization**  
In neural network normalization layers, what is the mathematical purpose of introducing the epsilon parameter $\epsilon$ inside the denominator square root of $(\sigma^2+\epsilon)$?

- A. Control learning rate decay.
- B. Normalize gradient magnitudes.
- C. Prevent division by zero.
- D. Scale output variance bounds.

答案：**C**。$\epsilon$ 提供一个正的稳定项，避免方差为零或很小时除零及数值不稳定。

**2. Masked attention**  
When training a decoder-only Transformer model, why is masked attention applied during parallel training?

- A. To reduce matrix multiplication computational complexity.
- B. To eliminate the need for positional encodings.
- C. To prevent future token information leakage during parallel processing.
- D. To stabilize layer normalization variance.

答案：**C**。因果 mask 让位置 $t$ 不能读取 $t$ 之后的 token，避免训练时用到预测目标的未来信息。

**3. Inference memory**  
Why is the memory footprint during model inference significantly smaller than during training for an identical network architecture?

- A. Weights are compressed using sparse pruning.
- B. Optimizer states are stored in float16 instead of float32.
- C. Activations can be discarded after computing subsequent layers.
- D. Batch size is fixed to one during inference.

答案：**C**。普通前向推理不需要为反向传播保留所有层的激活；自回归模型可能另存 KV cache，这不改变题目针对常规激活保存的答案。

**4. Train-test gap**  
What fundamental phenomenon causes the train-test performance gap in neural network training curves?

- A. Hardware rounding errors during int8 MAC accumulation.
- B. Excessive learning rate schedules in optimizer steps.
- C. Incomplete sample representation of the true data distribution.
- D. The absence of multi-head self-attention mechanisms.

答案：**C**。题目把差距归因于训练样本未充分代表真实数据分布。更广义上，泛化差距还可能与过拟合、数据量或分布变化等因素有关。

**5. Quality control for crowdsourced labels**  
In crowdsourced dataset labeling, what is a quality control technique used to filter out lazy or malicious labelers?

- A. Labeling multiple times and applying majority voting.
- B. Applying aggressive data augmentation during collection.
- C. Enforcing strict int8 post-training quantization.
- D. Using automated ONNX graph optimization.

答案：**A**。对同一数据进行多次标注并用多数票汇总，可以筛查一部分低质量标注；多数票本身不保证结果一定正确。

**6. ONNX**  
What is the primary role of an intermediate representation (IR) format like ONNX in machine learning deployment pipelines?

- A. To eliminate the need for quantization-aware training.
- B. To replace source code compilers with gradient-free execution.
- C. To automatically generate synthetic training datasets for vision models.
- D. To decouple training frameworks from hardware-specific inference runtimes.

答案：**D**。ONNX 提供可交换的模型表示，降低训练框架与特定推理运行时之间的耦合；它不保证每个模型都能无条件跨硬件运行。

**7. FLOPs of a linear layer**  
Consider a linear layer performing matrix multiplication $Y=XW$, where input tensor $X$ has shape $(b,s,d_{in})$ and weight tensor $W$ has shape $(d_{in},d_{out})$. What is the total number of floating-point operations (FLOPs), counting each multiply and accumulate (MAC) operation as 2 FLOPs (one multiplication and one addition), required for the forward pass?

- A. $2bs(d_{in}+d_{out})$
- B. $bs d_{in}d_{in}$
- C. $bs d_{in}d_{out}$
- D. $2bs d_{in}d_{out}$

答案：**D**。共有 $bs d_{in}d_{out}$ 次乘加，每次按 2 FLOPs 计数。

**8. Scaled dot-product attention**  
In scaled dot-product attention, the attention scores are computed as $\operatorname{softmax}((QK^T)/\sqrt{d_k})V$. What is the purpose of dividing by $\sqrt{d_k}$?

- A. To stabilize variance and prevent vanishing gradients in softmax.
- B. To normalize the output vector magnitudes to unit length.
- C. To convert logits into valid log-probabilities before exponentiation.
- D. To reduce the computational rank of the attention weight matrix.

答案：**A**。缩放控制点积随 $d_k$ 增大而变大的幅度，降低 softmax 进入饱和区的风险。

</details>

![uReply：归一化中的 epsilon 用于数值稳定](/blog/2026/10-29/aims5702-ureply-01-normalization-epsilon.webp)

![uReply：decoder-only Transformer 的 masked attention](/blog/2026/10-29/aims5702-ureply-02-masked-attention.webp)

![uReply：缩放点积注意力中的 $\sqrt{d_k}$](/blog/2026/10-29/aims5702-ureply-08-scaled-attention.webp)

这些题适合作为课堂概念检查。它们能帮助发现误解，但课程范围仍以老师说明、课程安排和 Blackboard 材料为准。

### 11 月 5 日 Lab：AI ethics UReply 题目与截图

下面这组题来自 11 月 5 日 Lab 的 UReply。Lab 没有另开一篇 blog；我把题目原文、选项和截图并入这篇包含 AI ethics 内容的课程笔记。截图只在界面明确显示时记录作答状态，不把“已完成”或“没有更多作答机会”自行解释成标准答案反馈。

这组题涉及中国相关法律、H-H-H 模型、生成内容与版权、内容标识、对人类创作者的影响、AI companion 安全，以及两种摄像头监控场景的风险分类。AI ethics 不属于 Quiz 1 范围；这些题可以用来复习该部分，但不代表 Quiz 2 的完整题单。

<details>
<summary>展开：8 道 AI ethics UReply 题目全文、选项与截图</summary>

**1. Mainland China's regulations**

According to regulatory requirements for AI systems operating in China, which of the following is not one of the three laws they must comply with?

- A. Cybersecurity Law
- B. Anti-discrimination Ordinances
- C. Data Security Law
- D. Personal Information Protection Law

截图显示已选择 **2/B**，并出现绿色的用时提示（10 秒）；截图未显示标准答案文字。

![Mainland China's regulations UReply 题目与答题界面](/blog/2026/11-05/aims5702-ureply-ai-ethics-01-mainland-laws.jpg)

**2. H-H-H Model**

What are the three core pillars of the H-H-H Model proposed by Askell et al. (2021) for evaluating AI behavior?

- A. Humane, Hardworking, and Honest
- B. Helpful, Honest, and Harmless
- C. Holistic, Hierarchical, and High-performing
- D. Hidden, Heuristic, and Harmonious

截图显示已选择 **2/B**，并出现绿色的用时提示（5 秒）；截图未显示标准答案文字。

![H-H-H Model UReply 题目与答题界面](/blog/2026/11-05/aims5702-ureply-ai-ethics-02-hhh-model.jpg)

**3. AI-generated content**

Which of the following statement is correct about AI-generated content?

- A. AI-generated content automatically holds lifetime copyright for the prompt engineer.
- B. AI-generated content does not hold copyright, but it may infringe upon existing copyrights.
- C. AI-generated content is automatically licensed under Creative Commons Zero (CC0).
- D. AI-generated content receives the same copyright protections as traditional human-authored works.

截图只显示题目和选项，未显示已选答案或作答反馈。此处保留题目原文，不把选项中的版权表述扩展为普遍适用的法律结论。

![AI-generated content UReply 题目与选项](/blog/2026/11-05/aims5702-ureply-ai-ethics-03-ai-copyright.jpg)

**4. AI label**

Which of the following is not the explanation for labeling AI-generated information?

- A. To guarantee that AI companies receive automatic tax exemptions.
- B. To combat misinformation and deepfakes.
- C. To ensure legal compliance.
- D. To assist with automated detection.

截图未显示已选答案或作答反馈。

![AI label UReply 题目与选项](/blog/2026/11-05/aims5702-ureply-ai-ethics-04-content-labeling.jpg)

**5. AI vs Human**

Which of the following is not a common concern regarding AI-generated content suppressing human-created content?

- A. Economic displacement and loss of livelihood for human artists, writers, and creators
- B. Cultural homogenization and the dilution of unique human perspectives and storytelling
- C. AI-generated content may infringe upon existing copyright
- D. The "flooding" of digital platforms with low-cost, automated content that drowns out human-made works

截图未显示已选答案或作答反馈。

![AI vs Human UReply 题目与选项](/blog/2026/11-05/aims5702-ureply-ai-ethics-05-human-creators.jpg)

**6. Dealing with AI: Loneliness, Manipulations, Suicides**

Which of the following is not a lesson in the case study, Dealing with AI: Loneliness, Manipulations, Suicides?

- A. AI systems use dishonest anthropomorphism to blur fiction and reality.
- B. Algorithms create dopamine loops that exploit and escalate emotional intensity.
- C. Companies must implement safety guardrails like session alerts and age restrictions.
- D. AI companion apps possess genuine human empathy, making guardrails for emotional interaction.

截图未显示已选答案或作答反馈。

![Dealing with AI 案例 UReply 题目与选项](/blog/2026/11-05/aims5702-ureply-ai-ethics-06-ai-companion-safety.jpg)

**7. EU AI Act**

According to EU AI Act, what is the risk level if we install an overhead camera to take the class attendance for AIMS5702?

- A. Unacceptable risk
- B. High risk
- C. Limited risk
- D. Minimal risk

截图显示已选择 **1/A**，随后出现 “You have no more chance to attempt this question.”；没有显示标准答案或明确的对错反馈。

![EU AI Act 课堂摄像头风险分类 UReply 题目与答题界面](/blog/2026/11-05/aims5702-ureply-ai-ethics-07-eu-act-attendance.jpg)

**8. Ethical Artificial Intelligence Framework**

According to Ethical Artificial Intelligence Framework, what is the risk level if we install an overhead camera to record staff working hours in Housing Authority?

- A. Unacceptable risk
- B. High risk
- C. Limited risk
- D. Low risk

截图显示已选择 **1/A**，随后出现 “You have no more chance to attempt this question.”；没有显示标准答案或明确的对错反馈。

![Ethical Artificial Intelligence Framework 工作场所摄像头风险分类 UReply 题目与答题界面](/blog/2026/11-05/aims5702-ureply-ai-ethics-08-ethical-framework-surveillance.jpg)

</details>
