---
schema: bubblevan/v1
id: blog-20261007-aims5701-bayes-nets-ii
content_kind: blog
title: "AIMS5701 Lecture 4：Bayes Nets II 的精确推断与采样"
date: 2026-10-07
updated: 2026-11-17
status: draft
visibility: public
summary: "按课堂顺序整理 Bayes net 的精确推断、因子、Variable Elimination 与采样，并用作业例题补充隐藏变量枚举、VE 中间因子的归一化、拒绝采样和多变量后验计算。"
topics: [AIMS5701, Bayesian Networks, Probabilistic Inference, Variable Elimination, Sampling, Effective Sample Size, Markov Chains]
projects: []
aliases: []
authors: [bubblevan]
---

这节课接着上次的 Bayes net 表示和条件独立，转向概率推断。前半段老师从 Alarm Network 的完整赋值概率开始，说明如何在 evidence 下查询 posterior；随后用 Traffic Network 引出因子、join 和 marginalization，逐步把一次性展开整个联合分布改成 Variable Elimination。后半段转到近似推断，依次讲 Prior Sampling、Rejection Sampling、Likelihood Weighting 和 Gibbs Sampling。

我按录音里的讲解顺序整理。转写在一些变量名和术语上有明显误识别；涉及公式、网络结构和数值时，我用 Lecture 4 课件校正了拼写与计算。

## 1. 开场：作业与课程项目安排

老师先提醒 Assignment 1 目前写的是下周三截止，即 10 月 14 日，负责 TA 是 Hao Du。有人提到作业与其他截止时间挤在一起，希望延期；老师表示会考虑并在公告里说明。因此目前我先按课件上的 10 月 14 日记，是否延期等 Blackboard 的后续通知。

Final Project 需要尽快组队并确定方向，但选题之后仍可以调整。TA 提供的方向只是参考，我可以自行提出主题；需要讨论时可以找任一位 TA。老师强调，项目评价关注我如何提出研究问题、解释决策并系统地完成研究过程，不要求做出 state-of-the-art 结果。

项目第一个里程碑是一页 mini-proposal，包含标题、背景、相关工作和问题定义等，课堂上说目标是下周日（10 月 11 日），具体公告稍后发布。第二个里程碑是一页阶段进度报告，约在第一个里程碑一个月后；最后提交 final report 并做 poster presentation。

## 2. 从 Bayes net 的局部 CPT 回到联合分布

Bayes net 用有向无环图表示随机变量之间的结构，每个节点配一张条件概率表（CPT）。CPT 为节点在不同父节点取值下分别指定条件分布；每组父节点条件下，子节点所有可能取值的概率和为 1。

一组完整赋值的联合概率，是每个节点相应局部条件概率的乘积。以 Alarm Network 为例，Burglary $B$ 与 Earthquake $E$ 是 Alarm $A$ 的父节点，$A$ 又影响 John calls $J$ 和 Mary calls $M$：

$$
P(B,E,A,J,M)=P(B)P(E)P(A\mid B,E)P(J\mid A)P(M\mid A).
$$

比如要计算 $P(+b,-e,+a,-j,+m)$，就从每张 CPT 中取与这组赋值对应的条目相乘：

$$
P(+b)P(-e)P(+a\mid +b,-e)P(-j\mid +a)P(+m\mid +a).
$$

Bayes net 的紧凑性来自每个节点通常只依赖少量父节点。若直接储存所有变量的联合表，变量增加时表格会迅速变大；网络则用局部 CPT 的乘积隐式表示联合分布。

## 3. 推断要区分 query、evidence 和 hidden variables

这里的 inference 是从联合概率分布求出关心的量；它和神经网络里把输入送进模型得到输出时所说的 inference 不是同一个语境。今天主要查询后验分布 $P(Q\mid e)$：$Q$ 是 query variable，$e$ 是已经观察到的 evidence。其余既不是 query、也不是 evidence 的变量是 hidden variables。

即使问题没有直接问 hidden variable，它们仍然会影响 query 和 evidence 的联合概率，所以一般需要对它们求和消去。另一个可能的问题是找给定 evidence 下最可能的赋值（MAP / most likely explanation）；如果仍有其他变量未观测，通常要先对这些 hidden variables 求和，不能把所有求和操作不加区分地换成 max。

## 4. 精确推断的直接做法：Enumeration

Inference by enumeration 可以分成三步：

1. 只保留与 evidence 取值一致的联合赋值。
2. 对所有 hidden variables 求和，得到 query 与 evidence 的联合量 $P(Q,e)$。
3. 对所有 query 取值归一化，得到 $P(Q\mid e)$。

一般写成：

$$
P(Q\mid e)=\frac{P(Q,e)}{\sum_q P(q,e)},\qquad
P(Q,e)=\sum_h P(Q,h,e).
$$

以 Alarm Network 的 $P(B\mid +j,+m)$ 为例，evidence 是两人都打电话，$A$ 和 $E$ 是 hidden variables：

$$
P(B\mid +j,+m)\propto
P(B)\sum_{a,e}P(E=e)P(A=a\mid B,e)P(+j\mid a)P(+m\mid a).
$$

最后对 $B$ 的两个可能取值归一化。若 hidden variables 有 $r$ 个二元变量，完整枚举最多要检查 $2^r$ 种组合；变量多时，反复重算相同的乘积和就会很浪费。

当几个 evidence 节点有同一个未观测父节点时，给定父节点后它们的 likelihood 可以相乘。例如 $D\to T$、$D\to I$ 中，给定缺陷状态 $D$，测试结果 $T$ 与目检结果 $I$ 条件独立。因此：

$$
P(D=1\mid T=1,I=0)=
\frac{P(D=1)P(T=1\mid D=1)P(I=0\mid D=1)}
{\sum_{d\in\{0,1\}}P(D=d)P(T=1\mid D=d)P(I=0\mid D=d)}.
$$

若要算 $P(T=1\mid I=1)$，则先对共同父节点 $D$ 边缘化，再除以 evidence 的概率：

$$
P(T=1\mid I=1)=
\frac{\sum_d P(D=d)P(T=1\mid D=d)P(I=1\mid D=d)}
{\sum_d P(D=d)P(I=1\mid D=d)}.
$$

这两个式子分别体现了“固定 query 和 evidence 后对 hidden variable 求和”与“先求联合量、再按 evidence 归一化”。二元 CPT 中未列出的取值要用补数补齐，例如 $P(I=0\mid D=d)=1-P(I=1\mid D=d)$。

### 例题 1：把共同父节点的两种取值都算进去

设 $D$ 是未观测的共同原因，先验概率为 $P(D=1)=0.25$。给定 $D$ 后，$T$ 与 $I$ 条件独立；原题的概率如下：

| $D$ | $P(D)$ | $P(T=1\mid D)$ | $P(I=1\mid D)$ |
| --- | ---: | ---: | ---: |
| 0 | 0.75 | 0.15 | 0.20 |
| 1 | 0.25 | 0.85 | 0.80 |

要算 $P(T=1\mid I=1)$，分子先算两件事同时发生的概率。因为 $D$ 可能是 0，也可能是 1，两种情况都要相乘后加起来：

$$
\begin{aligned}
P(T=1,I=1)
&=0.75(0.15)(0.20)+0.25(0.85)(0.80)\\
&=0.0225+0.1700=0.1925.
\end{aligned}
$$

分母只要求 $I=1$，所以不再乘 $P(T=1\mid D)$：

$$
P(I=1)=0.75(0.20)+0.25(0.80)=0.35.
$$

最后用“同时发生”的概率除以“观察到 $I=1$”的概率：

$$
P(T=1\mid I=1)=\frac{0.1925}{0.35}=0.55.
$$

这里最容易漏掉的是 $D=0$ 或 $D=1$ 其中一种情况；只要 $D$ 没被观察，就必须把它的所有可能值都加进来。

### 例题 2：换一组概率再做一次枚举

仍然是 $D$ 同时指向 $T$ 和 $I$，但这次 $P(D=1)=0.3$，条件概率为：

| $D$ | $P(D)$ | $P(T=1\mid D)$ | $P(I=1\mid D)$ |
| --- | ---: | ---: | ---: |
| 0 | 0.7 | 0.1 | 0.2 |
| 1 | 0.3 | 0.8 | 0.9 |

要求 $P(T=1\mid I=1)$。先在分子里逐种枚举 $D$ 的取值；每一项都是“该种 $D$ 的先验概率 × 两个条件概率”：

$$
\begin{aligned}
P(T=1,I=1)
&=0.7(0.1)(0.2)+0.3(0.8)(0.9)\\
&=0.014+0.216=0.230.
\end{aligned}
$$

分母只要求 $I=1$，所以只乘 $I$ 的条件概率：

$$
P(I=1)=0.7(0.2)+0.3(0.9)=0.41.
$$

因此

$$
P(T=1\mid I=1)=\frac{0.230}{0.41}\approx0.561.
$$

分子是 $T=1$ 与 $I=1$ 同时发生的概率，分母是所有 $I=1$ 的概率；两者的事件范围不同，不能使用同一个分子或分母。

### 例题 3：枚举两个独立原因

$F$ 与 $O$ 是相互独立的根节点，它们共同影响 $A$。已知 $P(F=1)=0.1$、$P(O=1)=0.2$，而 $P(A=1\mid F,O)$ 如下：

| $(F,O)$ | $P(F,O)$ | $P(A=1\mid F,O)$ | 对 $P(A=1)$ 的贡献 |
| --- | ---: | ---: | ---: |
| $(0,0)$ | $0.9(0.8)=0.72$ | 0.05 | 0.036 |
| $(0,1)$ | $0.9(0.2)=0.18$ | 0.60 | 0.108 |
| $(1,0)$ | $0.1(0.8)=0.08$ | 0.80 | 0.064 |
| $(1,1)$ | $0.1(0.2)=0.02$ | 0.95 | 0.019 |

每一行的贡献是 $P(F,O)P(A=1\mid F,O)$，把四种组合加起来：

$$
P(A=1)=0.036+0.108+0.064+0.019=0.227.
$$

再求 $P(F=1\mid A=1)$。分子只累加 $F=1$ 的两行，分母则累加所有行：

$$
P(F=1,A=1)=0.064+0.019=0.083,
\qquad
P(F=1\mid A=1)=\frac{0.083}{0.227}\approx0.366.
$$

先列 $(F,O)$ 的四种组合，再逐行相乘求和，就不容易遗漏某种根节点状态。

## 5. 用因子看清楚中间计算

老师先把 CPT 和联合表统一看作 factor：一个带有若干变量维度的多维数组。变量用大写字母表示仍可变化的维度，用小写值固定某个维度；因此因子中大写变量的数量就是当前表格的维度数。

因子的变量集合叫作 scope，记为 $\operatorname{Scope}(\phi)$。若 $\phi(H,V)$ 与 $\psi(V,F)$ 相乘，结果因子覆盖两者 scope 的并集 $\{H,V,F\}$；对变量求和则从 scope 中移除该变量：

$$
\rho(h,v,f)=(\phi\psi)(h,v,f)=\phi(h,v)\psi(v,f),\qquad
\tau(v,f)=\sum_h\rho(h,v,f).
$$

证据代入是把对应变量固定在观测值上。例如 $A=1$ 时，含 $A$ 的因子 $\phi(H,V,A)$ 被切成 $\phi_{A=1}(H,V)=\phi(H,V,A=1)$，其 scope 不再含 $A$；不含 $A$ 的因子保持不变。后续 join、sum-out 都只对这些已切片的因子操作。

这也解释了几种容易混淆的写法：

- $P(X,Y)$ 是联合分布，$X,Y$ 都变化，所有条目加起来为 1。
- $P(x,Y)$ 固定了 $X=x$，是联合表的一个切片；对所有 $Y$ 求和得到 $P(x)$。
- $P(Y\mid x)$ 固定条件 $x$，是 $Y$ 的条件分布，条目和为 1。
- $P(Y\mid X)$ 表示对每一种 $X$ 取值各有一组 $Y$ 的条件分布；每组分别归一化，全部条目加起来是 $|X|$，不一定是 1。
- $P(y\mid X)$ 固定了结果 $y$，但 $X$ 仍变化；它不是一个关于 $X$ 归一化的分布，跨不同 $x$ 的值没有统一的和为 1 性质。

因子视角有用，是因为 Variable Elimination 的每一步都只需组合当前涉及的局部表，不必先构造完整联合分布。

## 6. Join 与 marginalization：先用 Traffic Network 演示

Traffic Network 的结构是 $R\rightarrow T\rightarrow L$：是否下雨 $R$ 影响交通状况 $T$，交通再影响是否迟到 $L$。它的联合分布写作：

$$
P(R,T,L)=P(R)P(T\mid R)P(L\mid T).
$$

要算边缘分布 $P(L)$，可以对 $R,T$ 求和：

$$
P(L)=\sum_{r,t}P(r)P(t\mid r)P(L\mid t).
$$

**Join factors** 是把共享变量上的因子逐项相乘，并得到涵盖这些因子变量并集的新因子；课上把它类比为数据库 join。比如 $P(R)$ 与 $P(T\mid R)$ join 后得到 $P(R,T)$。若再与 $P(L\mid T)$ join，就得到包含 $R,T,L$ 的完整表。

**Eliminate / marginalize** 是沿某个变量维度把对应条目求和。例如对 $P(R,T)$ 消去 $R$，剩下 $P(T)$；对 $P(R,T,L)$ 消去 $R$，留下 $P(T,L)$。变量维度和表格大小随之缩小。

枚举方式会先把三个 CPT 全部 join 成八行的 $P(R,T,L)$，之后再依次消去 $R,T$。课件里的结果为 $P(+l)=0.134$、$P(-l)=0.866$。

## 7. Variable Elimination：把求和提前

Variable Elimination（VE）的关键是交错执行 join 和 sum-out，而不是先乘出完整联合表再统一求和：

1. 用局部 CPT 建立初始因子；如果有 evidence，先选出符合 evidence 的条目。
2. 选择一个 hidden variable，收集所有包含它的因子并 join。
3. 立刻对该变量求和，生成不再包含它的较小因子。
4. 重复处理其余 hidden variables。
5. join 剩余因子并对 query 归一化。

Traffic 例子中先 join $P(R)$ 与 $P(T\mid R)$，马上消去 $R$ 得到 $P(T)$；再与 $P(L\mid T)$ join，消去 $T$ 得到 $P(L)$。这个顺序的最大中间表有 4 个条目，而一次性展开 $P(R,T,L)$ 需要 8 个条目。两种算法给出相同结果，差别在中间计算的规模。

有 evidence 时，将它先代入因子、删除不符合观察的行。例如求 $P(L\mid +r)$ 时只保留 $R=+r$ 的条目，消去 $T$，得到与 $R=+r$ 对应的 $L$ 切片，再归一化：

$$
P(+l\mid +r)=0.26,\qquad P(-l\mid +r)=0.74.
$$

做表格题时，除了写每一步的数值，也要标出当前因子的 scope。以 $H\to V\to F$、且 $H,V\to A$ 为例，查询 $F$ 并观察到 $A=1$：先把 $P(A\mid H,V)$ 切为 $\phi_A(H,V)=P(A=1\mid H,V)$。按消元顺序先消去 $H$，再消去 $V$：

$$
g(V)=\sum_H P(H)P(V\mid H)\phi_A(H,V),\qquad
g_F(F)=\sum_V P(F\mid V)g(V),\qquad
P(F\mid A=1)=\frac{g_F(F)}{\sum_f g_F(f)}.
$$

初始 scope 是 $\{H\},\{H,V\},\{V,F\},\{H,V\}$；最后一项固定 evidence 后仍为 $\{H,V\}$。消去 $H$ 时，将含 $H$ 的因子 join 成 scope $\{H,V\}$，求和后得到 $\{V\}$；再与 scope 为 $\{V,F\}$ 的 $P(F\mid V)$ join，求和消去 $V$，得到 $\{F\}$。这条轨迹也提醒我：证据节点本身已被固定，不应再作为 hidden variable 消去；分母归一化只在最后对 query 的取值求和。

课上用 Alarm Network 再走了一遍 VE：查询 $P(B\mid +j,+m)$，先消去 $A$，将 $P(A\mid B,E),P(+j\mid A),P(+m\mid A)$ join 后对 $A$ 求和，得到只依赖 $B,E$ 的因子；再与 $P(E)$ join 并消去 $E$，得到只依赖 $B$ 的因子，最后与 $P(B)$ 合并并归一化。老师特意提醒，按课件逐行展开所有求和的长等式不必死背；更适合把每个中间因子和被消去的变量逐步写出来。

### 例题 4：有两个隐藏变量时，先把问题拆小

考虑两个相互独立的根节点 $F,O$，它们共同影响 $A$；$A$ 再影响两个观测 $U,V$：

$$
P(F,O,A,U,V)=P(F)P(O)P(A\mid F,O)P(U\mid A)P(V\mid A).
$$

现在观察到电脑和手机都发出警告，即 $U=1,V=1$，要求 $P(F=1\mid U=1,V=1)$。$O$ 和 $A$ 都没有观测，不能把它们当成已知值；要对每种可能取值求和。先从最靠近观测的隐藏变量 $A$ 开始。

给定 $A$ 后，两个警告条件独立，所以

$$
P(U=1,V=1\mid A=1)=0.92(0.85)=0.782,
\qquad
P(U=1,V=1\mid A=0)=0.03(0.02)=0.0006.
$$

记 $q_{fo}=P(A=1\mid F=f,O=o)$。固定一组 $F,O$ 后，$A$ 仍可能为 0 或 1，因此把这两种情况相加：

$$
g_{fo}=P(U=1,V=1\mid F=f,O=o)
=0.782q_{fo}+0.0006(1-q_{fo}).
$$

例如原题给出 $q_{10}=0.95$，则

$$
g_{10}=0.782(0.95)+0.0006(0.05)=0.74293.
$$

对其余三组 $(f,o)$ 也用同一公式计算。接着把未观测的 $O$ 消去，并分别计算 $F$ 两种取值下的联合概率：

$$
\alpha_f=P(F=f)\sum_oP(O=o)g_{fo}
=P(F=f,U=1,V=1).
$$

最后才对 query $F$ 归一化：

$$
P(F=1\mid U=1,V=1)=
\frac{\alpha_1}{\alpha_0+\alpha_1}.
$$

将原题给出的全部先验和四组 $P(A=1\mid F,O)$ 代入后，得到 $P(F=1,U=1,V=1)=0.0074339884$、$P(U=1,V=1)=0.0257431078$，所以

$$
P(F=1\mid U=1,V=1)=
\frac{0.0074339884}{0.0257431078}\approx0.289.
$$

这道题的核心不是一次展开所有变量，而是按层处理：先对 $A$ 求和得到 $g_{fo}$，再对 $O$ 求和得到 $\alpha_f$，最后对 $F$ 归一化。每次求和都要遍历被隐藏变量的所有可能值。

### 补充：Variable Elimination 为什么可以最后才归一化

考虑 $H\to V\to F$ 且 $H,V\to A$ 的网络，观察到 $A=1$，查询 $P(F=1\mid A=1)$。固定 evidence 后，初始因子为 $P(H)$、$P(V\mid H)$、$P(F\mid V)$ 和 $\phi_A(H,V)=P(A=1\mid H,V)$。

消去 $H$ 时，只 join 含 $H$ 的因子：

$$
j_1(H,V)=P(H)P(V\mid H)\phi_A(H,V).
$$

$P(F\mid V)$ 不含 $H$，所以先留在一旁；若过早把它乘进来，中间因子会不必要地扩展到 $(H,V,F)$。原题算出的 $j_1$ 为：

| $H$ | $V$ | $j_1(H,V)$ |
| ---: | ---: | ---: |
| 0 | 0 | 0.040 |
| 0 | 1 | 0.050 |
| 1 | 0 | 0.080 |
| 1 | 1 | 0.240 |

对 $H$ 求和后得到

$$
k_1(V=0)=0.040+0.080=0.120,\qquad
k_1(V=1)=0.050+0.240=0.290.
$$

$k_1(V)$ 不是归一化后的条件分布，而是

$$
k_1(V)=P(V,A=1),\qquad
\sum_V k_1(V)=P(A=1)=0.120+0.290=0.410.
$$

因此可以继续与 $P(F\mid V)$ join，再对 $V$ 求和。题目给出的 $P(F=1\mid V=0)=0.1$、$P(F=1\mid V=1)=0.9$，于是

$$
g_F(F=1)=0.120(0.1)+0.290(0.9)=0.273.
$$

同理，$g_F(F=0)=0.120(0.9)+0.290(0.1)=0.137$。最终对 query $F$ 归一化：

$$
P(F=1\mid A=1)
=\frac{0.273}{0.137+0.273}
=\frac{0.273}{0.410}
\approx0.666.
$$

也可以在消去 $H$ 后先把 $k_1(V)$ 除以 $0.410$，得到 $P(V\mid A=1)=(0.120/0.410,0.290/0.410)$，再计算

$$
P(F=1\mid A=1)
=\frac{0.120}{0.410}(0.1)+\frac{0.290}{0.410}(0.9)
\approx0.666.
$$

两种做法等价：不提前归一化时，最后的 query 归一化会除掉 evidence 的总概率；提前归一化时，则把中间因子变成条件分布后继续计算。若题目要求保留 unnormalized factors，就按未归一化数值计算并在最后归一化。

### HW3 Problem 1：按指定顺序消去 H，再消去 V

网络结构为 $H\to V\to F$，且 $H,V\to A$。已知 $A=1$，查询 $P(F=1\mid A=1)$，消元顺序是 $H\to V$。联合分布分解为

$$
P(H,V,F,A)=P(H)P(V\mid H)P(F\mid V)P(A\mid H,V).
$$

固定 evidence 后的因子及 scope 为：

| 因子 | Scope |
| --- | --- |
| $P(H)$ | $\{H\}$ |
| $P(V\mid H)$ | $\{H,V\}$ |
| $P(F\mid V)$ | $\{V,F\}$ |
| $\phi_A(H,V)=P(A=1\mid H,V)$ | $\{H,V\}$ |

先 join 所有包含 $H$ 的因子；$P(F\mid V)$ 不含 $H$，此时先不参与：

$$
j_1(H,V)=P(H)P(V\mid H)\phi_A(H,V).
$$

把 CPT 对应项逐行相乘：

| $H$ | $V$ | 计算 | $j_1(H,V)$ |
| ---: | ---: | --- | ---: |
| 0 | 0 | $0.6(0.8)(0.05)$ | 0.024 |
| 0 | 1 | $0.6(0.2)(0.50)$ | 0.060 |
| 1 | 0 | $0.4(0.3)(0.60)$ | 0.072 |
| 1 | 1 | $0.4(0.7)(0.90)$ | 0.252 |

对 $H$ 求和，scope 从 $\{H,V\}$ 缩为 $\{V\}$：

$$
k_1(V=0)=0.024+0.072=0.096,\qquad
k_1(V=1)=0.060+0.252=0.312.
$$

再与剩下的 $P(F\mid V)$ join，得到 scope $\{V,F\}$ 的因子：

| $V$ | $F$ | 计算 | $j_2(V,F)$ |
| ---: | ---: | --- | ---: |
| 0 | 0 | $0.096(0.9)$ | 0.0864 |
| 0 | 1 | $0.096(0.1)$ | 0.0096 |
| 1 | 0 | $0.312(0.2)$ | 0.0624 |
| 1 | 1 | $0.312(0.8)$ | 0.2496 |

对 $V$ 求和后只剩 query $F$：

$$
\phi(F=0)=0.0864+0.0624=0.1488,\qquad
\phi(F=1)=0.0096+0.2496=0.2592.
$$

最后归一化：

$$
Z=0.1488+0.2592=0.408,\qquad
P(F=1\mid A=1)=\frac{0.2592}{0.408}\approx0.635.
$$

这条计算轨迹同时检查了 scope：先由 $\{H\},\{H,V\},\{H,V\}$ join 并消去 $H$，得到 $\{V\}$；再与 $\{V,F\}$ join 并消去 $V$，最后得到 $\{F\}$。每一步只 join 当前包含待消元变量的因子。

## 8. 消元顺序决定最大中间因子

VE 的计算量和内存主要由过程中最大的 factor 决定。一个含 $k$ 个二元变量的 factor 有 $2^k$ 个条目；变量域更一般时，表格大小是各维度大小的乘积。因此中间 factor 的 scope 稍微变大，表格就可能指数级增长。

课件给了一个共同父节点 $Z$ 指向 $X_1,\ldots,X_n$，而每个 $X_i$ 都有已观察的子节点 $Y_i$ 的结构。若先消去 $Z$，就必须把 $Z$ 的先验与所有 $P(X_i\mid Z)$ 一起组合，形成一个覆盖许多 $X_i$ 的大因子，二元情形规模可达 $2^n$。如果先逐个消去各分支上的 $X_i$，每个分支先汇总成只依赖 $Z$ 的小因子，最后再消去 $Z$，最大因子可以保持在常数规模（课件例子为 2 个条目）。

因此消元顺序可能造成很大的效率差异；但不是所有网络都存在能避免大因子的顺序。VE 通常比枚举更有效，最坏情形仍然对网络规模呈指数复杂度。

## 9. 从精确计算转到采样

当网络很大、CPT 不完整，或者精确计算成本过高时，可以用 sampling 估算概率。它类似重复模拟：从目标相关的抽样分布中生成 $N$ 个样本，以频率或权重估计后验。样本数增加时，估计通常趋近目标概率，但有限样本不保证等于真值。

从离散分布抽一个值时，可以先用 Python 的 `random()` 从 $[0,1)$ 均匀取 $u$，再按结果概率把区间切开。例如 red、green、blue 的概率分别是 $0.6,0.1,0.3$：

$$
0\leq u<0.6\to red,\quad
0.6\leq u<0.7\to green,\quad
0.7\leq u<1\to blue.
$$

若得到 $u=0.83$，样本就是 blue。每个区间的长度等于对应结果的概率。

## 10. Prior Sampling：按网络拓扑生成完整赋值

Prior Sampling 不使用 evidence。按照拓扑顺序遍历节点，父节点先抽样，然后从 $P(X_i\mid Parents(X_i))$ 抽出当前节点取值；最终返回一组完整赋值。Cloudy–Sprinkler–Rain–WetGrass 例子里，先抽 Cloudy，再根据 Cloudy 抽 Sprinkler 和 Rain，最后根据 Sprinkler 与 Rain 抽 WetGrass。对 $H\to B$、$H\to U$、$B,U\to N$ 这张图，可以先抽 $H$，再抽 $B$ 和 $U$，最后抽 $N$；同一层中没有依赖关系的 $B,U$ 顺序可以互换。

某个完整样本出现的概率，是每一步条件抽样概率的乘积，正好等于 Bayes net 对该完整赋值的联合概率。因此样本频率可以估计先验分布。例如课件的五个样本里 WetGrass 为 wet 出现 4 次、dry 出现 1 次，频率估计 $P(+w)=0.8$、$P(-w)=0.2$；样本多时估计会更接近真实边缘分布。

缺点是它不能直接处理条件查询的 evidence。可以从完整样本中筛选 evidence，但那就进入 Rejection Sampling。即使没有 evidence，稀有事件也可能很少出现，估计小概率需要大量样本；只抽很少样本虽然快，误差可能很大。

## 11. Rejection Sampling：不符合 evidence 就丢弃

要估 $P(Q\mid e)$，Rejection Sampling 仍按 prior 生成样本，但遇到与 evidence 不一致的样本就拒绝，只对通过筛选的样本统计 query。它在样本数趋于无穷时是正确的条件概率估计，也继承了 prior sampling 的简单性。

接受率就是 evidence 的先验概率：$P(\text{accept})=P(e)$。若要先精确求这个概率，就对所有与 evidence 一致的完整赋值求和；例如网络中 $H\to B,H\to U,B,U\to N$，有

$$
P(N=1)=\sum_{h,b,u}P(h)P(b\mid h)P(u\mid h)P(N=1\mid b,u).
$$

把 $H$ 先边缘化后，原题给出的 $(B,U)$ 联合概率和 $N$ 的条件概率为：

| $B$ | $U$ | $P(B,U)$ | $P(N=1\mid B,U)$ | 对 $P(N=1)$ 的贡献 |
| --- | --- | ---: | ---: | ---: |
| 0 | 0 | 0.30 | 0 | 0 |
| 0 | 1 | 0.26 | 0.80 | 0.2080 |
| 1 | 0 | 0.15 | 0.70 | 0.1050 |
| 1 | 1 | 0.29 | 0.95 | 0.2755 |

每行的贡献就是前两列对应情形的概率乘上该情形下 $N=1$ 的概率：

$$
P(N=1)=0.30(0)+0.26(0.80)+0.15(0.70)+0.29(0.95)=0.5885.
$$

因此先验样本被接受的概率是 $P(\text{Accept})=P(N=1)=0.5885$。例如生成 1000 个先验样本，长期平均约有 589 个满足 $N=1$；实际数量会有随机波动。

接受样本上的普通频率估计为

$$
\widehat P(Q=q\mid e)=
\frac{\#\{i:\text{样本 }i\text{ 被接受且 }Q_i=q\}}
{\#\{i:\text{样本 }i\text{ 被接受}\}}.
$$

因此接受率回答“生成的样本中有多少能留下”，而接受样本里的 query 频率回答“在 evidence 成立时 query 多常见”；两者分母不同。

如果已经接受了 12 个样本，其中 5 个满足 $B=1$，那么后验的样本频率估计为

$$
\hat P(B=1\mid N=1)=\frac{5}{12}\approx0.417.
$$

这是有限样本给出的估计值，不一定恰好等于真实后验。Rejection Sampling 会丢掉不符合 evidence 的样本；Likelihood Weighting 则保留样本，用 evidence 的似然调整权重。

问题是当 evidence 很少见时，大多数样本都会被丢掉。若 evidence 的边缘概率是 $p(e)$，接受率约为 $p(e)$，要得到 $N$ 个有效样本，平均需要生成约 $N/p(e)$ 个样本。老师举例说明：如果 evidence 是很罕见的地震，可能需要抽很多次才能得到少数符合条件的样本。估计 $0.001$ 量级概率且要求较小相对误差，本身也可能需要约 $10^7$ 个样本，再乘上 $1/p(e)$ 的筛选成本。

### 例题 5：两节点网络中的拒绝采样

设 $A\to E$，并且 $P(A=1)=0.3$、$P(E=1\mid A=1)=0.8$、$P(E=1\mid A=0)=0.2$。想估计 $P(A=1\mid E=1)$ 时，先验样本只有在 $E=1$ 时才会被接受，因此接受概率为

$$
P(\text{Accept})=P(E=1)
=0.3(0.8)+0.7(0.2)=0.38.
$$

若已经接受 20 个样本，其中 9 个满足 $A=1$，后验的样本频率估计是

$$
\hat P(A=1\mid E=1)=\frac{9}{20}=0.45.
$$

这里的 20 是通过 evidence 检查后留下的样本数，不是最初生成的先验样本数。

## 12. Likelihood Weighting：固定 evidence 并给样本加权

Likelihood Weighting 不再因为 evidence 变量抽错就丢弃样本，而是把 evidence 节点直接固定为观察值；其余非 evidence 节点仍按拓扑顺序抽样。每次生成样本时，权重从 1 开始；遇到 evidence 节点 $E_j=e_j$，就乘上该观察值在当前父节点条件下的概率：

$$
w^{(i)}=\prod_{E_j\in E}P(e_j\mid Parents(E_j)).
$$

若 evidence 是根节点，它的权重因子就是先验概率。比如同时固定根节点 $H=1$ 和子节点 $N=1$，每个样本权重为 $P(H=1)P(N=1\mid B,U)$；这时只需抽取非 evidence 变量 $B,U$。

用加权频率估算 posterior：

$$
\widehat{P}(Q=q\mid e)=
\frac{\sum_i w^{(i)}\mathbf{1}[q^{(i)}=q]}
{\sum_i w^{(i)}}.
$$

权重集中程度还可以用 effective sample size（ESS）概括。令归一化权重 $\tilde w_i=w_i/\sum_jw_j$，则

$$
\operatorname{ESS}=\frac{1}{\sum_i\tilde w_i^2}
=\frac{(\sum_i w_i)^2}{\sum_i w_i^2}.
$$

若 $n$ 个样本权重相同，ESS 为 $n$；若几乎全部权重落在一个样本上，ESS 接近 1。ESS 描述加权估计中权重退化的程度，不是独立样本的真实计数，也不能单独证明估计已经收敛。

只要至少有一个正权重，ESS 的范围是

$$
1\leq \operatorname{ESS}\leq n.
$$

全部权重相等且非零时 ESS 为 $n$；只有一个样本有正权重时 ESS 为 1。

### 例题 6：权重必须和原样本逐行对应

仍取证据 $H=1,N=1$，此时每个样本的权重是

$$
w_i=P(H=1)P(N=1\mid B_i,U_i)
=0.6P(N=1\mid B_i,U_i).
$$

HW3 给出的四个 $(B,U)$ 样本按原顺序为：

| 样本 $i$ | $B_i$ | $U_i$ | $w_i$ |
| ---: | ---: | ---: | ---: |
| 1 | 1 | 0 | 0.42 |
| 2 | 0 | 1 | 0.48 |
| 3 | 1 | 1 | 0.57 |
| 4 | 0 | 0 | 0 |

例如第 1 个样本的权重是 $0.6(0.7)=0.42$，第 3 个是 $0.6(0.95)=0.57$。样本编号不能和它的 $(B,U)$ 取值拆开或重新排序；即使两个样本的取值相同，也要分别保留并分别计权。

这个权重也不是完整赋值 $(H,B,U,N)$ 的联合概率。$B,U$ 是按各自 CPT 随机抽出来的非证据变量，它们的抽样概率不再乘进 likelihood weight；权重只包含固定证据出现的似然。

估计 $P(B=1\mid H=1,N=1)$ 时，分子只累加 $B=1$ 的第 1、3 个样本，分母累加所有样本：

$$
\widehat P(B=1\mid H=1,N=1)
=\frac{0.42+0.57}{0.42+0.48+0.57+0}
=\frac{0.99}{1.47}\approx0.673.
$$

同一组权重的 ESS 为

$$
\begin{aligned}
\sum_iw_i&=1.47,\\
\sum_iw_i^2&=0.42^2+0.48^2+0.57^2+0^2=0.7317,\\
\operatorname{ESS}&=\frac{1.47^2}{0.7317}\approx2.95.
\end{aligned}
$$

课件的 Cloudy 网络例子把 Sprinkler $S=+s$ 和 WetGrass $W=+w$ 设为 evidence。若先抽到 $C=+c,R=+r$，则固定 $S=+s$ 的权重因子是 $P(+s\mid +c)=0.1$，固定 $W=+w$ 的因子是 $P(+w\mid +s,+r)=0.99$，因此该样本权重为 $1\times0.1\times0.99$。这等价于避免实际抽出大量不符合 evidence 的结果，而用权重表达它们对目标估计的贡献。

它比 rejection 更充分地利用了每个样本，但并没有解决所有问题：evidence 只会影响其后代节点的抽样，无法反向影响它的祖先节点；如果样本权重差异特别大，少数高权重样本会支配估计，导致有效样本数很少。

## 13. Gibbs Sampling：固定证据，逐个重抽其他变量

Gibbs Sampling 先建立一个与 evidence 一致的完整赋值，再反复随机选择一个非 evidence 变量，根据其他变量当前取值重新抽它；evidence 始终固定。重复更新后，链在极限下的状态分布对应给定 evidence 的 posterior。与 Likelihood Weighting 不同，更新某个变量时，证据能通过网络结构影响其祖先和后代。

重抽单个变量不需要查看网络里所有其他变量，只需使用它的 Markov blanket：该节点的父节点、子节点，以及这些子节点的其他父节点。后面这组“子节点的其他父节点”不能漏掉，因为子节点的 CPT 同时依赖所有父节点。

以 Alarm Network 中的 $A$ 为例，给定其他节点取值后，涉及 $A$ 的局部因子是 $P(A\mid B,E)$、$P(F\mid A,D)$、$P(G\mid A,E)$（课件用 $F,G$ 表示 $A$ 的子节点及相关父节点）。先把这些因子按候选 $A$ 取值相乘，再对 $A$ 归一化，最后从该条件分布抽新值。Cloudy–Sprinkler 网络里重抽 $S$ 的一个式子是：

$$
P(S\mid +c,+r,-w)\propto P(S\mid +c)P(-w\mid S,+r),
$$

因为与 $S$ 无关、在两个候选值间相同的项可以约掉。

对任意节点 $X$，完整条件分布可以按 Markov blanket 中含 $X$ 的局部 CPT 写成：

$$
P(X=x\mid MB(X))\propto
P(x\mid Pa(X))\prod_{Y\in Ch(X)}P(y\mid Pa(Y)),
$$

再对 $x$ 的所有候选值归一化。二元节点若两个未归一化分数分别为 $s_0,s_1$，则 $P(X=1\mid MB)=s_1/(s_0+s_1)$。Gibbs 更新时固定 evidence 与其他当前状态，只对被选中的节点重抽；若它当前为 0，本次更新翻到 1 的概率就是这个条件分布中的 $P(X=1\mid MB)$。

### 例题 7：给定当前状态，只更新一次

在 $H\to B$、$H\to U$、$B,U\to N$ 的网络中，固定证据 $H=1,N=1$，并暂时固定当前 $U=1$，现在只重新抽样 $B$。$B$ 的 Markov blanket 是 $\{H,U,N\}$，所以两个候选值的未归一化分数为

$$
\begin{aligned}
q_1&=P(B=1\mid H=1)P(N=1\mid B=1,U=1)=0.6(0.95)=0.57,\\
q_0&=P(B=0\mid H=1)P(N=1\mid B=0,U=1)=0.4(0.80)=0.32.
\end{aligned}
$$

归一化得到

$$
P(B_{\text{new}}=1\mid H=1,U=1,N=1)
=\frac{0.57}{0.57+0.32}\approx0.640.
$$

这个数是给定当前状态时的一次 full conditional 更新概率，不是整个 Gibbs 链运行后的边缘后验概率。若本次抽样前 $B=0$，它也是这一轮把 $B$ 翻成 1 的概率。

这也解释了为什么 Gibbs 的 full conditional 不能直接当成一个更宽泛的 posterior。例如要算 $P(B\mid U=1)$，仍需对未观测的 $H,N$ 边缘化；而 Gibbs 更新 $B$ 时是在当前 $H,U,N$ 都已给定的条件下计算 $P(B\mid H,U,N)$。前者把 hidden states 按条件分布加权平均，后者只是链在当前状态的一次局部更新。

在 $H\to B,H\to U,B,U\to N$ 这张图里，边缘化的分子可以直接从联合分布写出：

$$
P(B=b,U=1)=\sum_{h,n}P(h)P(b\mid h)P(U=1\mid h)P(n\mid b,U=1),
$$

再对 $b$ 的两个取值归一化得到 $P(B=b\mid U=1)$。因为 $N$ 没有被观测，$\sum_nP(n\mid b,U=1)=1$，这一步也可先把 $N$ 消去；但 Gibbs 更新若给定了 $N=1$，该项就不能约掉。

Gibbs 的样本是未加权的，但链上相邻状态相关，开始时也会受初始化影响。需要 warm-up，也需要足够长的链；强依赖、尖锐 posterior 或由确定性关系分隔的状态可能导致 mixing 很慢。老师在总结时特别补充，不能只凭网络更稠密就断言 Gibbs 一定混得更快；真正的 mixing 速度取决于依赖强度、evidence 形成的 posterior 形状及更新方式。丢掉固定数量的 warm-up 样本也不能单独证明链已收敛。

HW3 最后一题给出 idle、busy、maintenance 三个状态，要求从一步转移算到两步、三步。它和 Gibbs 链都服从 Markov 性质，但状态含义不同：Gibbs 链的状态通常是所有非 evidence 变量的一组当前赋值；服务器链的状态则是系统当前所处的运行模式。对时间齐次链，按题目常用的行索引约定定义 $T_{ij}=P(X_{t+1}=j\mid X_t=i)$，每一行加和为 1。由转移图填矩阵时，先按当前状态确定行、下一状态确定列，再检查每行概率和为 1。一步转移概率是 $T_{ij}$，两步概率通过枚举中间状态求和：

$$
P(X_2=j\mid X_0=i)=(T^2)_{ij}=\sum_kT_{ik}T_{kj}.
$$

三步则为

$$
P(X_3=j\mid X_0=i)=(T^3)_{ij}=\sum_{k,\ell}T_{ik}T_{k\ell}T_{\ell j}.
$$

矩阵乘法只是把所有长度为 2 或 3 的状态路径逐条相乘，再把路径概率相加；按步展开时，每条路径都必须保留，不能只看一条路线。Lecture 5 的[Markov chain 笔记](/blog/2026/2026-10-14-aims5701-hmm-particle-filtering/)另用列向量更新状态分布，因此它的转移矩阵相当于这里定义的 $T^\top$；计算时先确认自己使用的是行向量还是列向量约定。

## 14. 四种采样方法放在一起比较

| 方法 | 如何处理 evidence | 估计方式 | 主要限制 |
| --- | --- | --- | --- |
| Prior Sampling | 不处理 evidence | 完整赋值的普通频率 | 不能直接估 posterior；稀有事件需要大量样本 |
| Rejection Sampling | 丢弃与 evidence 不符的完整样本 | 对保留样本计数 | evidence 稀有时拒绝率很高 |
| Likelihood Weighting | 固定 evidence 值，按条件概率累计权重 | 加权频率 | 权重可能高度不均；上游抽样不受下游 evidence 影响 |
| Gibbs Sampling | evidence 固定，逐个重抽其他变量 | 马尔可夫链状态频率 | warm-up、混合速度和样本相关性影响估计 |

精确方法里，Enumeration 易于直接定义，但会重复展开大量赋值；VE 通过提前 marginalize 减少中间计算，却仍受最大因子和消元顺序限制。采样不保证有限步内得到精确值，优点是能用局部抽样估计大网络的概率；方法之间的关键差别，在于 evidence 怎样进入抽样过程、计算结果是否带权，以及样本是否彼此独立。遇到新题时，先分清 query、evidence 和 hidden variables；精确推断对 hidden variables 求和后再归一化，采样题则要分清不匹配样本是被丢弃还是被赋权。CPT 参数计数的例题见[Lecture 3 笔记](/blog/2026/2026-09-30-aims5701-bayes-nets/)，时序模型相关的 Markov chain、HMM filtering 与 Particle Filtering 见[Lecture 5 笔记](/blog/2026/2026-10-14-aims5701-hmm-particle-filtering/)。
