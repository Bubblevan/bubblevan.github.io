---
schema: bubblevan/v1
id: blog-20260908-aims5710-machine-learning-basics
content_kind: blog
title: "AIMS5710：机器学习基础、回归与分类"
date: 2026-09-08
updated: 2026-10-25
status: draft
visibility: public
summary: "记录 AIMS5710 的机器学习基础、线性回归与分类，并补入 HW3 对 Smooth L1 回归梯度的推导。"
topics: [AIMS5710, Machine Learning, Deep Learning, CUHK]
projects: []
aliases: []
authors: [bubblevan]
---

今天整理 AIMS5710《Deep Learning Fundamentals and Theories》的课程介绍、Machine Learning Basics 讲义和 Homework 1。下面的公式和结论来自课程材料；还没有把 Homework 1 做成完整解答。

## 课程安排与评价方式

AIMS5710 是一门 5000 级课程，课程默认学生已经掌握微积分、线性代数和概率，因此授课节奏会比较快。课程默认面授，课程网站包括 Blackboard 和 Piazza；参考书是 Goodfellow、Bengio、Courville 合著的《Deep Learning》。

课程的评价方式是 Homework 50%、Quiz 1 25%、Quiz 2 25%。作业允许使用 AI，但需要明确致谢；迟交一周以内会扣除该作业所得分数的 20%。课程安排依次经过机器学习基础、多层感知机、卷积神经网络、深度网络优化、循环神经网络、Transformer、生成网络和高级主题。Homework 1 在第一周发布，Homework 2 在第四周发布，Homework 3 在 Quiz 1 周发布，具体截止时间以 Blackboard 为准。

## 从机器学习到深度学习：背景补充

机器学习的目标是从训练数据中学习输入到输出的映射函数。监督学习使用带标签的输入输出对，分类输出离散类别，回归输出连续数值。实际系统还需要经历数据收集、标注、特征提取、模型训练、验证和测试等步骤。

特征不是越多越好，好的特征应当帮助不同类别在特征空间中形成清晰的决策边界。训练集、验证集和测试集必须区分；训练集上达到很高准确率，不代表模型能够处理新样本。模型容量太小、无法拟合训练数据时是欠拟合；模型容量过大、过度记住训练样本而失去泛化能力时是过拟合。真正要优化的是对未见过数据的泛化能力。

深度学习的优势主要来自三点：能够处理大规模训练数据，能够利用 GPU / TPU 等并行计算资源，并且可以通过多层神经网络自动学习更合适的特征表示。课程中的线性回归、逻辑回归和 softmax 回归，正好构成理解后续神经网络训练与反向传播的基础。

## 先把机器学习写成一个映射问题

课程从一个基本目标开始：利用训练数据学习一个映射函数，把输入特征向量映射为目标输出。若函数形式固定，可以用参数向量 \(\theta\) 表示待学习的模型，并通过训练集

\[
D=\{(x^{(1)},y^{(1)}),(x^{(2)},y^{(2)}),\ldots,(x^{(m)},y^{(m)})\}
\]

估计一个预测函数 \(\hat f\)。函数的参数形式会影响模型能否表达数据中的关系，这部分设计通常需要结合问题本身的知识。

监督学习的输入是成对的特征和目标。目标是连续值时，问题通常称为回归；目标是有限个离散类别时，问题通常称为分类。课程给出的通用流程是：定义输入与输出、选择函数形式、定义代价函数、优化参数，然后在未见过的样本上测试。

## 线性回归把预测写成参数和特征的内积

在线性回归中，给特征补上常数项 \(x_0=1\)，模型可以写成

\[
h_\theta(x)=\theta^T x=\theta_0+\theta_1x_1+\cdots+\theta_nx_n
\]

课程使用平方误差代价函数衡量训练集上的预测偏差：

\[
J(\theta)=\frac{1}{2}\sum_{i=1}^{m}\left(h_\theta(x^{(i)})-y^{(i)}\right)^2
\]

学习参数就是最小化这个代价函数。梯度下降从一组初始参数开始，沿负梯度方向更新：

\[
\theta_j\leftarrow\theta_j-\alpha\frac{\partial J(\theta)}{\partial\theta_j}
\]

讲义还比较了三种更新粒度：每轮使用全部训练样本的 batch gradient descent、每轮只使用一个样本的 stochastic gradient descent，以及取两者之间的 mini-batch gradient descent。SGD 单次更新通常更快，但参数可能在最小值附近振荡；mini-batch 是实际训练中常见的折中。

### HW3 的 Smooth L1：小误差用平方，大误差用线性尾部

HW3 对回归损失的推导把这里的平方误差再往前推进了一步。按题目给出的阈值为 1、对 $N$ 个残差取平均的定义，令 $r_i=\hat y^{(i)}-y^{(i)}$，则

$$
J=\frac{1}{N}\sum_{i=1}^{N}\operatorname{SmoothL1}(r_i),\qquad
\operatorname{SmoothL1}(r)=
\begin{cases}
\frac{1}{2}r^2,&|r|<1,\\
|r|-\frac{1}{2},&|r|\geq1.
\end{cases}
$$

求 $\partial J/\partial\hat y^{(i)}$ 时，求和里其他 $N-1$ 项都不含这个预测值，导数为 0；而 $\partial r_i/\partial\hat y^{(i)}=1$。因此

$$
\frac{\partial J}{\partial\hat y^{(i)}}
=\frac{1}{N}
\begin{cases}
r_i,&|r_i|<1,\\
\operatorname{sign}(r_i),&|r_i|\geq1.
\end{cases}
$$

小残差处的梯度随误差线性变化；大残差处的单个坐标梯度被限制在 $-1$ 或 $1$，不再随残差绝对值继续增大。比如 $r=0.5$ 时未计平均因子的梯度是 $0.5$，$r=3$ 时是 $1$。这限制了单个大残差对梯度尺度的影响，但不保证整个网络的梯度范数永远不会变大；batch 求和/平均和网络中的链式乘积仍会影响总梯度。

在 $r=1$ 处，二次段和线性段的导数都为 $1$；在 $r=-1$ 处，两侧导数都为 $-1$，所以函数在分段边界处仍可导。

这个推导和注意力中的矩阵求导使用同一条记账方式：选定一个要微分的量，找出它影响哪些中间结果，再把每条路径的贡献相加。矩阵版见 [AIMS5710 Self-Attention 的 Q、K 梯度推导](/blog/2026/2026-10-20-aims5710-attention-transformer/)。这里的 $1/N$ 来自题目定义的 mean reduction；若实现改成 sum，梯度也会相应去掉该因子。

## 逻辑回归用 sigmoid 表示二分类概率

线性模型的输出没有范围限制，直接拿来表示二分类结果不合适。逻辑回归先计算 \(\theta^Tx\)，再通过 sigmoid 函数映射到 \([0,1]\)：

\[
h_\theta(x)=g(\theta^Tx)=\frac{1}{1+e^{-\theta^Tx}}
\]

这个连续输出可以解释为样本属于正类的置信度或概率。对标签 \(y\in\{0,1\}\)，课程把单个样本的概率写成

\[
p(y\mid x;\theta)=h_\theta(x)^y\left(1-h_\theta(x)\right)^{1-y}
\]

整个训练集的似然取对数后，乘法会变成求和，参数可以通过梯度上升最大化 log likelihood。Homework 1 进一步要求推导“sigmoid 假设配合 MSE/L2 损失”时的梯度，并讨论为什么这种损失组合通常不如二元交叉熵合适。

## softmax 把线性得分变成多分类概率

多分类时，每个类别先有一个线性得分 \(\Theta_j^Tx\)，再通过 softmax 归一化为类别概率：

\[
p(y=j\mid x;\Theta)=\frac{\exp(\Theta_j^Tx)}{\sum_{l=1}^{k}\exp(\Theta_l^Tx)}
\]

这些概率之和为 1。课程对 softmax 使用交叉熵代价函数，并用梯度下降更新所有类别的参数；即使某个训练样本只属于一个类别，其他类别对应的参数也会在同一次更新中发生变化。

## Homework 1 的要求与待确认事项

下面是 `homework_1.pdf` 中的课程作业要求，不是我额外添加的个人计划：

- 第 1 题（30 分）：给定两个样本和三个类别的 softmax 参数，计算归一化交叉熵、三个类别参数的负梯度，以及学习率为 0.1 时的一次梯度下降更新。
- 第 2 题（40 分）：推导逻辑分类假设配合 MSE/L2 损失时的梯度，并讨论不应这样组合的原因。
- 第 3 题（30 分）：为题目给出的 1D 和 2D 数据设计特征变换，使变换后的数据可以线性可分。

提交与格式方面，我在这份 PDF 中看到的是：到 Blackboard 查看截止时间并提交；截止后有 4 小时宽限；其他迟交按 0 分处理；结果可以保留分数或四舍五入到 3 位小数。PDF 没有明确写“可以使用 LaTeX”，所以这件事仍应以 Blackboard 或老师的最新通知为准。

课程介绍页还写了“AI 只能在明确致谢的情况下使用”，并给出了课程层面的迟交说明。它与 Homework 1 的具体表述不完全一致，实际提交前需要以 Blackboard 上当前作业页面为准。

目前状态是：课程基础概念已经整理，Homework 1 还没有开始推导和计算。
