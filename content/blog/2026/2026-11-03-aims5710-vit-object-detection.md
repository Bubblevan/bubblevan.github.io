---
schema: bubblevan/v1
id: blog-20261103-aims5710-vit-object-detection
content_kind: blog
title: "AIMS5710 Lecture 7：线性注意力、ViT 与目标检测"
date: 2026-11-03
updated: 2026-11-03
status: draft
visibility: public
summary: "从线性自注意力如何在示例中实现线性回归预测出发，解释 ViT 的 patch token、视觉 Transformer 的层次化改造，以及目标检测的指标与主流架构。"
topics: [AIMS5710, In-Context Learning, Linear Attention, Vision Transformer, Object Detection, DETR]
projects: []
aliases: []
authors: [bubblevan]
---

11 月 3 日的 AIMS5710 先用一个可分析的线性回归任务，说明 Transformer 怎样从上下文里的示例学会预测规则；随后把注意力机制放进图像任务，讲 ViT 以及窗口注意力、金字塔特征等变体，最后转到目标检测。把这堂课连起来的主问题是：**模型如何利用输入中的关系构造预测，以及视觉任务需要怎样的结构偏置与输出形式？**

本笔记以课堂转写、ViT 课件、目标检测课件和板书为依据。转写在目标检测部分结束于两阶段检测器的讨论中；因此后续课件中更完整的 SSD、YOLO、Focal Loss、FCOS 与 DETR 内容会标成课件脉络，不能据此断言老师当天逐页讲过或已确认其考试范围。

## 1. Transformer 怎样从示例中学会线性回归

先把任务限定得很简单。每个训练示例由特征向量 $x_i$ 和标签 $y_i$ 组成，标签由一个未知的线性规则产生：

$$
y_i = w^{*\top}x_i.
$$

模型还会看到一个待预测的查询向量 $x_{n+1}$。为了把它放进同一条序列，板书把查询位置的标签暂时补成 0；这个 0 是占位输入，不是真实答案。传统做法是先用示例估计参数 $w^*$，再计算 $w^{*\top}x_{n+1}$。课堂讨论的问题则是：能否训练一个 Transformer，直接把示例序列作为上下文输入，并在最后一个位置输出查询答案？这就是把 in-context learning 看成一种由模型权重学得的预测算法。

板书把一个线性自注意力层写成如下形式：

$$
\hat y_{n+1}
=\sum_{i=1}^{n}y_i\,x_i^\top A x_{n+1},
$$

其中 $x_i^\top A x_{n+1}$ 是示例 $i$ 对查询位置的线性匹配分数，$y_i$ 是被取回并汇总的信息，$A$ 是需要学习的矩阵。它和标准的 softmax attention 不同：这里使用线性相似度，目的是让运算可以化简，便于研究一个注意力层能够实现什么计算。

代入 $y_i=w^{*\top}x_i$，并把与 $i$ 无关的量移到求和之外：

$$
\begin{aligned}
\hat y_{n+1}
&=\sum_{i=1}^{n}w^{*\top}x_i\,x_i^\top A x_{n+1}\\
&=w^{*\top}\left(\sum_{i=1}^{n}x_ix_i^\top\right)A x_{n+1}.
\end{aligned}
$$

令 $B=\sum_i x_ix_i^\top$，它汇总了上下文样本的二阶统计量。若特征独立地来自各向同性的标准高斯分布，则 $\mathbb E[B]=nI_d$。在这个简化设定下，板书给出的矩阵解是 $A^*=\frac1nI_d$；于是平均意义下 $BA$ 接近单位映射，模型的输出就接近目标值 $w^{*\top}x_{n+1}$。

这个例子展示的是：在特定数据分布、线性相似度和平方误差目标下，注意力参数可以学出一种从示例到查询答案的计算规则。它不能直接推出每个 Transformer 都等同于最小二乘求解器。真实 Transformer 还包含 softmax、位置编码、残差和前馈层；课堂的高斯假设也让二阶统计量有清楚的期望值，有限样本仍会有波动。

老师花了一段时间把预测写成关于 $A$ 的期望 MSE，再讨论最优矩阵。这个推导的高阶矩计算较繁琐，老师在转写中说不会展开所有细节，并把 self-attention 理论分析定位为帮助理解工作机制。关于哪些细节是否明确“不考”，现有转写没有给出清楚的考试排除句，后文会单独记录证据边界。

## 2. ViT 怎样把图像变成 Transformer token

文本 Transformer 接收 token 序列；ViT 的第一步是把二维图像改写成序列。设输入图像大小为 $H\times W\times C$，切分边长为 $P$ 的不重叠 patch，则 patch 数为：

$$
N=\frac{H}{P}\frac{W}{P}.
$$

每个 patch 展平为长度 $P^2C$ 的向量，再通过线性映射变为 Transformer 的隐藏维度 $D$。接着加入位置编码，并把一个可学习的 `[CLS]` token 放到序列前端。编码器反复执行 self-attention 与 MLP；分类时读取 `[CLS]` 的最终表示，再交给分类头。

例如，$224\times224$ 的 RGB 图像用 $16\times16$ patch 时，每个 patch 有 $16\cdot16\cdot3=768$ 个像素值，patch 序列长为 $14\cdot14=196$；加上 `[CLS]` 后，Transformer 实际处理 197 个 token。位置编码不能省略：self-attention 本身对 token 顺序置换具有等变性，不知道两个 patch 原来分别位于左上角还是右下角，除非输入中另有位置信息。

![ViT 将图像切成 patch，展平并投影为 token，再加入位置编码和分类 token](/blog/2026/11-03/aims5710-vit-patch-embedding.png)

ViT 的优势和代价都来自全局 token 交互。一个 self-attention 层可让任意两个 patch 直接交换信息；其中 $QK^\top$ 与注意力权重乘 $V$ 的主要计算量随 $N^2D$ 增长，注意力矩阵也需要 $N^2$ 个分数。若图像边长不变而 patch 边长减半，token 数会变成四倍，注意力交互量会变成约十六倍。因此 patch 大小既影响细节保留，也影响计算和显存。

CNN 把局部连接和卷积核共享写进网络结构：邻近像素先交换信息，同一滤波器在不同位置重复使用。这些归纳偏置通常让 CNN 在数据较少时更容易训练。ViT 让 patch 之间更早地建立全局联系，表达更灵活，但往往需要更充分的数据或预训练。视觉 Transformer 也会用窗口、层次和多尺度设计引入局部结构。

## 3. 视觉 Transformer 为什么发展出不同结构

原始 ViT 用同一尺度的 patch token 穿过标准 Transformer encoder，适合图像分类。但检测和分割需要在多个空间尺度上定位对象或边界；高分辨率图像也会产生很长的 token 序列。后续结构主要在两个方向上改造它：减少全局注意力的成本，以及恢复金字塔式的多尺度特征。

**DeiT 用知识蒸馏改善数据效率。** CNN teacher 先在带标签数据上训练，ViT student 再学习匹配 teacher 的预测分布。相较只拟合 one-hot 标签，teacher 的软预测可以给出类别之间的相似关系；在可获得 teacher 预测的情况下，也能为未标注图像提供训练信号。它解决的是 ViT 训练数据效率问题，不改变“patch token 进入 Transformer”的主干思路。

![DeiT 先训练 CNN teacher，再让 ViT student 学习 teacher 的预测](/blog/2026/11-03/aims5710-deit-distillation.png)

**Swin Transformer 用窗口和层次减少成本。** 它把特征图分成窗口，在窗口内计算 self-attention。下一层移动窗口边界，让相邻窗口中的 patch 有机会交互；继续下采样或合并 patch 后，逐层形成分辨率较低、语义更强的特征。这既缩短了每次 attention 处理的序列，也产生适用于检测与分割的多尺度输出。

![Swin 在窗口内计算注意力，并通过 shifted windows 连接相邻窗口](/blog/2026/11-03/aims5710-swin-shifted-windows.png)

**PVT 把金字塔特征直接用于 Transformer。** 它逐层降低空间分辨率，并减少后续层的 token 数，形成 PVT 的 feature pyramid。检测器可以从不同尺度读取特征：高分辨率层保留小对象的位置信息，低分辨率层提供更大的上下文。

![PVT 逐层缩小特征图，并输出多个空间尺度供密集预测任务使用](/blog/2026/11-03/aims5710-pvt-pyramid.png)

课件还用 MLP-Mixer 展示另一种思路：在 token 维度混合不同 patch，再在通道维度混合特征，不使用 self-attention；SETR 把图像 patch 序列送入 Transformer 后再上采样成分割图；CLIP 则用图文配对学习图像和文本表示。它们分别改变了 token 交互方式、下游像素输出方式和监督信号，不应与原始 ViT 的分类架构混为一谈。

## 4. 目标检测要输出什么，怎样判断框预测得好不好

图像分类为整张图给一个或多个类别；目标检测需要为每个对象同时给出类别和 bounding box。常见框用中心坐标、宽和高表示，也可以用两个角点表示。模型需要回答“有什么”以及“在哪里”，因此检测误差同时包含分类错误和定位误差。

比较预测框 $B_p$ 与真实框 $B_g$ 时，常用交并比：

$$
\operatorname{IoU}(B_p,B_g)=\frac{|B_p\cap B_g|}{|B_p\cup B_g|}.
$$

IoU 越高，两个框重合越多。选定 IoU 门槛后，匹配到真实对象的预测可计为 TP，重复框或不匹配的预测计为 FP，漏掉对象计为 FN。于是：

$$
\operatorname{Precision}=\frac{TP}{TP+FP},\qquad
\operatorname{Recall}=\frac{TP}{TP+FN}.
$$

按置信度从高到低逐步纳入检测框，可以得到 precision–recall 曲线；曲线下面积形成 AP。COCO 常见的 AP@[.50:.95] 会在 IoU 0.50 到 0.95、步长 0.05 的十个门槛上计算 AP 再取平均。mAP 再对类别求平均。比较结果时要说清楚报告的是哪种 IoU 约定，不能把所有 AP 数字看成同一指标。

一个对象周围常会出现多个高分框。NMS 按类别处理：保留分数最高的框，删除与它 IoU 超过门槛的低分框，再重复直到剩余框不重叠到需要压制的程度。它是推理阶段的去重步骤；门槛过低会误删挨得很近的不同对象，过高则可能保留多个重复框。

![Greedy NMS 按类别保留高分框，并压制重叠度过高的低分框](/blog/2026/11-03/aims5710-detection-nms.png)

## 5. 两阶段检测器怎样逐步学会生成候选框

R-CNN 系列先找可能包含对象的区域，再对区域分类并修正框。这个发展过程的主线是：候选从哪里来、图像特征能否共享、候选框能否由网络学习。

| 架构 | 候选框与特征 | 主要计算特点 |
| --- | --- | --- |
| R-CNN | Selective Search 产生候选；每个区域分别裁剪并运行 CNN | 约 2,000 个区域重复提特征，训练和推理成本高 |
| Fast R-CNN | 整图先运行一次 CNN；RoI Pooling 从共享特征图提取区域特征 | 分类与边界框回归共享图像特征，但候选仍来自外部算法 |
| Faster R-CNN | 在共享特征图上加入 Region Proposal Network（RPN） | RPN 学习提出候选，与后续区域分类和回归组成两阶段检测器 |

RPN 在特征图每个空间位置放置一组 anchor。课件给出 3 种尺度和 3 种宽高比，共 9 个 anchor；网络预测每个 anchor 是否为对象，并回归它相对真实框的位置修正。之后再用候选区域特征预测类别和更精确的框。

![Faster R-CNN 在每个特征位置上用多尺度、多宽高比 anchors 生成候选框](/blog/2026/11-03/aims5710-faster-rcnn-anchors.png)

RoI Pooling 会把连续区域坐标量化到离散特征格点，可能带来定位偏差。RoI Align 用双线性插值在指定位置读取特征，减少坐标取整造成的错位。小对象还会在深层低分辨率特征图上变得过小；Feature Pyramid Network（FPN）从高层特征向上采样，并与同尺度的浅层特征横向融合，把高分辨率定位信息和低分辨率语义信息结合起来，再按对象尺度选择适合的特征层。

![FPN 组合不同空间分辨率的特征，为大小不同的对象提供检测尺度](/blog/2026/11-03/aims5710-feature-pyramid-network.png)

Mask R-CNN 在分类和框回归之外增加实例 mask 分支，把任务从“对象的矩形范围”扩展为“每个对象各自的像素区域”。这和语义分割不同：实例分割需要区分同一类别的不同对象。

## 6. 单阶段检测器怎样在一次前向中预测对象

SSD 和 YOLO 不先运行独立的候选生成器，再逐个分类区域；它们直接在多个位置或特征尺度上预测类别与框。省掉候选筛选阶段后，推理路径更短，但每张图中背景位置远多于对象位置，训练时容易被大量简单负样本主导。

YOLO 把图像特征图划成网格，每个网格位置预测若干框、置信度和类别。SSD 在不同分辨率特征图上做类似预测，借助浅层高分辨率特征处理较小对象、深层低分辨率特征处理较大对象。两种方法的实现不同，但共同点是一次前向就产出密集候选，再用置信度筛选和 NMS 得到最终框。

![YOLO 在网格位置直接预测边界框和类别，是单阶段检测器](/blog/2026/11-03/aims5710-yolo.png)

Focal Loss 针对正负样本数量严重不平衡的问题。令 $p_t$ 表示模型对真实类别的概率，普通交叉熵是 $-\log p_t$；Focal Loss 再乘上 $(1-p_t)^\gamma$：

$$
\operatorname{FL}(p_t)=-\alpha_t(1-p_t)^\gamma\log p_t.
$$

若样本容易分类，$p_t$ 接近 1，调制因子会明显减小它的损失；难样本的 $p_t$ 较低，损失仍然较大。这样大量简单背景框不会压过少量对象样本。这里的 $\gamma$ 调整聚焦难例的程度，$\alpha_t$ 用来平衡类别；它们处理的是样本权重，不会自动修正错误的标注。

![Focal Loss 降低容易分类样本的权重，把训练重点留给更难的候选](/blog/2026/11-03/aims5710-focal-loss.png)

FCOS 则展示 anchor-free 的单阶段路线：每个特征图位置直接预测它到框左、上、右、下边界的距离，并用 centerness 降低偏离对象中心的位置所产生的低质量框。它减少了 anchor 尺度、宽高比和正负样本匹配门槛等人工设定，但仍需要多尺度特征图来覆盖大小不同的对象。

## 7. DETR 为什么把检测写成集合预测

传统检测器先产生许多候选框，再靠规则筛选和匹配。DETR 把一张图中的对象视为一个无序集合：CNN backbone 先提取视觉特征，Transformer encoder 建模全局关系，decoder 的 object queries 各自尝试表示一个对象，预测头输出类别和框。

输出是固定数量 $N$ 个候选；若真实对象更少，就把剩余项标为 no-object。训练时用 Hungarian algorithm 找到预测集合与真实集合之间代价最小的一对一匹配，再计算分类和框回归损失。由于每个真实对象只匹配一个预测，模型不需要人工指定大量 anchor 的正负标签；最终框集合也不需要传统 NMS 去重。

![DETR 由 CNN 特征、Transformer encoder/decoder 和 object queries 组成](/blog/2026/11-03/aims5710-detr-overview.png)

![DETR 用二分图匹配为预测集合和真实对象建立一对一对应](/blog/2026/11-03/aims5710-detr-matching.png)

DETR 把训练时的对象分配和推理时的去重，都改写成集合预测问题。课件还列出把 Transformer 用于语义分割的 SETR；那条路线输出像素级 mask，DETR 则输出对象框，两者解决的任务不同。

## 8. 课堂安排与考试信息：哪些话能确认

录音开场有三项课程安排：

- 老师考虑把 Quiz 2 的作答时间缩短到约两小时，因为有同学做上一场考试花了两至两个半小时；当时说的是“考虑”，没有宣布最终时长。
- 老师预计下一次 lecture 前完成上一场考试批改，并发布分数统计。
- 老师说 12 月 1 日还有一次 quiz，并称它是本课程的 final；内容主要侧重课程后半部分。是否另加 optional homework 也仍在考虑。

关于你提醒的 **“will not be in the exam”**，以及后来回忆的 **“will not be the step”**：我在转写中找到了两处含 `will not` 的话，但没有找到明确谈考试排除范围的句子。51:23 老师说准备讲目标函数优化时 “I will not go into the detail”，指的是不展开推导细节。59:30 的转写则是含混的 “for the second time I will not, you're welcome to compute this”；结合前面 57:02、57:47 正在把二阶矩推导按指标相等与不等的情况拆开，这句可能是在说第二项或第二种情况的计算，但转写不足以确认原词。它很可能就是你记得的 “step” 附近那句话，语境仍是推导，不是考试安排。1:03:45 老师又说 self-attention 理论分析主要帮助理解机制，“no need to … worry too much about it”；这也没有明确说不考。

因此目前能确认的是：录音开场说 12 月 1 日还有一次 quiz，称为本课程 final，内容主要侧重后半学期；Quiz 2 时长和额外作业当时都还未定。至于某个推导步骤是否不考，现有转写没有足够证据；要确认原句，需要回听约 59:30 的原音，不能把 “I will not go into the detail” 或含混的 “second time” 自动解释成免考声明。

## 相关笔记

- [10 月 20 日：Attention、线性记忆与 Quiz 1 复习](/blog/2026/2026-10-20-aims5710-attention-transformer/)
- [10 月 28 日：AIMS5701 的 Computer Vision、检测与语义分割](/blog/2026/2026-10-28-aims5701-computer-vision/)
