---
schema: bubblevan/v1
id: blog-20261110-aims5710-focal-loss-vae
content_kind: blog
title: "AIMS5710 Lecture 8：Focal Loss、VAE 与 ELBO 的推导"
date: 2026-11-10
updated: 2026-11-10
status: draft
visibility: public
summary: "记录 Quiz 2 的课堂安排，并从目标检测中的类别不平衡进入 VAE：逐步推导 ELBO、对角高斯 KL 闭式解与重参数化技巧。"
topics: [AIMS5710, Object Detection, Focal Loss, Variational Autoencoder, ELBO, KL Divergence, Reparameterization]
projects: []
aliases: []
authors: [bubblevan]
---

11 月 10 日的 AIMS5710 有两条主线。开场先反馈 Quiz 1，并讨论 12 月 1 日 Quiz 2 的题目形式；课程内容从上次的目标检测收尾，随后进入变分自编码器（VAE），老师在白板上从后验分布的 KL 散度推到 ELBO，再把高斯分布之间的 KL 化成可直接写进代码的公式。

这份笔记结合课堂转写、三张板书照片和 26 页 VAE 课件整理。转写里的高斯 KL 推导有不少语音识别错误，因此公式按板书和课件中的概率恒等式重新核对；涉及 Quiz 2 范围和时长时，则只记录本次录音明确说到的内容。关键课件页已放在相应概念旁，避免公式与图示脱节。

## 1. Quiz 1 反馈与 12 月 1 日 Quiz 2 安排

老师说 Quiz 1 平均分为 **85**，标准差为 **10**。他口头鼓励分数接近或高于平均、并保持当前表现的同学，说会给 A；然而我和当初线代期末一样软脚了，没有平均分高。

老师把下一次测验称为 12 月 1 日（Week 11）的 quiz，也称作这门课的 final。形式大致沿用本次考试：老师计划出 **3 道大题，每题再分成若干小问**，例如 2(a)、2(b)、2(c)，让题目从较容易的部分逐步进入较难部分。他还在征求意见后说，可能把原先三小时的时长缩为两小时；录音语气是“我想/大概会”，应视为当时的打算，最终时长仍要等正式通知。

老师还给了几条适用于后续考试的答题建议：文字题用英文作答；需要解释的问题不要只写 Yes/No，要把推理过程写出来，因为即使最后结论不对，清楚的推理仍可能得到部分分。用铅笔进行计算是允许的，老师认为修改方便。若想查看本次试卷，可联系 head TA Zhang Chenhan；录音说试卷不会发还，也不会发布标准答案，邮箱在第一讲课件中。

作业方面，Homework 3 截止日期是 **11 月 17 日**，老师提醒还没开始的同学尽快动手。

## 2. Focal Loss 怎样缓解目标检测中的类别不平衡

目标检测器会在图像的许多位置或候选框上判断“这里有没有对象”。背景位置远多于包含对象的位置。若直接使用二元交叉熵，大量容易分类的背景样本会贡献很多梯度，少量真正困难的对象样本就可能被淹没。

对一个二分类样本，令 $p$ 表示模型预测为正类的概率，$y\in\{0,1\}$ 是标签。真实类别的预测概率可合写为：

$$
p_t = y p + (1-y)(1-p).
$$

于是普通二元交叉熵可写为 $-\log p_t$。Focal Loss 在交叉熵前乘一个随置信度变化的调制因子，并可再乘类别权重：

$$
\operatorname{FL}(p_t)=-\alpha_t(1-p_t)^\gamma\log p_t.
$$

这里 $\alpha_t$ 为正、负类别提供不同权重；常见定义是正类取 $\alpha$、负类取 $1-\alpha$。$\gamma\geq 0$ 控制容易样本被压低的速度。

若样本预测正确且很有把握，$p_t\approx1$，则 $(1-p_t)^\gamma\approx0$，它对总损失的贡献会显著降低。若样本难以判断，$p_t$ 较小，调制因子仍较大，模型就会继续从这类样本得到较强的学习信号。当 $\gamma=0$ 时，调制因子变成 1，损失退化为带类别权重的交叉熵。

这解释了 Focal Loss 为什么适合密集的一阶段检测：成千上万个简单背景位置不会再以原有权重主导训练，优化会更多关注少数难例。它调整的是各样本对分类损失的贡献，并不会自动纠正错误标注，也不保证所有类别不平衡问题都消失。

![Focal Loss 课件图，展示调制因子如何随预测置信度和 gamma 改变](/blog/2026/11-03/aims5710-focal-loss.png)

### FCOS、FPN 与中心度的关系

课堂随后回顾 FCOS 的 anchor-free 表示。对特征图上的一个位置，模型预测该点到目标框左、上、右、下边界的距离 $(l,t,r,b)$。与 anchor-based 方法先放置一批预定义框、再预测修正量不同，FCOS 从位置直接回归框的四边距离。

FPN 为不同尺寸的对象提供不同分辨率的特征层。一个位置预测出的距离范围可用于判断它更适合交给哪一层；小对象需要较高分辨率的特征，大对象可以由较低分辨率的特征处理。这样同一个检测器可以在多种尺度上工作。

FCOS 的 centerness（中心度）根据位置到框四边的相对距离计算。若位置靠近框中心，四边距离较均衡，中心度较高；若位置靠近边界，中心度较低。检测头可用中心度降低偏离中心的位置产生的低质量框。

老师明确把“对象通常位于照片中央”解释成一种数据集和摄影习惯带来的归纳偏置，而非几何定律。边缘处当然也可能出现对象；中心度只是利用常见分布倾向，不能当作所有图像都成立的规则。

### GIoU 为什么补充普通 IoU

普通 IoU 衡量预测框 $B$ 与真实框 $B^*$ 的重叠：

$$
\operatorname{IoU}(B,B^*)=\frac{|B\cap B^*|}{|B\cup B^*|}.
$$

当两个框没有重叠时，IoU 为 0，不能说明哪个框离目标更近。广义 IoU（GIoU）再取能够包住两个框的最小矩形 $C$，扣除 $C$ 中未被两框并集覆盖的比例：

$$
\operatorname{GIoU}(B,B^*)=\operatorname{IoU}(B,B^*)-\frac{|C\setminus(B\cup B^*)|}{|C|}.
$$

因此，即使预测框尚未与真实框相交，包围框里多余区域仍会提供位置改进信号。课堂提到 DETR 会把 GIoU 和坐标距离用于匹配/回归目标；它让损失对空间关系更敏感，不只是逐坐标地比较数字。

## 3. VAE 要学习的是什么分布

普通自编码器把输入 $x$ 编码成潜变量，再解码重建输入。它可以学到压缩表示，但单独的重建目标没有规定潜变量整体应服从什么分布；随意从潜空间取一个点，未必能解码出合理样本。

课件先回顾普通自编码器：确定性编码器 $g_\phi(x)$ 输出一个固定代码，解码器 $f_\theta$ 尝试重建输入，常用 MSE 训练。VAE 改变了编码器的输出含义：它不再只给一个固定 $z$，而是给出近似后验 $q_\phi(z\mid x)$ 的分布参数；从这个分布采样后，再交给概率解码器 $p_\theta(x\mid z)$。因此，VAE 既是重建模型，也是一个明确的概率生成模型。

VAE 把生成过程写成概率模型。先从先验采样潜变量 $z\sim p(z)$，再由解码器采样数据 $x\sim p_\theta(x\mid z)$。联合分布是：

$$
p_\theta(x,z)=p(z)p_\theta(x\mid z),
$$

而观测数据的边缘似然需要对所有潜变量积分：

$$
p_\theta(x)=\int p(z)p_\theta(x\mid z)\,dz.
$$

当 $z$ 维度高、解码器复杂时，这个积分通常难以直接计算。另一个困难是精确后验 $p_\theta(z\mid x)$：要知道给定 $x$ 后哪些潜变量最可能，同样需要处理难算的边缘似然。

VAE 用编码器 $q_\phi(z\mid x)$ 近似这个后验。典型设置令先验为标准正态 $p(z)=\mathcal N(0,I)$，编码器输出每个输入对应的均值和方差：

$$
q_\phi(z\mid x)=\mathcal N\!\left(\mu_\phi(x),\operatorname{diag}(\sigma_\phi^2(x))\right).
$$

这里的高斯假设是对潜变量先验和近似后验的设定，**不是说训练数据本身必须服从高斯分布**。解码器仍可以是强大的神经网络，把结构化的潜变量映射到复杂数据分布。

生成方向和推断方向要分清：生成时先取 $z\sim p(z)$，再由 $p_\theta(x\mid z)$ 生成 $x$；训练时观察到 $x$ 后，编码器 $q_\phi(z\mid x)$ 反向估计哪些潜变量可能产生了它。前者是先验到数据的生成路径，后者是用来近似难算后验的推断路径。

![VAE 的概率图：编码器输出均值和标准差，重参数化采样潜变量，再由概率解码器重建输入](/blog/2026/11-10/aims5710-vae-slide-22.jpg)

*图源：VAE 课件第 22 页。图中 $z=\mu+\sigma\odot\epsilon$，其中 $\epsilon\sim\mathcal N(0,I)$。*

## 4. KL 散度的方向为什么不能交换

对连续分布 $P$ 和 $Q$，KL 散度定义为：

$$
D_{\mathrm{KL}}(P\|Q)
=\int p(z)\log\frac{p(z)}{q(z)}\,dz
=\mathbb E_{z\sim P}\!\left[\log p(z)-\log q(z)\right].
$$

KL 散度非负；当两分布相同（几乎处处）时为 0。它不是距离度量，因为交换顺序通常会得到不同结果：

$$
D_{\mathrm{KL}}(P\|Q)\ne D_{\mathrm{KL}}(Q\|P).
$$

方向还决定了“从哪个分布取样、在哪些区域计算代价”。若 $P$ 在某处有概率质量而 $Q$ 给该处概率为 0，$D_{\mathrm{KL}}(P\|Q)$ 会发散到无穷大；因此有限 KL 至少要求 $P$ 的支持集落在 $Q$ 的支持范围内。

课堂课件把 forward KL 与 reverse KL 的拟合偏好放在一起比较：forward KL 常被描述为更倾向覆盖目标分布的多个高概率区域；reverse KL 常更集中于某个高密度模式，可能忽略其他模式。这是帮助理解方向差异的经验性图像，具体行为仍取决于所选分布族和优化过程。

本课要优化的是 $D_{\mathrm{KL}}(q_\phi(z\mid x)\|p_\theta(z\mid x))$：期望是对近似后验 $q_\phi$ 取的，所以采样落在 $q_\phi$ 的区域内，并惩罚这些区域中真实后验概率很低的部分。课件把它称为 reversed KL，并用图示比较两种方向的拟合倾向；这里的方向由公式中的先后顺序确定，不能只凭“forward/reverse”名称记忆。

![课件比较 forward KL 与 reverse KL 对分布拟合的不同偏好](/blog/2026/11-10/aims5710-vae-slide-07.jpg)

![课件对比 forward KL 与 reverse KL 拟合分布时的不同偏好](/blog/2026/11-10/aims5710-kl-direction-board.jpg)

## 5. 从后验 KL 推出 ELBO

我们希望编码器分布 $q_\phi(z\mid x)$ 接近真实后验 $p_\theta(z\mid x)$。可以先写出这个目标：

$$
D_{\mathrm{KL}}\!\left(q_\phi(z\mid x)\middle\|p_\theta(z\mid x)\right).
$$

把 KL 定义和 Bayes 公式 $p_\theta(z\mid x)=p_\theta(x,z)/p_\theta(x)$ 代进去：

$$
\begin{aligned}
D_{\mathrm{KL}}(q_\phi(z\mid x)\|p_\theta(z\mid x))
&=\mathbb E_{q_\phi(z\mid x)}
  \left[\log q_\phi(z\mid x)-\log p_\theta(z\mid x)\right]\\
&=\mathbb E_q\left[\log q_\phi(z\mid x)-\log p_\theta(x,z)+\log p_\theta(x)\right]\\
&=\log p_\theta(x)
 -\mathbb E_q\left[\log p_\theta(x,z)-\log q_\phi(z\mid x)\right].
\end{aligned}
$$

最后一步把与 $z$ 无关的 $\log p_\theta(x)$ 移出了期望。定义方括号里的期望为证据下界（ELBO）：

$$
\mathcal L_{\mathrm{ELBO}}(x)
=\mathbb E_{q_\phi(z\mid x)}
 \left[\log p_\theta(x,z)-\log q_\phi(z\mid x)\right].
$$

于是得到关键恒等式：

$$
\log p_\theta(x)
=\mathcal L_{\mathrm{ELBO}}(x)
 +D_{\mathrm{KL}}\!\left(q_\phi(z\mid x)\middle\|p_\theta(z\mid x)\right).
$$

KL 项非负，所以 $\mathcal L_{\mathrm{ELBO}}(x)\leq\log p_\theta(x)$；ELBO 因此是对数证据（log evidence）的下界。若 $q_\phi(z\mid x)$ 恰好等于真实后验，KL 为零，下界取到等号。精确后验难算，但 ELBO 的各部分可以从模型中估计和优化，这就把不可直接处理的似然目标换成了可训练目标。

课件还给出另一种证明，可用来检查 ELBO 的定义和符号。因为 $q_\phi(z\mid x)$ 对 $z$ 积分为 1，可以把常数 $\log p_\theta(x)$ 写成关于 $q_\phi$ 的期望；再用 $p_\theta(x,z)=p_\theta(z\mid x)p_\theta(x)$，并在对数中乘除 $q_\phi(z\mid x)$：

$$
\begin{aligned}
\log p_\theta(x)
&=\mathbb E_{q_\phi(z\mid x)}[\log p_\theta(x)]\\
&=\mathbb E_q\left[\log\frac{p_\theta(x,z)}{p_\theta(z\mid x)}\right]\\
&=\mathbb E_q\left[\log\frac{p_\theta(x,z)}{q_\phi(z\mid x)}\right]
 +\mathbb E_q\left[\log\frac{q_\phi(z\mid x)}{p_\theta(z\mid x)}\right]\\
&=\mathcal L_{\mathrm{ELBO}}(x)
 +D_{\mathrm{KL}}\!\left(q_\phi(z\mid x)\middle\|p_\theta(z\mid x)\right).
\end{aligned}
$$

第一项就是 ELBO，第二项是非负的后验 KL。这个推导与前面“从后验 KL 展开”的推导得到同一个恒等式，适合用来核对推导中是否把 KL 的方向或正负号写反。

![课件通过在对数证据中插入近似后验，给出 ELBO 的另一种推导](/blog/2026/11-10/aims5710-vae-slide-10.jpg)

*图源：VAE 课件第 10 页。课件从 $\log p_\theta(x)$ 出发，将它拆成 ELBO 与后验 KL。*

将联合分布拆开：$p_\theta(x,z)=p(z)p_\theta(x\mid z)$，可得：

$$
\begin{aligned}
\mathcal L_{\mathrm{ELBO}}(x)
&=\mathbb E_q[\log p_\theta(x\mid z)]
 +\mathbb E_q[\log p(z)-\log q_\phi(z\mid x)]\\
&=\mathbb E_q[\log p_\theta(x\mid z)]
 -D_{\mathrm{KL}}\!\left(q_\phi(z\mid x)\middle\|p(z)\right).
\end{aligned}
$$

训练时最大化 ELBO，等价于最小化其负值：

$$
\mathcal J_{\mathrm{VAE}}(x)
=-\mathbb E_q[\log p_\theta(x\mid z)]
 +D_{\mathrm{KL}}\!\left(q_\phi(z\mid x)\middle\|p(z)\right).
$$

第一项是重建负对数似然，要求从潜变量解码出的样本符合输入；第二项把每个输入的近似后验约束在先验附近。板书把它称为 bottleneck：如果潜变量可以毫无限制地携带每个输入的细节，编码器就可能只记住输入，而不是学习可从先验采样的潜空间。KL 正则和重建项互相制衡，前者压缩、后者保留有助于重建的信息。

![板书把 VAE 目标拆成重建项与潜变量瓶颈正则项，并写出 ELBO 相关表达](/blog/2026/11-10/aims5710-vae-elbo-board.jpg)

![课件从 ELBO 的定义拆出重建项和先验匹配项，并解释两者的作用](/blog/2026/11-10/aims5710-vae-slide-11.jpg)

## 6. 对角高斯后验与标准正态先验的 KL 闭式解

VAE 使用对角高斯后验时，编码器给出每一维的 $\mu_j(x)$ 和 $\sigma_j^2(x)$。先从一般的一维高斯分布推导，再代入课件采用的标准正态先验。设

$$
q(z)=\mathcal N(\mu_q,\sigma_q^2),\qquad p(z)=\mathcal N(\mu_p,\sigma_p^2).
$$

对数密度相减后，在 $z\sim q$ 下取期望。利用
$\mathbb E_q[(z-\mu_q)^2]=\sigma_q^2$，以及
$\mathbb E_q[(z-\mu_p)^2]=\sigma_q^2+(\mu_q-\mu_p)^2$，可得一般的一维高斯 KL：

$$
\begin{aligned}
D_{\mathrm{KL}}(q\|p)
&=\log\frac{\sigma_p}{\sigma_q}
 +\frac{\sigma_q^2+(\mu_q-\mu_p)^2}{2\sigma_p^2}-\frac12\\
&=\frac12\left[\log\frac{\sigma_p^2}{\sigma_q^2}
 +\frac{\sigma_q^2+(\mu_q-\mu_p)^2}{\sigma_p^2}-1\right].
\end{aligned}
$$

![课件从一般高斯分布的 KL 期望出发，用方差与二阶矩化简，再代入标准正态先验](/blog/2026/11-10/aims5710-vae-slide-18.jpg)

*注意课件该页先写的是 $-D_{\mathrm{KL}}$（ELBO 中的先验匹配项）；上方公式改写为最小化目标使用的正 KL。*

标准正态先验令 $\mu_p=0,\sigma_p^2=1$，一般式因此化为课上使用的特例：

$$
q(z)=\mathcal N(\mu,\sigma^2),\qquad p(z)=\mathcal N(0,1).
$$

两边的密度为：

$$
q(z)=\frac{1}{\sqrt{2\pi\sigma^2}}
\exp\!\left(-\frac{(z-\mu)^2}{2\sigma^2}\right),
\qquad
p(z)=\frac{1}{\sqrt{2\pi}}
\exp\!\left(-\frac{z^2}{2}\right).
$$

从 KL 的定义开始：

$$
D_{\mathrm{KL}}(q\|p)
=\mathbb E_{z\sim q}[\log q(z)-\log p(z)].
$$

分别取对数，再相减：

$$
\begin{aligned}
\log q(z)-\log p(z)
&=-\frac12\log(2\pi\sigma^2)-\frac{(z-\mu)^2}{2\sigma^2}
  +\frac12\log(2\pi)+\frac{z^2}{2}\\
&=-\frac12\log\sigma^2
  -\frac{(z-\mu)^2}{2\sigma^2}+\frac{z^2}{2}.
\end{aligned}
$$

现在对 $z\sim\mathcal N(\mu,\sigma^2)$ 取期望。由均值和方差的定义：

$$
\mathbb E_q[(z-\mu)^2]=\sigma^2,
\qquad
\mathbb E_q[z^2]=\operatorname{Var}_q(z)+(\mathbb E_q[z])^2=\sigma^2+\mu^2.
$$

代入上一行：

$$
\begin{aligned}
D_{\mathrm{KL}}(q\|p)
&=-\frac12\log\sigma^2
  -\frac{1}{2\sigma^2}\mathbb E_q[(z-\mu)^2]
  +\frac12\mathbb E_q[z^2]\\
&=-\frac12\log\sigma^2-\frac12+\frac12(\sigma^2+\mu^2)\\
&=\frac12\left(\mu^2+\sigma^2-1-\log\sigma^2\right).
\end{aligned}
$$

对 $d$ 个相互独立的潜变量维度逐维相加，就得到课堂实现所用的公式：

$$
D_{\mathrm{KL}}\!\left(q_\phi(z\mid x)\middle\|\mathcal N(0,I)\right)
=\frac12\sum_{j=1}^{d}
\left(\mu_j(x)^2+\sigma_j(x)^2-1-\log\sigma_j(x)^2\right).
$$

实现通常让编码器输出 $\ell_j=\log\sigma_j^2$，而不是直接预测方差。这样方差可由 $\sigma_j^2=\exp(\ell_j)$ 得到，天然为正，代码中的 KL 项写成：

$$
\frac12\sum_j\left(\mu_j^2+\exp(\ell_j)-1-\ell_j\right).
$$

这几项也说明正则项怎样约束后验：$\mu_j^2$ 惩罚均值偏离 0，$\sigma_j^2-1-\log\sigma_j^2$ 惩罚方差偏离 1。二者同时为零的条件是 $\mu_j=0$ 且 $\sigma_j^2=1$，也就是该维后验等于标准正态先验。

### 从单个潜变量到 mini-batch：注意 KL 项的符号与 reduction

课件先对一个样本、一个潜变量维度推导，再把样本数 $m$ 和潜维数 $d$ 都加进求和。以最小化目标中的正 KL 惩罚为准：

$$
\mathcal L_{\mathrm{KL}}
=\frac12\sum_{i=1}^{m}\sum_{j=1}^{d}
\left[(\mu_j^{(i)})^2+(\sigma_j^{(i)})^2-1-\log (\sigma_j^{(i)})^2\right].
$$

有些课件页把同一项写成 ELBO 中的 $-D_{\mathrm{KL}}$，此时符号相反：

$$
-\mathcal L_{\mathrm{KL}}
=\frac12\sum_{i=1}^{m}\sum_{j=1}^{d}
\left[1+\log (\sigma_j^{(i)})^2-(\sigma_j^{(i)})^2-(\mu_j^{(i)})^2\right].
$$

代码里若使用 `reduction="sum"`，就像课件示例一样把 batch 与潜变量维度的项全部相加；若改成均值，必须确认重建项也使用一致的尺度。否则 batch 大小、输入维度或 latent dimension 的变化会改变 KL 与重建项之间的相对权重。

![课件把标准正态先验下的 KL 公式扩展到 mini-batch 与多维潜变量](/blog/2026/11-10/aims5710-vae-slide-19.jpg)

![白板逐项展开一维高斯与标准正态之间的 KL，并用高斯的二阶矩化简](/blog/2026/11-10/aims5710-vae-gaussian-kl-board.jpg)

## 7. 重参数化技巧怎样让采样参与反向传播

编码器输出的是分布参数，但训练重建项时需要从 $q_\phi(z\mid x)$ 采一个 $z$。直接把“随机采样”当作计算图中的普通运算，梯度就难以穿过采样操作回到 $\mu_\phi$ 和 $\sigma_\phi$。

若 $z\sim\mathcal N(\mu,\sigma^2)$，可以先采一个与模型参数无关的噪声 $\epsilon\sim\mathcal N(0,1)$，再构造：

$$
z=\mu+\sigma\epsilon.
$$

多维时为 $z=\mu+\sigma\odot\epsilon$。代码可对 $\mu$ 和 $\sigma$ 求导，因为给定 $\epsilon$ 后，这个变换对两者可微；随机性集中在独立采样的 $\epsilon$ 中。这就是重参数化技巧：保留从近似后验采样的随机性，同时让路径梯度能回到编码器参数。

若编码器输出的是 $\ell=\log\sigma^2$，则 $\sigma=\exp(\ell/2)$，因此：

$$
z=\mu+\exp(\tfrac12\ell)\odot\epsilon,
\qquad \epsilon\sim\mathcal N(0,I).
$$

这条采样路径和 KL 闭式项共同构成常见的 Gaussian VAE 实现：编码器预测均值与 log-variance，重参数化采样 $z$，解码器给出 $p_\theta(x\mid z)$，优化重建负对数似然加 KL 正则。

![课件对比直接采样与重参数化采样，并标出梯度如何经过确定性变换传回编码器](/blog/2026/11-10/aims5710-vae-slide-13.jpg)

*图源：VAE 课件第 13 页。随机节点被移到独立噪声 $\epsilon$ 上，$z$ 成为由 $x,\epsilon,\phi$ 决定的可微变换。*

## 8. 重建误差取决于解码器的似然假设

“重建损失”来自对 $p_\theta(x\mid z)$ 的选择。若连续值输入使用固定方差的高斯似然：

$$
p_\theta(x\mid z)=\mathcal N(f_\theta(z),\sigma_x^2 I),
$$

那么其负对数似然是：

$$
-\log p_\theta(x\mid z)
=\text{常数}+\frac{1}{2\sigma_x^2}\|x-f_\theta(z)\|_2^2.
$$

忽略常数并固定方差后，这就是按比例缩放的平方误差；若再对维度取平均，常见实现会写成 MSE。课堂也讨论了离散像素的建模：可以用 Bernoulli 或分类分布作为输出似然，此时负对数似然对应交叉熵。转写中老师说实现采用 cross entropy 与 KL 项；因此不能把所有 VAE 的 reconstruction loss 都一概写成 MSE。

这也解释了为什么 VAE 目标里写的是 $-\mathbb E_q[\log p_\theta(x\mid z)]$，而不是固定一种误差公式。选用何种损失，其实是在声明解码器怎样描述观测数据。

![课件从高斯解码似然推导平方误差重建项，并展示对近似后验的期望](/blog/2026/11-10/aims5710-vae-slide-14.jpg)

课件随后把难以解析计算的 $\mathbb E_{q_\phi(z\mid x)}[\log p_\theta(x\mid z)]$ 用重参数化后的采样作 Monte Carlo 估计。实际训练时通常每个输入抽取一个或少量 $z$ 样本，计算解码结果的误差，再在 mini-batch 上汇总。课件列出的两种实现是 L2 与二元交叉熵（BCE）：前者适合连续值、高斯似然的设定；后者对应 Bernoulli 像素似然，要求输出可解释为像素为 1 的概率。

![课件列出使用重参数化采样估计重建项，以及 L2 和 BCE 两种常见实现](/blog/2026/11-10/aims5710-vae-slide-15.jpg)

课件的代码页也把公式落到了实现：模型先由 encoder 得到 `mean` 与 `log_var`，再令 `std = exp(0.5 * log_var)`，采样 `epsilon` 并构造 `z = mean + std * epsilon`，最后把 `z` 交给 decoder。损失页使用 `binary_cross_entropy(..., reduction="sum")` 与正 KL 的闭式实现相加；这正对应上面关于 reduction 尺度的提醒。

![VAE 课件中的模型代码：encoder、重参数化函数与 decoder 的前向连接](/blog/2026/11-10/aims5710-vae-slide-20.jpg)

![VAE 课件中的 BCE 重建项、正 KL 项和 Adam 更新代码](/blog/2026/11-10/aims5710-vae-slide-21.jpg)

## 9. 连续潜变量的能力边界与离散潜变量预告

VAE 的连续高斯潜变量适合学习可采样的压缩表示，但不保证坐标轴具有容易解释的语义。课堂讨论了文本等离散结构：若想让潜变量直接表达词元或离散代码，普通连续高斯的设定并不合适；一种做法是把条件（例如文本）作为额外输入，构成 conditional VAE，而不是假装文本本身服从高斯分布。

另一条路线是直接学习离散表示。Gumbel-Softmax 用连续的 soft 分布近似离散采样，便于训练，但松弛后的样本不是严格的 one-hot 离散变量。VQ-VAE 则把编码器向量映射到 codebook 中最近的代码向量；commitment loss 鼓励编码器表示靠近所分配的代码。老师提醒，codebook 可能训练不稳定或只使用少数代码，指数移动平均（EMA）更新可用类似在线聚类中心更新的方式维护代码向量。

课件把 VQ-VAE 的量化步骤写为：对 encoder 输出 $E(x)$，在 $K$ 个 codebook 向量 $e_i$ 中寻找最近者，令 $k=\arg\min_i\|E(x)-e_i\|_2$，并将 $e_k$ 送入 decoder。由于 `argmin` 不可微，反向传播时用 straight-through 方式把 decoder 输入端的梯度复制给 encoder 输出。总目标分成三部分：

$$
\mathcal L_{\mathrm{VQ}}
=\underbrace{\|x-D(e_k)\|_2^2}_{\text{重建项}}
+\underbrace{\|\operatorname{sg}[E(x)]-e_k\|_2^2}_{\text{codebook 项}}
+\beta\underbrace{\|E(x)-\operatorname{sg}[e_k]\|_2^2}_{\text{commitment 项}}.
$$

`sg` 是 stop-gradient：codebook 项更新代码向量而不推动 encoder；commitment 项更新 encoder、鼓励其输出稳定地靠近所分配的代码，避免在 codebook 向量之间频繁跳动。课件给出 EMA 更新：

$$
N_i^{(t)}=\gamma N_i^{(t-1)}+(1-\gamma)n_i^{(t)},\qquad
m_i^{(t)}=\gamma m_i^{(t-1)}+(1-\gamma)\sum_{j=1}^{n_i^{(t)}}z_{i,j}^{(t)},\qquad
e_i^{(t)}=\frac{m_i^{(t)}}{N_i^{(t)}}.
$$

这里 $n_i^{(t)}$ 是本轮被分配到第 $i$ 个 code 的 encoder 向量数，$m_i^{(t)}$ 是这些向量的指数移动平均和，$N_i^{(t)}$ 是其指数移动平均计数。因此，EMA codebook 更新可以看成按分配结果在线更新聚类中心。

![课件展示 VQ-VAE 的 straight-through 梯度、重建项、codebook 项、commitment 项和 EMA 更新](/blog/2026/11-10/aims5710-vae-slide-25.jpg)

这些离散潜变量内容在本节是预告，老师明确说不准备深入展开。课件用 CelebA 样本展示 vanilla VAE 的生成结果有限，随后用 VQ-VAE 的重建与 PixelCNN 先验样本作对照；这说明离散代码空间能改善该课件示例中的视觉质量，但不能据此推断所有任务上 VQ-VAE 都优于连续 VAE。下一讲转向扩散模型的预告，正好接在本讲的潜变量生成和概率建模之后。

![课件展示 vanilla VAE 在 CelebA 上生成的样本，作为其生成质量局限的例子](/blog/2026/11-10/aims5710-vae-slide-23.jpg)

![课件比较 VQ-VAE 重建与其 PixelCNN 先验生成的 ImageNet 样本](/blog/2026/11-10/aims5710-vae-slide-26.jpg)

*图源：VAE 课件第 26 页。课件示例使用 $32\times32\times1$ latent space、$K=512$ 的 VQ-VAE，并展示 PixelCNN prior 生成的 $128\times128$ 图像。*
