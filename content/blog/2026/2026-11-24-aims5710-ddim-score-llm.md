---
schema: bubblevan/v1
id: blog-20261124-aims5710-ddim-score-llm
content_kind: blog
title: "AIMS5710：DDIM、Score-based Diffusion 与 Quiz 2 复习"
date: 2026-11-24
updated: 2026-11-27
status: draft
visibility: public
summary: "从最后一讲的扩散模型推导出发，梳理 DDIM、score-based 方法，并用 BERT、T5、GPT-3 与 InstructGPT 解释 LLM 的结构、训练目标、提示学习和知识机制。"
topics: [AIMS5710, deep-learning, diffusion-models, DDIM, score-based-models, LLM, exam-preparation]
projects: []
aliases: []
authors: [bubblevan]
---

## 1. 学期最后一讲：从 DDPM 到 DDIM

11 月 24 日是 AIMS5710 本学期最后一讲。课程先把扩散模型的前向加噪过程重新写成便于计算的形式，再讨论 DDIM 与 score-based 方法，最后转到大型语言模型。课堂还提到 HW3 的解答已经发布、HW2 已经批改；这两项都值得在复习时重新检查。

扩散模型的前向过程逐步将数据混入高斯噪声。记每一步的保留系数为 \(\alpha_t=1-\beta_t\)，并令 \(\bar\alpha_t=\prod_{s=1}^{t}\alpha_s\)。把逐步转移合并后，可以直接从干净样本 \(x_0\) 得到任意时刻的噪声样本：

\[
q(x_t\mid x_0)=\mathcal N\!\left(\sqrt{\bar\alpha_t}x_0,(1-\bar\alpha_t)I\right),\qquad
x_t=\sqrt{\bar\alpha_t}x_0+\sqrt{1-\bar\alpha_t}\,\epsilon,\quad \epsilon\sim\mathcal N(0,I).
\]

这条闭式表达式是训练和采样推导的起点：训练时可直接抽取时间步 \(t\) 和噪声 \(\epsilon\)，不必真的从 \(x_0\) 连续模拟每一个加噪步骤。

### 1.1 从噪声预测恢复干净样本

若网络学习预测噪声 \(\epsilon_\theta(x_t,t)\)，将它代入前向表达式并整理，可得到当前对原始样本的估计：

\[
\hat x_0=\frac{x_t-\sqrt{1-\bar\alpha_t}\,\epsilon_\theta(x_t,t)}{\sqrt{\bar\alpha_t}}.
\]

因此每一步反向生成都可以理解为两件事：先用模型判断当前样本里含有多少噪声，再根据噪声日程把样本往较干净的方向移动。理解这一步的代数变形，能帮助检查后续 DDPM、DDIM 更新式中的系数来自哪里。

### 1.2 DDIM：复用噪声模型并调整反向路径

DDIM 使用同一个噪声预测器，却允许选择不同的反向转移。常见写法是

\[
x_{t-1}=\sqrt{\bar\alpha_{t-1}}\,\hat x_0
+\sqrt{1-\bar\alpha_{t-1}-\sigma_t^2}\,\epsilon_\theta(x_t,t)
+\sigma_t z,\qquad z\sim\mathcal N(0,I).
\]

其中 \(\sigma_t\) 控制每一步额外注入的随机性。取 \(\sigma_t=0\) 时，随机噪声项消失，更新成为确定性映射：

\[
x_{t-1}=\sqrt{\bar\alpha_{t-1}}\,\hat x_0
+\sqrt{1-\bar\alpha_{t-1}}\,\epsilon_\theta(x_t,t).
\]

这也解释了 DDIM 怎样跳过部分时间步：采样时可以挑选较稀疏的时间步序列，以更少的网络调用完成生成。确定性路径仍然依赖网络对噪声的估计质量，因此预测误差会沿采样过程传递。

## 2. Score-based 方法：学习分布在各处怎样变化

Score 是对数概率密度关于输入的梯度：

\[
s_\theta(x,t)\approx\nabla_x\log p_t(x).
\]

它描述在当前噪声等级下，沿哪个方向移动会更接近高概率区域。Score-based 模型通过在不同噪声尺度上学习这个方向场，再利用 Langevin dynamics 或随机微分方程构造采样过程。课堂把 DDPM、SMLD、Langevin 方法与 SDE 放在同一条脉络中讨论：它们都在处理如何表示逐渐加噪的分布，以及怎样沿反向过程从噪声回到数据。

复习时应能解释噪声等级为何重要、score 表示什么，以及随机项在反向采样中起什么作用。考试范围以教师发布的 Quiz 2 正式通知为准。

## 3. LLM：从 Token、模型架构到指令微调

看完课件后，我意识到自己对 BERT、GPT-3、InstructGPT 这些名字有印象，却缺少对它们训练机制和结构差异的理解。我把这部分按一条主线重新串起来：文本怎样变成 token，Transformer 怎样处理 token，预训练目标教会模型什么，再看不同模型怎样把这些能力用于具体任务。

### 3.1 先把 LLM 的输入与训练目标连起来

大语言模型的计算入口是一串离散 token。Tokenizer 把文字切成 token，再将每个 token 映射成整数 ID；模型查表得到向量，加入位置等信息，经多层 Transformer 计算后，对下一个 token 的可能性给出分布。生成时，模型选出或采样一个 token，接到上下文末尾，再重复同一过程。

自回归语言模型（autoregressive LM）的训练目标，是让真实下一个 token 在模型给出的分布中获得高概率：

\[
\mathcal L_{\mathrm{AR}}(\theta)=-\sum_{t=1}^{T}\log p_\theta(x_t\mid x_{<t}).
\]

这里 \(x_{<t}\) 是当前位置之前的 token。训练时文本本身就提供了监督信号：把一段文本错开一格，前缀作为输入，下一个 token 作为目标。模型在海量文本上反复练习这个任务，逐渐把词法、句法、常见表达和文本中的事实关联编码进参数。此处的“知识”描述的是模型在 token 预测中表现出的关联能力。

Transformer block 内，self-attention 根据当前 token 与其他可见 token 的关系汇集上下文；前馈网络（FFN）再对每个位置的表示作非线性变换。Attention 的基本计算是

\[
\operatorname{Attention}(Q,K,V)=\operatorname{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right)V.
\]

\(QK^\top\) 给出 token 间的匹配分数，softmax 将每行变成权重，再对 \(V\) 加权求和。GPT 的 causal mask 会把当前位置右侧的分数屏蔽掉，因此训练和生成遵守同一信息方向；BERT 允许同时读取左右文，但使用不同的预训练任务。

### 3.2 Tokenizer：为什么模型要把词切成子词

子词 tokenization 在词表规模和序列长度之间折中：常见片段可以直接表示，低频词、姓名、新词和拼写变化也能拆成较小片段。一个 token 可能是整词、词根、字符片段或标点，并不固定对应“一个英文单词”或“一个汉字”。

课件用 hugs 演示了两种合并思路。WordPiece 逐步把字符或片段合成词表项，分词时从当前位置找词表中最长的匹配；`##` 标记一个片段接在词中间，例如 `hugs` 可切成 `hug` 和 `##s`。课件还演示了 WordPiece 的 pair score：

\[
\mathrm{score}(a,b)=\frac{\mathrm{freq}(a,b)}{\mathrm{freq}(a)\,\mathrm{freq}(b)}.
\]

因此它会考虑一个相邻组合相对于两个部件各自频率有多特别，而非只挑出现次数最多的组合。若词表里找不到可用片段，课件中的 WordPiece 例子会回退到 `[UNK]`。

BPE（Byte-Pair Encoding）从字符或字节开始，反复合并语料中频率最高的相邻 pair，并把合并规则记下来。新文本先按同样方式预切分，再按学习出的规则执行合并。GPT 系列使用 BPE 类方法；字节级词表也可以覆盖未在训练词表里完整出现过的文本。理解这一步很有用：模型处理的是 token ID 序列，token 的切分方式会影响序列长度、上下文窗口里能容纳多少文字，以及模型学习到的常见片段。

### 3.3 三种 Transformer 语言模型架构

| 架构 | 代表模型 | 每个位置能读取的信息 | 常见训练目标与用途 |
| --- | --- | --- | --- |
| Encoder-only | BERT | 输入序列左右两侧的上下文 | 掩码词预测；生成上下文表示，适合分类、抽取和匹配等理解任务 |
| Decoder-only | GPT | 当前 token 左侧的前文 | 下一个 token 预测；以生成方式完成续写、问答和多种文本任务 |
| Encoder-decoder | T5 | Encoder 读取完整输入，Decoder 按顺序生成输出 | 将输入文本转换成目标文本，统一处理摘要、问答、分类等任务 |

差异的核心在于信息流与训练目标。Encoder-only 训练时能用右侧上下文补全被遮挡位置；Decoder-only 训练时遵守从左向右的因果约束；Encoder-decoder 先把输入编码成上下文表示，再由 Decoder 生成答案。

### 3.4 BERT：用双向上下文恢复被遮住的词

BERT（Bidirectional Encoder Representations from Transformers）是多层双向 Transformer encoder。它将 token embedding、position embedding 和句子 segment embedding 相加作为输入；课件列出 WordPiece 词表约 30,000 项、位置 embedding 最长支持 512 tokens。句子对可用 `[SEP]` 分隔，`[CLS]` 放在开头，常用于分类任务的整体表示。课件记录 BERT Base 为 12 层、隐藏维度 768、12 个 attention heads、约 110M 参数；BERT Large 为 24 层、隐藏维度 1024、16 个 heads、约 340M 参数，两者的 FFN 中间维度为隐藏维度的 4 倍。

![BERT 输入表示：token、segment 和 position embedding 相加](/blog/2026/11-24/aims5710-llm-p11.png)

**MLM（Masked Language Modeling）**：从输入中选出 15% 的 token 作为预测目标。课件给出的替换方式是：其中 80% 换成 `[MASK]`，10% 换成随机 token，10% 保持原样；模型在顶层恢复原 token。比如 `my dog is hairy` 可以变成 `my dog is [MASK]`，目标是预测 `hairy`。双向 encoder 能同时利用左、右文脉，因而可以学习被遮挡词两侧的线索。

令 \(M\) 表示被选中预测的位置、\(\tilde{x}\) 表示替换后的输入，MLM 的损失可写为

\[
\mathcal L_{\mathrm{MLM}}=-\sum_{i\in M}\log p_\theta(x_i\mid\tilde{x}).
\]

随机替换和保留原词让模型需要综合 `[MASK]`、随机 token 与上下文来恢复目标，也缩小了预训练输入和下游普通文本之间的差异。原始 BERT 论文介绍了 MLM 与 NSP 两个预训练任务，后来研究对 NSP 的必要性也有进一步讨论。细节可对照 [BERT 原论文](https://arxiv.org/abs/1810.04805)。

![BERT 的 MLM：随机遮蔽并预测原 token](/blog/2026/11-24/aims5710-llm-p12.png)

**NSP（Next Sentence Prediction）**：输入句子 A 和句子 B，判断 B 是否为语料中紧随 A 的下一句；课件用 50% 真后句、50% 随机句构造正负样本，再由 `[CLS]` 表示做二分类。这个目标让模型接触句间关系。BERT 迁移到问答、自然语言推断等任务时，通常保留预训练权重，接上任务输出层，再用标注数据微调整个模型。

![BERT 的 NSP：判断句子 B 是否接在句子 A 后面](/blog/2026/11-24/aims5710-llm-p13.png)

### 3.5 T5：把不同任务统一成文本到文本

T5（Text-to-Text Transfer Transformer）采用 encoder-decoder，并把输入与输出都表示为文本。摘要是“文章 → 摘要”，翻译是“源语言句子 → 目标语言句子”，分类也可以写成“文本 → 类别名称”。这让同一套模型结构能通过不同任务前缀和目标文本完成多种任务，再用下游数据微调。课件提到 T5 使用 C4（Colossal Clean Crawled Corpus）作为预训练语料；C4 从 Common Crawl 网页文本经过规则清洗和去重得到。课件列出的过滤操作包括保留以句末标点结束的行、剔除少于五句话的网页和少于三个词的行、移除 JavaScript 提示、lorem ipsum 占位文本及重复的三句片段。

T5 的去噪预训练会把连续文本 span 替换成 sentinel 标记，例如 `<X>`、`<Y>`。Encoder 读入带标记的损坏文本，Decoder 按顺序生成被删掉的 span 与后续标记。课件示例把 “Thank you **for inviting** me to your party **last** week.” 变成 “Thank you `<X>` me to your party `<Y>` week.”，目标是 `<X> for inviting <Y> last <Z>`。它训练模型根据两侧语境还原片段，形式上与 BERT 的独立 token mask 不同。

![T5 span corruption：输入中用 sentinel 标记缺失片段，再让 Decoder 还原](/blog/2026/11-24/aims5710-llm-p18.png)

### 3.6 GPT：把下一个 token 预测扩展成多种任务

GPT（Generative Pretrained Transformer）是 decoder-only、自回归模型。它根据已出现的 token 预测下一个 token，因此可以逐 token 续写；同一训练目标也能支持多种文本任务。任务格式、微调数据和模型规模共同影响模型如何迁移这些能力。

#### 3.6.1 GPT-1：先预训练，再为下游任务微调

GPT-1 先在未标注文本上做下一 token 预测，再把下游任务整理为可读文本序列，添加任务所需的输入分隔和输出层，并用有标签数据微调。分类、文本蕴含、相似度和多选题可以用不同的序列组织方式交给同一个 Transformer。课件列出 12 层、隐藏维度 768、12 个 attention heads、FFN 维度 3072，约 117M 参数；预训练语料 BooksCorpus 含有长段连续文本。

课件第 30 页把 BooksCorpus 写成 70 本书；GPT-1 原论文记载的是 7,000 多本未出版书籍，我按原论文校正此处。模型规格与训练方法可查看 [GPT-1 原论文](https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf)。

#### 3.6.2 GPT-2：把任务写进文本提示

GPT-2 把多种任务视为条件文本生成：输入一段文本，模型继续预测后续内容。摘要、问答和翻译等任务可以通过格式标记放进 prompt，例如 `TL;DR:` 或 `Q: ... A:`；训练语料里已有类似格式，模型推理时就沿着文本模式作答。这类设置也叫 zero-shot：给任务描述或格式，不再针对这道题提供标注训练样本。

课件列出 GPT-2 的 1.5B 参数、40GB WebText、最高 1024 token 上下文，并介绍其加深模型时的归一化和残差初始化改动。重点是看到同一生成目标如何借不同任务格式展示迁移能力。可参看 [GPT-2 技术说明](https://openai.com/index/better-language-models/)。

#### 3.6.3 GPT-3：在 prompt 里临时学习任务

GPT-3 将模型规模扩大到 175B 参数，并系统比较 zero-shot、one-shot 和 few-shot：zero-shot 只给任务说明；one-shot 给一个演示；few-shot 给少量输入—输出示例。模型随后在同一上下文中继续生成答案，权重保持不变，所以这称为 in-context learning（ICL），与通过反向传播更新参数的 fine-tuning 不同。

可以把 prompt 看成一张临时给模型看的“题型示例卡”：

```text
Albert Einstein was German.
Mahatma Gandhi was Indian.
Marie Curie was Polish.
```

模型看到这几行后，继续补全同一类关系。few-shot 示例留在当前上下文中，模型根据其中的输入—输出形式预测新答案，参数保持不变；fine-tuning 则通过反向传播更新参数。few-shot 表现随模型规模增长而改善，是 GPT-3 论文的重要发现之一；不同任务的表现仍有差异，扩大模型也需要结合任务与评测方式考察。[GPT-3 原论文](https://arxiv.org/abs/2005.14165)报告的模型规模为 175B。

课件第 21 页的 GPT-3 参数表写成 17.5B，而后续页面和原论文均为 175B。课件第 34–35 页还列出约 45TB 训练数据与约 1,200 万美元训练成本；这两项是课件引用的历史口径，分别描述语料规模和训练费用。课件的 GPT-3 系列时间线还列出 Codex、InstructGPT、code-davinci-002、text-davinci-002/003 和 ChatGPT，展示了代码预训练、指令微调与多轮对话等不同发展方向。

课件还对比了两种迁移路线：BERT、T5 先预训练，再针对下游任务微调；自回归 GPT 则可以直接用生成统一多种输出，并通过 zero-shot / few-shot prompt 切换任务。模型很大时，为每种新任务反复微调成本高，prompt 让调用更轻；指令微调又把 few-shot 示例改成更自然的直接指令。

![GPT-3 的 ICL：预训练文本中学到关系模式，再用 prompt 示例呈现任务](/blog/2026/11-24/aims5710-llm-p35.png)

### 3.7 InstructGPT：把“续写文本”调成“按要求回答”

只训练 next-token objective，会让模型擅长续写互联网文本；用户输入一句要求时，训练目标本身没有规定回答必须有帮助、诚实或安全。InstructGPT 的想法是用人类示范和偏好继续训练 GPT，让生成结果更贴近用户意图。它采用 RLHF（Reinforcement Learning from Human Feedback），大致经过三个阶段：

1. **SFT（Supervised Fine-Tuning）**：标注者为 prompt 写出理想回答，用这些示范监督微调预训练 GPT，得到初步遵循指令的策略模型。
2. **Reward Model（RM）**：对同一个 prompt 采样多个候选回答，由标注者按偏好排序。奖励模型学习给回答打分，使人偏好的回答分数较高；分数反映标注者的相对偏好信号。
3. **PPO 优化策略**：当前策略生成回答，RM 给分，PPO 再调整策略，让高分回答更容易出现。训练中通常以参考模型的 KL 惩罚限制策略偏离 SFT 模型太远；课件图概括为“生成回答—奖励模型评分—PPO 更新”。

整个数据流可以写成：**人写示范 → SFT 学会模仿回答 → 人给多个输出排序 → RM 学偏好 → PPO 用奖励改策略**。若 \(y_w\) 是标注者更喜欢的回答、\(y_l\) 是较不喜欢的回答，奖励模型的一种成对训练损失为

\[
\mathcal L_{\mathrm{RM}}=-\log\sigma\!\left(r_\phi(x,y_w)-r_\phi(x,y_l)\right).
\]

PPO 阶段可以直观地写成“提高奖励、同时限制策略偏离 SFT 参考模型”：

\[
\max_\pi\;\mathbb E_{y\sim\pi(\cdot\mid x)}[r_\phi(x,y)]
-\beta D_{\mathrm{KL}}\!\left(\pi(\cdot\mid x)\Vert\pi_{\mathrm{SFT}}(\cdot\mid x)\right).
\]

课件提到示范 prompt 包含 API 用户请求及标注者编写的任务；论文还描述了由 40 位标注者编写多样化 prompt、示范回答和偏好比较。论文报告，在其人类评估 prompt 分布上，1.3B 的 InstructGPT 输出被偏好程度高于 175B GPT-3；这说明指令遵循表现同时取决于后训练数据与目标，参数规模是其中一项因素。[InstructGPT 原论文](https://arxiv.org/abs/2203.02155)。

![InstructGPT 三阶段：SFT、奖励模型和 PPO](/blog/2026/11-24/aims5710-llm-p42.png)

这也解释 GPT-3 与 InstructGPT 的界面差异：GPT-3 常依赖 few-shot 示例让模型猜任务；InstructGPT 经过指令示范与偏好训练后，可以更直接地接受自然语言指令。课件把新数据主要描述为教模型如何礼貌、无害和遵循偏好；更新事实知识仍需要训练数据、检索或专门的知识编辑方法。

### 3.8 模型参数里怎样存放语言和世界知识

课件把 LLM 中的知识分为语言知识（语法、词性、句法、语义）和世界知识（事实、常识）。训练文本让模型学到 token 之间反复共现的模式；其中有些关联会以参数形式存入网络，有些能力则依赖推理时上下文提供的信息。

一种研究解释把 Transformer 的 FFN 看作 key-value memory。先用 attention 从上下文取回相关信息，再将当前表示送入 FFN；第一层及非线性激活决定哪些隐藏单元响应，第二层把被激活单元的值组合回模型表示。这个视角能帮助理解参数如何联结上下文与后续 token 分布。单条事实通常由分布式参数和上下文共同表征，可阅读 [Transformer Feed-Forward Layers Are Key-Value Memories](https://arxiv.org/abs/2012.14913) 了解这类机制解释。

![课件中的 FFN 知识存储解释：attention 提供上下文，FFN 以键值记忆视角组合知识](/blog/2026/11-24/aims5710-llm-p52.png)

如果某条事实过时，课件整理了三种知识更新路线：回到训练数据修正后重新训练；构造新例子微调模型；定位与事实关联的参数并直接编辑。它们分别付出全量训练成本、持续微调成本和参数定位及编辑风险。数据检索也可以让模型在回答时读取外部新资料，而不用把每次更新都写回模型权重。

### 3.9 Scaling Laws：参数、数据与算力要一起考虑

Scaling Laws 研究语言模型的测试 loss 怎样随参数量、训练 token 数和算力变化。课件介绍 Kaplan 等人的早期结果：固定算力增加时，模型规模和训练数据需要按一定比例分配；课件以 10 倍计算资源为例，给出参数量约 5.5 倍、数据量约 1.8 倍的配比。DeepMind 后来的 Chinchilla 工作则强调当时许多模型训练 token 不够，在同一 10 倍算力例子中，参数量与数据量都约扩大 3.3 倍。

因此，比较模型时要把参数规模、训练 token 和算力预算放在一起看。参数多而训练 token 不足，或数据增长与模型容量不匹配，都会降低算力使用效率。课件第 56 页还展示了某些任务在特定模型规模附近性能明显跃升的曲线；这是对应基准与评测方式下的观察。两篇研究给出的经验关系可分别查看 [Kaplan 等人的 Scaling Laws](https://arxiv.org/abs/2001.08361) 与 [Chinchilla 计算最优缩放研究](https://arxiv.org/abs/2203.15556)。

![Scaling Laws 课件图：测试 loss 随计算量、数据和参数规模变化](/blog/2026/11-24/aims5710-llm-p55.png)

### 3.10 Prompt 怎样诱导多步推理

课件将提升推理能力的方法分为 prompt 方法与训练数据方法。代码语料提供大量精确的符号操作和程序模式；课件指出 code-davinci-002 在其所引评测上比 GPT-3 davinci 高出约 20–50%，这是特定任务与模型版本的结果。

Prompt 方法中，**zero-shot CoT** 在题目后加入 “Let’s think step by step”，并提示模型最后给出答案；**few-shot CoT** 则先提供带中间步骤的题目示范，让模型照着组织解题过程。前者对应 [Large Language Models are Zero-Shot Reasoners](https://arxiv.org/abs/2205.11916)，后者对应 [Chain-of-Thought Prompting Elicits Reasoning in Large Language Models](https://arxiv.org/abs/2201.11903)。

![Zero-shot CoT：先让模型生成中间步骤，再从后续输出提取答案](/blog/2026/11-24/aims5710-llm-p58.png)

**Self-consistency** 从同一道题采样多条推理路径，再按最终答案聚合或投票；它把单条贪心解码换成多条路径的答案一致性判断，代价是增加生成次数。[原论文](https://arxiv.org/abs/2203.11171)把它描述为对多条推理路径边缘化，实践中常用答案频率作为近似聚合方式。

![Self-consistency：生成多条推理路径后聚合最终答案](/blog/2026/11-24/aims5710-llm-p60.png)

**Least-to-most / Divide-and-Conquer** 先让模型把大问题拆成子问题，逐个生成子答案，再把这些结果放回上下文解决原问题。它将一个长推理目标改写成多个有顺序的小目标；前面子问题的错误也会传递到后续答案。课件还提到多模态训练与更自然的指令界面：输入输出类型拓展到图像、声音等内容，模型接口则让用户更直接地调用预训练能力。

### 3.11 这部分知识的学习检查

1. 能从 tokenization、embedding、Transformer block 讲到 next-token prediction 的训练与生成循环。
2. 能说清 BERT 的双向 MLM/NSP、GPT 的因果 next-token 目标、T5 的 span corruption 和 text-to-text 迁移。
3. 能区别 GPT-3 的 in-context learning 与 fine-tuning：前者把示例放在上下文里，后者更新参数。
4. 能从示范数据、偏好排序、奖励模型和 PPO 讲清 InstructGPT 的 RLHF 流程。
5. 能解释 FFN key-value memory 是一种机制视角，并说出参数、数据、算力共同影响训练结果。
6. 能用步骤说明 zero-shot CoT、few-shot CoT、self-consistency 和 least-to-most 各自怎样构造推理过程。

## 4. Quiz 2：安排与复习边界

根据教师发布的正式通知，Quiz 2 安排如下：

- **时间与地点：** 2026 年 12 月 1 日（周二）18:30–20:30，YIA LT4。
- **形式：** 闭卷，可带一张实体双面 cheatsheet；可打印或手写，内容可包括公式、定义、图示和其他笔记。
- **结构：** 共 3 道大题，其中 1 题为选择题，另 2 题考计算与概念理解；题目风格与 Quiz 1 类似。
- **范围：** Week 7–11 的课堂内容。
- **建议准备：** 复习课件、课堂推导和关键概念、作业题，并完成 Blackboard 上的 practice exam；考试开始前提前几分钟到场。

通知说的是“三道题”，而练习卷把内容分成四个 Exercise。

## 5. Practice Exam：把概念落实到计算

### 5.1 Transformer 选择题

练习卷的选择题覆盖多头注意力、注意力矩阵形状、softmax 平移不变性、Pre-LN 和子词切分。多头注意力的作用是让不同 head 在各自学习到的投影空间中提取不同关系；序列长度为 \(n\) 时，\(QK^\top\) 的形状为 \(n\times n\)，因此有 \(n^2\) 个分数。对同一行所有 logit 加上相同常数不会改变 softmax 概率；Pre-LN 是在注意力或 FFN 子层之前先做归一化。

### 5.2 因果 mask 的手算

练习给出 \(Q=K=I_2\)、\(V=\operatorname{diag}(2,4)\)、\(d_k=2\)。未屏蔽时，注意力分数矩阵是 \(I_2/\sqrt2\)。令 \(a=e^{1/\sqrt2}\)，应用因果 mask 并按行做 softmax 后：

\[
A=\begin{bmatrix}1&0\\[2pt]\frac{1}{1+a}&\frac{a}{1+a}\end{bmatrix},\qquad
AV=\begin{bmatrix}2&0\\[2pt]\frac{2}{1+a}&\frac{4a}{1+a}\end{bmatrix}.
\]

第一行只能看当前位置，因此第一个 token 的输出不受第二个 token 影响。这个例子同时检查了 mask 的方向、softmax 的归一化维度，以及矩阵乘法的列含义。

### 5.3 Dynamic Tanh 的梯度

练习中的变换为 \(y=\gamma\tanh(\alpha x)+\beta\)，损失 \(J=\tfrac12(y-1)^2\)。在 \(x=0,\alpha=1,\gamma=2,\beta=0\) 时，\(y=0\)、\(J=\tfrac12\)，且

\[
\frac{\partial J}{\partial y}=y-1=-1,\quad
\frac{\partial y}{\partial x}=\gamma\alpha\operatorname{sech}^2(\alpha x)=2,
\]

所以 \(\partial J/\partial x=-2\)。另外，\(\partial y/\partial\alpha=\gamma x\operatorname{sech}^2(\alpha x)=0\)，故 \(\partial J/\partial\alpha=0\)；而 \(\partial J/\partial\beta=-1\)。

### 5.4 从前向高斯链推到闭式分布

练习要求推导

\[
q(x_t\mid x_0)=\mathcal N(\sqrt{\bar\alpha_t}x_0,(1-\bar\alpha_t)I).
\]

可从一步转移 \(x_t=\sqrt{\alpha_t}x_{t-1}+\sqrt{1-\alpha_t}\,\epsilon_t\) 反复代入。信号项的系数相乘为 \(\sqrt{\bar\alpha_t}\)；独立高斯噪声的协方差相加并望远镜化为 \(1-\bar\alpha_t\)。所以累计结果仍为高斯，并得到上面的均值和方差。

同一题还用数值检查 DDIM。给定 \(\bar\alpha_t=0.36\)、\(\bar\alpha_{t-1}=0.64\)、\(x_t=1.2\)、\(\epsilon_\theta=0.5\)，先算 \(\hat x_0=(1.2-0.8\times0.5)/0.6=4/3\)。确定性更新为

\[
x_{t-1}=0.8\cdot\frac43+0.6\cdot0.5=\frac{41}{30}\approx1.367.
\]

最后，噪声预测训练目标可写为对随机抽取的 \(t,x_0,\epsilon\) 计算 \(\|\epsilon-\epsilon_\theta(x_t,t)\|^2\)。时间步决定加噪程度，也就决定了模型当次需要处理的噪声尺度。

## 6. 复习时可以用的检查清单

1. 能从逐步前向转移推到 \(q(x_t\mid x_0)\)，并说明累计均值、方差的来源。
2. 能从噪声预测式解出 \(\hat x_0\)，再代入 DDIM 更新；区分随机采样与 \(\sigma_t=0\) 的确定性路径。
3. 能手算小型 attention、因果 mask、softmax 和简单链式梯度。
4. 能说明 score 的定义、噪声尺度的作用，以及 score-based 采样与扩散反向过程的联系。
5. 能解释 BERT、T5、GPT 的结构与训练目标，以及 GPT-3 的 ICL 和 InstructGPT 的 RLHF 流程。
6. 按 Week 7–11 回看作业、课件与课堂推导；完成 practice exam，并复核每一步推导与选项依据。
