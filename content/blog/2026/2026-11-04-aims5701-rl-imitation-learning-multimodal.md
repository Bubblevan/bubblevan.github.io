---
schema: bubblevan/v1
id: blog-20261104-aims5701-rl-imitation-learning-multimodal
content_kind: blog
title: "AIMS5701 Lecture 8：从行为克隆到强化学习，再认识多模态"
date: 2026-11-04
updated: 2026-11-04
status: draft
visibility: public
summary: "整理行为克隆的分布偏移、RNN 与 DAgger，接着推导 MDP、REINFORCE、reward-to-go、advantage 和 actor-critic；多模态部分记到课堂实际讲到的模态定义。"
topics: [AIMS5701, Reinforcement Learning, Imitation Learning, DAgger, Policy Gradient, Multimodal Learning]
projects: []
aliases: []
authors: [bubblevan]
---

今天这讲从一个实际问题开始：监督学习模型在测试集上预测得准，能不能直接让它开车、控制机器人？课堂用驾驶说明，模型的动作会改变下一时刻看到的画面；一个小错误可能让系统进入训练数据里没有出现过的状态。行为克隆会遇到这个分布偏移，DAgger 试着补采模型自己走到的状态；强化学习则直接用长期奖励来评价一串动作。

后半段转向多模态学习。课堂时间只够介绍 modality 的含义和从传感器信号到抽象语义的层次，老师说下周继续。

## 期中考试：11 月 18 日，安排与上周相同

Lecture 8 课件第 3 页写着 **“Mid-term Exam (Same info as Last week)”**。考试仍安排在 **11 月 18 日（周三）18:30–20:30**，地点待定；内容与四份作业相近，范围为 **Lecture 2–5**，也就是 “Contents before Intro to ML and DL”。考试手写作答，不可带书或笔记，允许使用计算器。这次课没有宣布范围或规则变更。

![AIMS5701 期中考试安排：11 月 18 日、Lecture 2–5、允许计算器](/blog/2026/11-04/aims5701-l8-slide-p3.png)

*图源：AIMS5701 Lecture 8 课件，第 3 页。具体讲次对照见 [10 月 28 日的考试核对记录](/blog/2026/2026-10-28-aims5701-computer-vision/)。*

因此，今天的 Lecture 8 强化学习与多模态内容不在课件列出的本次期中范围内。

## 为什么控制任务不能只看平均预测准确率？

在普通监督学习里，训练集通常被看作从同一分布独立抽出的样本。模型给每张图预测一个标签，错误一般只影响这一条预测。驾驶则不同：方向盘动作改变车辆位置，位置再改变摄像头下一帧输入。模型在某个弯道上稍微偏离，之后就可能连续看到训练集没有覆盖的视角；平均准确率高，也不能保证它能完成整段路线。

监督学习通常给出每个例子的目标标签，例如“这张图里是 puppy”。控制任务给的可能只是高层目标，例如“开车去杂货店”，却没有给出沿途每一秒应该打多少方向。系统必须把目标转成随时间展开的一系列动作，并考虑动作会怎样改变后续状态。

课堂还用交通预测举了反馈例子：导航系统预测哪条路拥堵后，用户会据此改路线；用户行为又改变之后的交通分布。部署后的模型会影响它接下来接收的数据，这类反馈并不只发生在机器人和自动驾驶里。

## 行为克隆为何会遇到分布偏移？

行为克隆（behavioral cloning）把专家演示转成监督数据。每个时刻记录观察 $o_t$ 和专家动作 $a_t$，再训练策略 $\pi_\theta(a_t\mid o_t)$ 去预测专家动作。实现简单，有演示数据时通常值得先试。

困难出现在部署阶段。训练时的观察来自专家驾驶的分布 $p_{\mathrm{data}}(o_t)$；部署时观察来自学习策略自身的轨迹分布 $p_{\pi_\theta}(o_t)$。两者一般不相等：

$$
p_{\mathrm{data}}(o_t) \ne p_{\pi_\theta}(o_t).
$$

训练时模型总能看到真实序列。生成时却要把自己的预测接回下一步输入。课堂用语言生成作类比：模型可能抽到一个低概率但合法的词，接下来形成训练语料里少见的上下文，模型便更容易继续出错。驾驶里一次轻微偏航也会改变后续画面；偏差累积后，策略面对的是它没学会处理的观察。

![行为克隆的训练观察与策略运行时观察分布不同，错误预测会把后续输入带离训练分布](/blog/2026/11-04/aims5701-l8-slide-p16.png)

*图源：AIMS5701 Lecture 8 课件，第 16 页。*

所以，专家数据上的低分类误差只是策略质量的一部分证据。要知道它是否会恢复，还要看它进入偏离状态后会收到什么输入、是否见过相应恢复动作。

## 专家行为有记忆，策略需要怎样表示？

仅用当前观察有时不足以判断专家动作。同一段道路画面，专家可能因为此前从左侧绕行或从右侧绕行而采取不同动作；如果模型每次只拿当前帧作输入，它无法区分这些历史。课件把这种情况称为 non-Markovian behavior：动作依赖一段历史，而不只依赖当前观察。

一种办法是让策略读取一串帧，并用 RNN 的隐状态保存此前信息。每一步用共享参数处理新的观察、更新隐状态，再输出动作。这样模型无需为不同长度的历史建立一套越来越大的独立参数；课件指出，在这个例子里 LSTM 单元通常更合适。

![将连续驾驶观察输入共享权重的视觉网络，再通过 RNN state 传递历史信息](/blog/2026/11-04/aims5701-l8-slide-p20.png)

*图源：AIMS5701 Lecture 8 课件，第 20 页。*

## 为什么动作平均值可能是个坏动作？

给定同一观察，专家有时存在多个都合理的动作。例如障碍物在路中央，左转和右转都能避开。若训练目标是连续转角，并用平方误差拟合单个平均值，左转 $-30^\circ$ 与右转 $+30^\circ$ 的均值是 $0^\circ$；车可能因此直行撞上障碍。这是多峰（multimodal）行为被单一均值表示抹平的问题。

课件列出三类分布表达办法：混合高斯输出、潜变量模型，以及自回归离散化。最后一种把连续动作维度离散成若干档，模型先采样第一维，再结合观察与已采样维度预测下一维，因而能表达不同的联合动作组合。课堂点到这些方法的用途，没有逐一推导训练细节。

![同一观察下可能有多个有效动作；课件列出混合高斯、潜变量模型和自回归离散化](/blog/2026/11-04/aims5701-l8-slide-p24.png)

*图源：AIMS5701 Lecture 8 课件，第 24 页。*

## 扩充数据和 DAgger 分别在修补什么？

课上展示了驾驶数据增强：除了前方摄像头，还采集左右摄像头画面，并对图像做轻微旋转、颜色或纹理变化。老师用方向范围举例：中心摄像头数据大约覆盖 $-10^\circ$ 到 $+10^\circ$；加上左右摄像头后，训练样本可扩展到约 $-20^\circ$ 到 $+20^\circ$。这些变化让训练数据覆盖更宽，但不能保证覆盖策略运行中遇到的所有新状态。

DAgger（Dataset Aggregation）直接针对后一个缺口。它先用专家演示数据训练策略，再运行学习策略，收集策略自己会遇到的观察；请专家为这些观察标注动作，把新样本加入原数据集后重新训练。反复几轮，训练分布会逐步包含模型实际访问的状态。

![DAgger：训练策略、采集策略自身访问的观察、请专家标注，再把样本合并回训练集](/blog/2026/11-04/aims5701-l8-slide-p29.png)

*图源：AIMS5701 Lecture 8 课件，第 29 页；方法引用 Ross 等人 2011 年的工作。*

代价是要让专家标注模型运行时产生的新状态，采集和标注都可能昂贵。老师建议先试行为克隆；如果表现不理想，再考虑 DAgger 或强化学习等更复杂方法。这个建议不是说行为克隆总能成功，而是把它作为低成本的起点，并在解释结果时记住分布偏移。

## MDP 怎样把“动作会改变未来”写成模型？

强化学习用奖励函数表达哪些状态和动作更好。即时奖励 $r(s_t,a_t)$ 只评价当前一步，但当前动作还会改变后续状态，所以目标应是整段交互的累计奖励，而不是每一步只贪心地拿眼前最高奖励。

课件用 Markov decision process（MDP）表示环境：

$$
\mathcal{M}=(\mathcal{S},\mathcal{A},T,r),\qquad
T(s_{t+1}\mid s_t,a_t).
$$

$\mathcal{S}$ 是状态空间，$\mathcal{A}$ 是动作空间，$T$ 是转移分布（也叫 transition operator、transition probability 或 dynamics），$r$ 是奖励函数。状态和动作既可以是离散的，也可以是连续的。Markov 假设表示给定当前状态与动作后，更早的历史不再额外决定下一状态：

$$
p(s_{t+1}\mid s_t,a_t,s_{t-1},a_{t-1},\ldots)
=p(s_{t+1}\mid s_t,a_t).
$$

这里要分清 state 和 observation。State 描述任务关心的环境真实情况，例如车辆位置、速度和其他物体的位置；observation 是智能体当前传感器能看到的内容，例如一张摄像头图像。遮挡物可能存在于 state 中，却没有出现在当前 observation 里。课件的主要推导先采用 fully observed MDP，同时提醒还存在 partially observed 的设置；老师指出策略梯度推导本身并不依赖 Markov 假设，因此也能用于部分可观测问题。

![MDP 由状态、动作、转移分布和奖励函数组成；动作影响下一状态](/blog/2026/11-04/aims5701-l8-slide-p34.png)

*图源：AIMS5701 Lecture 8 课件，第 34 页。*

## REINFORCE 怎样用试错来更新策略？

策略 $\pi_\theta(a_t\mid s_t)$ 根据状态给动作分布。运行策略会得到轨迹 $\tau=(s_1,a_1,\ldots,s_T,a_T)$。强化学习的目标函数是轨迹总奖励的期望：

$$
J(\theta)=\mathbb{E}_{\tau\sim p_\theta(\tau)}
\left[\sum_{t=1}^{T}r(s_t,a_t)\right].
$$

轨迹分布依赖策略参数 $\theta$，所以对 $J$ 求导时要考虑策略改变后，哪些轨迹更可能出现。课件使用 likelihood-ratio identity：

$$
\nabla_\theta p_\theta(\tau)
=p_\theta(\tau)\nabla_\theta\log p_\theta(\tau).
$$

在轨迹概率的对数里，策略各步的对数概率相加；环境转移项不直接由 $\theta$ 参数化，于是得到策略梯度估计：

$$
\nabla_\theta J(\theta)
=\mathbb{E}_{\tau\sim p_\theta}
\left[
\left(\sum_{t=1}^{T}\nabla_\theta\log\pi_\theta(a_t\mid s_t)\right)
\left(\sum_{t=1}^{T}r(s_t,a_t)\right)
\right].
$$

由轨迹概率分解可见，只有策略项依赖 $\theta$：

$$
\log p_\theta(\tau)=\log p(s_1)+\sum_{t=1}^{T}\log\pi_\theta(a_t\mid s_t)
+\sum_{t=1}^{T-1}\log T(s_{t+1}\mid s_t,a_t),\qquad
\nabla_\theta\log p_\theta(\tau)=\sum_{t=1}^{T}\nabla_\theta\log\pi_\theta(a_t\mid s_t).
$$

实际做法是采样 $N$ 条轨迹、用样本估计期望，再沿梯度上升方向更新 $\theta$。REINFORCE 因而把“做得好的轨迹更常出现，做得差的轨迹少出现”写成可计算的参数更新。它和最大似然模仿学习的区别在于：示范数据里的专家动作通常都被当作好动作；策略梯度则按动作带来的奖励给整段采样加权。

![REINFORCE 的目标、策略梯度估计和“运行策略—估计回报—改进策略”循环](/blog/2026/11-04/aims5701-l8-slide-p42.png)

*图源：AIMS5701 Lecture 8 课件，第 42 页。*

## 为什么用 reward-to-go、baseline 和 advantage？

整条轨迹的总奖励会把未来结果也分配给较早的动作，但时刻 $t$ 的动作不可能改变已经发生的过去奖励。REINFORCE 因此可以只使用从 $t$ 开始的 reward-to-go：

$$
\hat Q_{i,t}=\sum_{t'=t}^{T}r(s_{i,t'},a_{i,t'}),\qquad
\nabla_\theta J(\theta)\approx
\frac{1}{N}\sum_{i=1}^{N}\sum_{t=1}^{T}
\nabla_\theta\log\pi_\theta(a_{i,t}\mid s_{i,t})\hat Q_{i,t}.
$$

这样每个动作只根据它之后的奖励更新。课件第 47–48 页把这个量解释为：在当前状态采取当前动作后，后续能拿到多少回报的样本估计。

![Reward-to-go 从当前时刻开始累加未来奖励；当前动作不会影响过去奖励](/blog/2026/11-04/aims5701-l8-slide-p48.png)

*图源：AIMS5701 Lecture 8 课件，第 48 页。*

单条轨迹的回报波动很大，策略梯度估计方差也会较高。可以减去 baseline $b$：

$$
\nabla_\theta J(\theta)\approx
\frac{1}{N}\sum_{i,t}
\nabla_\theta\log\pi_\theta(a_{i,t}\mid s_{i,t})
\bigl(\hat Q_{i,t}-b\bigr).
$$

若 baseline 只依赖状态、不依赖当前动作，它不会改变期望梯度，因为

$$
\mathbb{E}_{a\sim\pi_\theta(\cdot\mid s)}
\left[\nabla_\theta\log\pi_\theta(a\mid s)b(s)\right]
=b(s)\nabla_\theta\sum_a\pi_\theta(a\mid s)=0.
$$

因此可以用 baseline 降低估计方差。若 baseline 由状态价值 $V^\pi(s_t)$ 给出，就得到 advantage：

$$
Q^\pi(s_t,a_t)=\mathbb{E}[\text{从 }(s_t,a_t)\text{ 开始的未来回报}],\qquad
V^\pi(s_t)=\mathbb{E}_{a_t\sim\pi}[Q^\pi(s_t,a_t)],
$$

$$
A^\pi(s_t,a_t)=Q^\pi(s_t,a_t)-V^\pi(s_t).
$$

正的 advantage 表示这个动作比当前状态下策略的平均水平好，更新会提高它的概率；负值则降低其概率。$Q$ 评价具体状态—动作对，$V$ 评价状态本身，二者相减就把“好不好”变成相对于状态基准的比较。

![Q、V 与 Advantage 的关系，以及以 advantage 加权的策略梯度](/blog/2026/11-04/aims5701-l8-slide-p50.png)

*图源：AIMS5701 Lecture 8 课件，第 50 页。*

Actor-critic 把这两种角色放在同一算法里：actor 是策略 $\pi_\theta$，根据 advantage 更新动作分布；critic 拟合价值函数 $V_\phi(s)$ 来估计回报。课件给出的一个一步估计是

$$
\hat A(s_t,a_t)=r(s_t,a_t)+\hat V_\phi(s_{t+1})-\hat V_\phi(s_t).
$$

critic 用采样回报或一步 target 训练，actor 再用估计出的 advantage 更新。critic 估得越准，策略梯度通常越稳定；但它是估计器，也会带来自己的误差。

## 无限时域任务为什么要折扣未来奖励？

有些任务以一个 episode 结束，例如机器人完成一次抓取；也有循环或持续运行的任务。如果 $T$ 可以无限大，不折扣地累加正奖励可能得到无界回报。折扣因子 $\gamma\in[0,1]$ 让越远的奖励权重越低：

$$
G_t=\sum_{k=0}^{\infty}\gamma^k r_{t+k},\qquad
y_t\approx r(s_t,a_t)+\gamma\hat V_\phi(s_{t+1}).
$$

课件将其解释为更早拿到的奖励更有价值，并举例说 $\gamma=0.99$ 在实验中常常表现不错。这是经验提示，不是对所有任务都适用的固定最佳值。折扣也会改变优化目标；用一个等价视角看，它可以理解为每一步以一定概率结束并进入终止状态。

![折扣因子让延迟奖励逐步减小，并区分 episodic 与 continuous/cyclical 任务](/blog/2026/11-04/aims5701-l8-slide-p53.png)

*图源：AIMS5701 Lecture 8 课件，第 53 页。*

## 今天的多模态部分讲到了哪里？

Modality 指信息被表达或被感知的方式。课件把它放在从传感器到抽象概念的一条线上：语音信号和图像更接近原始传感器输入；语言、检测到的对象、对象类别和情绪强度经过了更多处理，离传感器更远。

![模态从接近传感器的原始信号延伸到较抽象的语言、对象类别与情绪强度](/blog/2026/11-04/aims5701-l8-slide-p58.png)

*图源：AIMS5701 Lecture 8 课件，第 58 页。*

转写到这里才开始讨论 modality 的边界和 raw / abstract 区分，随后老师说下周继续。因此，这篇只记录定义和课堂提到的例子；多模态表示、交互建模、融合架构和具体任务留给后续课程内容，不据课件后面的备份页写成今天已经讲过。

## 这讲留下的复习主线

行为克隆用专家标签训练策略，但学习策略会改变它遇到的观察分布；RNN 补充历史信息，混合分布等方法表达同一观察下的多种动作，数据增强和 DAgger 扩展训练覆盖。强化学习把目标改写为轨迹累计奖励，再用策略梯度、reward-to-go 和 advantage 更新动作概率。多模态部分今天只建立“模态是什么”的术语基础。

