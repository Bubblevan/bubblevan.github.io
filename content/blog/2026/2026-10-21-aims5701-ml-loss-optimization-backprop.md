---
schema: bubblevan/v1
id: blog-20261021-aims5701-ml-loss-optimization-backprop
content_kind: blog
title: "AIMS5701 Lecture 6：机器学习训练主线——概率、损失、优化与反向传播"
date: 2026-10-21
updated: 2026-10-25
status: draft
visibility: public
summary: "按 AIMS5701 Lecture 6 的课堂顺序，从学习反馈、条件概率与 softmax，推到 MLE/NLL、经验风险、梯度优化、mini-batch 和反向传播，并用课件关键图辅助复习。"
topics: [AIMS5701, Machine Learning, Softmax, Risk Minimization, Optimization, Backpropagation]
projects: []
aliases: []
authors: [bubblevan]
---

10 月 21 日这节是 AIMS5701《Fundamentals in AI》第 6 讲。课件首页给出的主题是 Intro to ML、Model、Loss、Optimization 和 Backpropagation；录音转写记录的课堂时间为 18:32–21:04。

课堂不是从某个网络结构讲起，而是沿着训练过程回答几个连续的问题：模型要表示什么，怎样定义预测错误，如何找到合适的参数，以及怎样高效地计算这些参数的梯度。我按这个顺序整理，并在对应概念旁放入从课件页中导出的图示。

开头的课程安排提到 Assignment 2 本周五截止、Assignment 3 已发布。AIMS5702 Assignment 3 notebook 是另一门课的作业；我把它放在文末作为反向传播和 ResNet 的实践对照，不把它混成今天的 AIMS5701 课堂内容。

## 1. 学习问题的差别，首先是反馈从哪里来

监督学习给出输入和目标输出的配对样本：

$$
\mathcal{D}=\{(x_i,y_i)\}_{i=1}^{N}.
$$

模型读取 $x_i$，产生预测，再与 $y_i$ 比较。目标是数值时常见任务是回归；目标是有限类别时则是分类。

无监督学习只有输入，没有人工提供的类别标签，目标是发现数据中的结构或表示。课堂用生成模型和自监督任务举例：BERT 可以从被遮住的词构造预测目标；相对图像块位置任务则从图像本身构造标签。这里的监督信号仍来自数据，只是不需要人工逐个标注类别。

强化学习的反馈来自与环境交互。Agent 根据 observation 选择 action，环境返回新 observation 和 reward；要优化的是一段决策过程中的累计回报，而不是每条输入对应一个固定的正确标签。

## 2. 分类器为什么输出概率，而不是只报一个类别？

课堂用手写数字说明，输入本身可能有歧义。一个笔迹看起来更像 5，但也可能有一定概率是 6 或 8；若模型只输出硬标签，这些不确定程度会被压成一个结果。

![课件中的手写数字样本及模型对各类别的概率输出](/blog/2026/10-21/aims5701-l6-prediction-probabilities.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 13 页。*

因此，分类模型可以先为每个类别产生一个 score（logit）$z_k$，再用 softmax 把这些分数变成总和为 1 的概率分布：

$$
p_\theta(y=k\mid x)=\frac{\exp(z_k)}{\sum_{j=1}^{C}\exp(z_j)}.
$$

二分类时，这种概率会在决策边界附近平滑变化：远离边界时模型更偏向某一类，边界附近则保留较大的不确定性。平滑输出也让后续的导数和梯度更新有意义；离散标签本身没有“稍微改变一点”的空间。

![课件中的一维分类概率曲线：边界附近不确定，远离边界后概率趋近 0 或 1](/blog/2026/10-21/aims5701-l6-softmax-boundary.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 23 页。*

从概率建模角度看，$X$ 和 $Y$ 是随机变量，联合分布可以按链式法则写作

$$
p(x,y)=p(x)\,p(y\mid x).
$$

监督分类主要学习条件分布 $p_\theta(y\mid x)$：给定输入之后，各个类别分别有多大概率。这里的 softmax 是一种常用的概率化方式；课上也提醒，关键是输出合法的非负概率并归一化，而不是把 softmax 当成唯一可能的函数。

## 3. 模型、损失和优化器是三个不同的决定

把机器学习方法写成可执行的训练程序，至少要分别决定三件事：

1. **Model class**：允许模型表示哪些函数，例如线性模型还是神经网络。
2. **Loss function**：怎样给一次预测打分，什么样的错误更严重。
3. **Optimizer**：怎样搜索参数，让损失下降。

之后才是用 GPU 等计算资源实际运行训练。Marr 的分析层次也帮助区分这些问题：损失函数回答“为什么这个目标值得优化”，模型和优化算法描述“做什么、怎么做”，计算设备则属于实现层面的选择。

### 从数据似然得到 NLL 和交叉熵

若训练样本可视为独立同分布的抽样，模型对整个数据集的条件似然是各样本条件概率的乘积。输入分布 $p(x_i)$ 对当前条件分类模型的参数 $\theta$ 是常数，因此最大化似然时，真正需要优化的是

$$
\theta^*=\arg\max_\theta\sum_{i=1}^{N}\log p_\theta(y_i\mid x_i).
$$

最大化 log-likelihood 等价于最小化它的相反数，即 negative log-likelihood（NLL）：

$$
\mathcal{L}_{\mathrm{NLL}}(\theta)
=-\sum_{i=1}^{N}\log p_\theta(y_i\mid x_i).
$$

取对数把很多小于 1 的概率连乘变成求和，也让优化目标更容易计算。对于 one-hot 分类标签，NLL 就是交叉熵的一种写法：

$$
\mathcal{L}_{\mathrm{CE}}(y,p)
=-\sum_{k=1}^{C} y_k\log p_k.
$$

因为只有真实类别对应的 $y_k=1$，每个样本的交叉熵最终只保留真实类别的 $-\log p_k$。模型给正确类别的概率越低，惩罚越大。

![课件从数据集似然、取对数到 MLE 与 NLL 的推导](/blog/2026/10-21/aims5701-l6-mle-nll.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 33 页。*

## 4. 训练集上的低损失，不等于对新数据表现好

理想的目标是最小化来自真实数据分布的期望损失，也就是真实风险：

$$
R(\theta)=
\mathbb{E}_{(X,Y)\sim p}
\left[\ell(f_\theta(X),Y)\right].
$$

训练时我们通常拿不到整个真实分布，只能计算有限数据集上的平均损失，即经验风险：

$$
\widehat{R}_{N}(\theta)=
\frac{1}{N}\sum_{i=1}^{N}
\ell(f_\theta(x_i),y_i).
$$

监督学习通常是在做经验风险最小化，但它只是对真实风险的样本近似。过拟合指经验风险低、真实风险却高，可能来自训练样本太少或模型容量过大；欠拟合指两种风险都高，可能是模型表达能力不足，也可能是优化器或学习率没有配置好。

![经验风险与真实风险的差异，以及过拟合和欠拟合示意](/blog/2026/10-21/aims5701-l6-empirical-risk.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 44 页。*

这一区分也解释了为什么不能只盯着训练损失。模型在训练样本上把曲线贴得很紧，不代表它学到的规律能推广到未见样本；评估时需要关注训练集以外的数据。

## 5. 梯度下降怎样让损失逐步变小？

把参数记作向量 $\theta$，损失记作 $\mathcal{L}(\theta)$。梯度指向局部上升最快的方向，所以梯度下降沿负梯度更新：

$$
\theta_{t+1}
=\theta_t-\eta\nabla_\theta\mathcal{L}(\theta_t),
$$

其中 $\eta$ 是 learning rate。对一维函数而言，斜率为正时往左走、斜率为负时往右走；多维时则对各参数坐标一起更新。

![课件用损失曲面、切线斜率和梯度向量说明梯度下降方向](/blog/2026/10-21/aims5701-l6-gradient-descent.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 38 页。*

Logistic regression 配合负对数似然有凸性；神经网络的损失面通常更复杂，可能出现局部最优、plateau 和 saddle point。课件用这些地形说明“每一步沿最陡方向走”不一定等于沿着整体最有效的路径走。

![课件对局部最优、平台区和鞍点的损失地形示意](/blog/2026/10-21/aims5701-l6-loss-landscape.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 49 页。*

Newton's method 会利用 Hessian（二阶导数）调整方向，但对参数很多的神经网络，显式计算和处理 Hessian 的成本很高。Momentum 则把当前梯度和之前累积的方向结合起来。课件给出的写法是

$$
g_k=\nabla_\theta\mathcal{L}(\theta_k)+\mu g_{k-1},
\qquad
\theta_{k+1}=\theta_k-\alpha g_k.
$$

如果相邻梯度方向来回摆动，累积方向会削弱相互抵消的分量；如果多个梯度持续指向同一方向，更新会更快。它增加的计算很少，但课件也提醒，这种简单 momentum 方法本身并没有很强的理论保证。

![Momentum 把历史方向混入当前梯度，减少来回摆动](/blog/2026/10-21/aims5701-l6-momentum.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 59 页。*

## 6. Mini-batch 和学习率分别解决什么问题？

Full-batch gradient descent 每次更新都要汇总全部 $N$ 个样本的梯度，数据集很大时一次更新就很昂贵。Stochastic gradient descent（SGD）每次只抽取大小为 $B$ 的 mini-batch，用这部分样本估计全数据梯度：

$$
g_k \approx \frac{1}{B}
\sum_{i\in\mathcal{B}_k}
\nabla_\theta\ell(f_\theta(x_i),y_i),
\qquad
\theta_{k+1}=\theta_k-\eta g_k.
$$

每次使用不同的 mini-batch，单步方向会有噪声，但避免了每次都扫描整个数据集。课件还提到，实践中可以先打乱数据集，再按连续区间组成 batch，以减少随机读取带来的开销；Momentum、Adam 等也可以与 mini-batch 更新结合。

![Mini-batch SGD 的梯度估计、参数更新与打乱数据的实践做法](/blog/2026/10-21/aims5701-l6-minibatch-sgd.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 62 页。*

学习率控制每次更新步幅。太小会让收敛变慢；太大可能反复越过较好的参数区域，导致损失停在较差水平。课件用 AlexNet 训练曲线展示了逐阶段降低 learning rate 的例子，数值依次是 0.01、0.001 和 0.0001；这是课件中的训练示例，不是本次作业的指定配置。

![课件用三阶段学习率衰减展示训练准确率和验证准确率的变化](/blog/2026/10-21/aims5701-l6-learning-rate-decay.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 64 页。*

## 7. Backpropagation 为什么要从损失端往回算？

神经网络可以看作一串函数复合：输入经过线性层、非线性激活和输出层，最后由 loss 汇总成一个标量。前向传播计算每层的中间值；反向传播从 loss 开始，用链式法则把梯度逐层传回参数。

![课件把线性层、激活、softmax 和交叉熵画成可沿反方向求导的计算图](/blog/2026/10-21/aims5701-l6-backprop-chain-rule.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 75 页。*

用列向量约定，设

$$
z^{(\ell)}=W^{(\ell)}a^{(\ell-1)}+b^{(\ell)},
\qquad
a^{(\ell)}=\sigma(z^{(\ell)}),
\qquad
\delta^{(\ell)}=\frac{\partial\mathcal{L}}{\partial z^{(\ell)}}.
$$

一层的参数梯度和传回上一层的梯度可以写成

$$
\frac{\partial\mathcal{L}}{\partial W^{(\ell)}}
=\delta^{(\ell)}(a^{(\ell-1)})^\top,
\qquad
\frac{\partial\mathcal{L}}{\partial a^{(\ell-1)}}
=(W^{(\ell)})^\top\delta^{(\ell)}.
$$

再把激活函数的导数乘回去，就得到上一层的 $\delta$。实际计算时不必先构造并相乘一串巨大的 Jacobian；从右端开始，把 loss 的梯度压成向量并逐层复用中间结果，计算更直接。矩阵形状和行/列向量约定需要前后一致。

![课件对比直接串接 Jacobian 与从右向左传播梯度的计算方式](/blog/2026/10-21/aims5701-l6-backprop-efficient.png)

*图源：AIMS5701 Lecture 6 课件 PDF 第 77 页。*

因此，Backpropagation 负责高效计算梯度，optimizer 再使用这些梯度更新 $\theta$。两者相关，但不是同一件事：反向传播回答“梯度是多少”，梯度下降、Momentum 或 Adam 回答“根据梯度怎样改参数”。

## 8. AIMS5702 Assignment 3 怎样把这些概念变成代码？

附带的 notebook 标题明确写着 AIMS5702 Assignment 3，截止日期是 **2026 年 10 月 29 日**，因此这是与本讲相关、但课程归属不同的一份作业。它把本讲的链式法则和反向传播要求落到可执行实现上：

- Problem A 要手写 MUL、ReLU(x*y)、Linear + ReLU 和 Conv 的前向/反向计算；不能调用 PyTorch 的 backward 或自动微分库，卷积题还限制使用现成卷积函数。
- Problem B 先加深 CNN，再加入 ResNet skip connections；如果 shortcut 前后通道数不同，B.3 要用 1×1 卷积匹配维度后再相加。

这两部分对应两个层次：Problem A 检查是否真的会沿计算图应用链式法则；Problem B 检查网络结构改变后，梯度路径如何改变。作业文字给出了准确率目标和预期现象，但我没有运行这份 notebook，所以这里不把题目预期写成实验结果。Linear + ReLU 中上游梯度、ReLU 掩码，以及 $dX/dW/db$ 的形状推导，见 [AIMS5702 反向传播与 Transformer 笔记](/blog/2026/2026-10-22-aims5702-transformer/)。CNN 的基础图示可接着看 [AIMS5702 CNN 课程笔记](/blog/2026/2026-10-15-aims5702-cnn/)。

## 本讲的训练链条

把今天的内容连起来，可以写成：

**训练样本与反馈 → 模型类 $f_\theta$ → 概率 $p_\theta(y\mid x)$ → 损失（NLL / cross-entropy）→ 经验风险 → mini-batch 梯度估计 → backprop 计算梯度 → optimizer 更新参数。**

我今天最想保留的是几个边界：loss 定义“什么算错”，optimizer 决定“怎样搜索”，backprop 决定“怎样高效求导”；训练集损失也不等同于对真实分布的风险。这样回看 AIMS5702 作业时，手写反向传播、mini-batch 更新和残差连接就不再是分散的 API 用法，而是同一条训练过程里的不同部分。
