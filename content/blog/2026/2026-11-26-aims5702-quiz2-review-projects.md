---
schema: bubblevan/v1
id: blog-20261126-aims5702-quiz2-review-projects
content_kind: blog
title: "AIMS5702 11 月 26 日总复习：Quiz 2、课堂题目与 Course Project"
date: 2026-11-26
updated: 2026-12-02
status: draft
visibility: public
summary: "沿录音时间线整理 AIMS5702 总复习课，包含 Quiz 2 线索、Assignment 1–5 计分实现代码、完整英文 UReply 题干与选项，以及两个 Course Project 的官方要求和实施计划。"
topics: [AIMS5702, Quiz 2, AI Ethics, CNN, Transformer, CUDA, Triton, ONNX, FlashAttention]
projects: []
aliases: []
authors: [bubblevan]
---

11 月 26 日的 AIMS5702 总复习课从全学期知识回顾开始，接着谈 Quiz 2 的题型、两个 Course Project，最后逐题讲解 UReply。

## 路线图

| 时间 | 内容 |
| --- | --- |
| 00:01–02:13 | Quiz 2 后的课程安排 |
| 02:13–23:51 | 早期课程复习与范围提示 |
| 23:51–37:04 | 卷积反传、ResNet、Attention、位置与归一化 |
| 37:04–43:10 | Warp、分歧执行、全局索引、Triton mask、online softmax |
| 43:10–55:09 | ONNX、CUDA / Triton 编程结构、FlashAttention 考试范围 |
| 55:09–59:48 | Quiz 2 时间、分值、题型和口头提示 |
| 59:48–01:09:00 | 两项课程项目 |
| 01:13:49–01:28:36 | 11 道 UReply 原题与讲解 |
| 01:29:11–01:36:59 | 成绩比例、AI Ethics 材料与课程评价 |

## Quiz 后还有一段选听分享

老师解释，往年是一次两小时考试，今年拆为 Quiz 1 和 Quiz 2。Quiz 2 后会分享历届 FYP 学生使用 Transformer 做项目时遇到的问题与处理方法，预计约一小时。老师说明这段分享不计入任何考核，是否参加由学生自行决定。

## 早期课程仍在考试范围内

### Einstein summation、stride 和四张 poster

老师提到 Quiz 2 中 Einstein summation “should disappear”，并说不必担心相关表达式书写。但是说白了就是 Quiz 1 中 einsum 引号书写造成失分，所以 Quiz 2 这方面没那么严格了。

它还说四张 poster 中“new content”不进 Quiz 2。

### 这段回顾涉及的基础概念

老师把前半学期的多个模块串起来：tensor 形状、indexing、slicing、storage / stride、broadcasting；one-hot 标签、cross-entropy、ground truth、SGD；过拟合、batch 大小、ReLU / Sigmoid / Tanh 与 LSTM；卷积的局部计算、权重共享、参数量、pooling、receptive field，以及 U-Net 的下采样、上采样与 skip connection。

Broadcasting 从 **最右侧维度** 开始对齐。两个维度相同，或其中一个为 1，就可以广播；较短形状前面补 1。例如 <code>(5, 1, 4)</code> 与 <code>(6, 4)</code> 会对齐成 <code>(5, 1, 4)</code> 与 <code>(1, 6, 4)</code>，结果为 <code>(5, 6, 4)</code>。这一规则在本周最后一道 UReply 里直接考到。

过拟合的判断要看训练表现与验证 / 测试表现的差距。模型参数很多时，模型可能记住训练样本而没有学到可泛化的规律；batch size 又会影响内存占用和每次梯度估计使用的样本数。

## 卷积反向传播、ResNet 与 Transformer

### 卷积反传：一个输入会收到多条路径的梯度

老师用 3×3 卷积说明空间位置间的梯度累加。一个输入像素会参与多个输出位置的计算；在 stride 1 的 3×3 示例中，一个输入位置最多影响 9 个输出位置。因此反向传播回到这个输入时，要把每条相关输出路径传来的梯度贡献加起来。

用单输入通道的索引表达式概括这一过程，若前向为
<code>y[u,v] = Σ(a,b) x[u+a,v+b] w[a,b] + b</code>，
令 <code>g[u,v] = ∂J/∂y[u,v]</code>，则
<code>∂J/∂w[a,b] = Σ(u,v) g[u,v] x[u+a,v+b]</code>，
<code>∂J/∂b = Σ(u,v) g[u,v]</code>。
输入梯度 <code>∂J/∂x[r,s]</code> 则要累加所有使用 <code>x[r,s]</code> 的输出位置所对应的 <code>g[u,v]w[a,b]</code>。写题时先找出某个输入元素参与了哪些输出，再逐条相乘并相加，边界处只计实际存在的连接。

![输入像素通过多个卷积窗口影响输出，反传时需要按连接累计梯度](/blog/2026/11-26/revision-slide-47.png)

### 卷积输出尺寸：padding 与 stride

对高度或宽度分别计算。令输入长度为 <code>L_in</code>、卷积核长度为 <code>K</code>、每侧 padding 为 <code>P</code>、stride 为 <code>S</code>，输出长度为：

<code>L_out = floor((L_in + 2P - K) / S) + 1</code>

若卷积核为奇数，写成 <code>K = 2K_half + 1</code>，stride 为 1 时可改写为：

<code>L_out = L_in - 2K_half + 2P</code>

因此取 <code>P = K_half</code> 时，输出空间尺寸与输入相同。stride 大于 1 时仍使用通用公式；若课件中的分式恰好整除，公式可以不显式写 floor。例如输入为 <code>32×32</code>、卷积核 <code>3×3</code>、<code>P=1</code>、<code>S=2</code>，输出为 <code>16×16</code>。高度和宽度分别代入；输出通道数由卷积核（filter）的数量决定，不由这个空间尺寸公式决定。

### ResNet：学习残差，同时保留 identity 路径

老师转到 ResNet，说明在若干权重层之后，把原输入加回结果。残差块写作 <code>y = F(x) + x</code>。反向传播时，identity 分支把上游梯度直接送回输入，整体梯度里会出现一条直接路径；这让深层网络较容易保留梯度信息。Revision PPT 第 49 页也把两点列为残差块的作用：identity mapping 帮助梯度传播，每个 block 只需学习较小的 residual。

### Self-attention：相似度、归一化、加权求和

老师回顾了 Query、Key、Value 三个可学习投影。输入 <code>X</code> 分别映射为 <code>Q=XW_Q</code>、<code>K=XW_K</code>、<code>V=XW_V</code>，先用 <code>QKᵀ</code> 计算相似度，再用 softmax 得到权重，最后对 V 做加权求和：
<code>Attention(Q,K,V) = softmax(QKᵀ / √dₖ)V</code>。

Multi-head attention 使用多组投影，让不同 head 学习不同关系。录音自动转写把多个 head 的结果描述成 “sum up”；标准 Transformer 中通常是把各 head 的输出 concatenation 后经过 output projection。考试应按课件里的定义和公式作答，而不是照自动转写中不准确的单词。

### 位置编码：纯 attention 不知道 token 的位置

老师用句子中词序变化会改变语义说明位置的重要性。Self-attention 会基于 token 内容建立关系，但没有额外位置信息时，不能仅从 token 本身知道它原先排在第几个位置。因此需要把 positional embedding / encoding 加到输入表示中，给模型顺序线索。

### Normalization 与 Dropout：训练和推理的行为不同

老师提到 normalization 通过减均值、除以标准差来稳定中间表示，分母会加 ε 避免除零；Dropout 则在训练时随机把部分激活置零。

对本课程 UReply 中的 BatchNorm 问题，完整区分是：训练时 BN 使用当前 batch 的均值和方差，并更新 running estimates；推理 / <code>model.eval()</code> 时使用训练阶段累积的 running mean / variance，running estimates 保持固定，不会因为这一轮推理或反向传播而更新。Dropout 在 eval 模式关闭。running estimates 是运行统计量，不作为梯度优化的模型权重。

![Revision PPT 第 68 页：训练时使用 batch 统计量与 Dropout；eval 时使用预计算统计量并关闭 Dropout](/blog/2026/11-26/revision-slide-68.png)

#### BatchNorm 的两套统计量与运行均值

BatchNorm 同时维护当前 Batch 的统计量和训练过程中累计的运行统计量：

| 名称 | 含义 | 默认用途 |
| --- | --- | --- |
| Batch Mean / Variance | 当前批次均值 / 方差 | 训练时归一化当前 Batch |
| Running Mean / Variance | 训练过程中累计的运行均值 / 方差 | 默认在推理时归一化 |

每个 Batch 的样本不同，算出的均值和方差也会变化。推理时可能一次只输入一张图片，不能依赖一个足够大的代表性 Batch 来重新估计统计量。因此 BN 在训练期间额外维护 Running Mean 和 Running Variance，作为训练数据分布的统计估计。

运行统计量通过指数移动平均（EMA）更新：

<code>μ_run_new = (1 − m) μ_run_old + m μ_B</code>

<code>v_run_new = (1 − m) v_run_old + m v_B*</code>

其中 <code>m</code> 是统计量更新系数，<code>v_B*</code> 是用于更新运行方差的批次方差估计。例：旧运行均值为 0，当前批次均值为 10，<code>m=0.1</code>，则新均值为 <code>0.9×0+0.1×10=1</code>；若下一批均值为 20，新值为 <code>0.9×1+0.1×20=2.9</code>。较小的更新系数会让运行统计变化更平缓。这里的 momentum 与 SGD Momentum 或 Adam 的 β 不是同一概念。

PyTorch BatchNorm 默认使用 0.1 作为 running-statistics 更新系数。训练前向归一化使用分母为 <code>N</code> 的有偏方差估计；更新 Running Variance 时使用无偏方差估计。考试通常掌握两套统计量各自的用途即可，无需展开这个实现细节。

#### BN 的 Training 与 Eval 行为

默认配置下，执行 <code>model.train()</code> 时：

1. 用当前 Batch 计算 <code>μ_B</code> 和 <code>v_B</code>。
2. 用当前 Batch 统计量归一化：<code>y = γ(x−μ_B)/√(v_B+ε)+β</code>。
3. 更新 Running Mean 和 Running Variance。
4. 反向传播时，<code>γ</code> 与 <code>β</code> 作为可学习参数获得梯度并由优化器更新。

训练时虽然更新运行统计量，当前 Batch 的默认归一化仍使用 Batch Statistics；Running Statistics 是为后续推理准备的。

执行 <code>model.eval()</code> 后，默认不再用当前 Batch 重新估计均值与方差，也不更新 Running Statistics，而是固定使用训练时累计的统计量：

<code>y = γ(x−μ_run)/√(v_run+ε)+β</code>

例外：若 BN 设置 <code>track_running_stats=False</code>，训练和推理都会使用当前 Batch 的统计量。题目未特别说明时，按默认行为回答。

**考试高频问法：**运行统计量为何有用？——使推理时能用训练分布的稳定估计，不依赖当前推理 Batch 的组成。Eval 下 BN 的 Running Statistics 会不会更新？——默认不会；固定统计量也不会因 BN 的归一化反向传播而被改写。

#### LayerNorm 没有 Running Statistics

LayerNorm 根据当前输入自身计算统计量，不跨样本估计运行均值或方差，所以 Training 和 Eval 的归一化公式相同：

<code>y = γ(x−μ(x))/√(v(x)+ε)+β</code>

`model.eval()` 不会自动关闭梯度计算，也不会冻结参数。它只切换 BatchNorm、Dropout 等模块的行为；<code>torch.no_grad()</code> 才是关闭自动求导记录的上下文，两者作用不同：

~~~python
model.eval()
with torch.no_grad():
    output = model(x)
~~~

### Transformer 中的 LayerNorm

#### 对每个 Token 的 Hidden Dimension 归一化

Transformer 输入可写为 <code>X ∈ ℝ^(B×T×D)</code>，其中 <code>B</code> 是句子数，<code>T</code> 是 Token 数，<code>D</code> 是每个 Token 的隐藏维度。标准 Transformer LayerNorm 对每个 <code>(b,t)</code> 位置独立地沿最后一维 <code>D</code> 计算均值和方差，而不是把整句话的 Token 混在一起归一化：

<code>μ_(b,t) = (1/D) Σ_d X_(b,t,d)</code>

<code>v_(b,t) = (1/D) Σ_d (X_(b,t,d)−μ_(b,t))²</code>

<code>Y_(b,t,d) = γ_d (X_(b,t,d)−μ_(b,t))/√(v_(b,t)+ε) + β_d</code>

例如 <code>B=8, T=128, D=768</code> 时，输入和输出形状均为 <code>(8,128,768)</code>；Mean 与 Variance 的形状为 <code>(8,128,1)</code>；<code>γ</code>、<code>β</code> 的形状均为 <code>(768,)</code>。因此共有 <code>8×128=1024</code> 组均值和方差，但只有各 768 个可学习缩放与平移参数。PyTorch 写法为 <code>nn.LayerNorm(768)</code>。

#### 为什么 Transformer 通常用 LN 而非 BN

1. **不依赖 Batch 中其他样本：**训练态 BN 的统计量会受同批其他句子影响；LN 的统计量只由当前 Token 的隐藏向量决定。
2. **适配可变序列长度：**句长不同且常需 Padding。若统计量跨 Batch 或 Token 位置计算，还要处理 Padding 对统计量的污染；LN 按 Token 独立归一化。Attention 仍需要 Padding Mask。
3. **适配自回归因果性：**跨序列位置聚合统计量可能把未来 Token 的信息带入当前位置；LN 不跨时间位置计算统计量，不产生这条额外的信息路径。

英文简答可写：*Layer Normalization computes statistics across the hidden features of each token independently. Unlike Batch Normalization, it does not depend on other samples in the mini-batch or require running statistics. Therefore, it is well suited to variable-length sequences, small-batch inference, and autoregressive models.*

### Pre-LN 与 Post-LN

两者都使用 LayerNorm，区别是它相对残差相加的位置。原始 Transformer 使用 Post-LN；许多现代 Transformer 使用 Pre-LN。

| 结构 | 公式 | 直观计算顺序 |
| --- | --- | --- |
| Post-LN | <code>y = LN(x + F(x))</code> | 子层计算 → 残差相加 → LN |
| Pre-LN | <code>y = x + F(LN(x))</code> | LN → 子层计算 → 加回未归一化的残差 |

<code>F</code> 可以是 Multi-head Attention 或 FFN。Pre-LN 的残差 Shortcut 本身不经过该子层的 LayerNorm。其输入 Jacobian 为 <code>J_y = I + J_F J_LN</code>，保留直接恒等项 <code>I</code>；Post-LN 为 <code>J_y = J_LN(I+J_F)</code>，梯度仍需经过外部的 LN Jacobian。因此 Pre-LN 在许多深层 Transformer 中更有利于梯度传播和优化稳定性，但这不表示 Post-LN 必然更差。

英文简答：*Pre-LN places Layer Normalization before the attention or FFN sublayer, leaving the residual path unchanged. This provides a more direct gradient path and improves optimization stability in deep Transformers.*

### CNN 中的四种 Normalization

对 CNN 张量 <code>X ∈ ℝ^(N×C×H×W)</code>，四种常见方法的统计范围不同：

| 方法 | 每组统计范围 | 每组元素数 | Training / Eval 统计量 |
| --- | --- | --- | --- |
| BatchNorm | 同通道跨 <code>N,H,W</code> | <code>NHW</code> | 当前 Batch / Running Statistics |
| LayerNorm | 单样本的指定维度；若指定全部非 Batch 维度则为 <code>C,H,W</code> | <code>CHW</code> | 当前输入 / 当前输入 |
| InstanceNorm | 单样本、单通道的 <code>H,W</code> | <code>HW</code> | 当前实例 / 当前实例（默认） |
| GroupNorm | 单样本内一组通道及 <code>H,W</code> | <code>(C/G)HW</code> | 当前分组 / 当前分组 |

<code>G</code> 是 Group Number。CNN 的 LN 可按指定的 <code>normalized_shape</code> 选择 <code>C,H,W</code>；Transformer 通常只选 <code>D</code>，因此 LayerNorm 的准确范围由配置决定。InstanceNorm 可显式启用运行统计量，但默认不跟踪；GroupNorm 在训练和推理时都使用当前输入的统计量。

### 补充：现代 LLM 中的 RMSNorm

LayerNorm 会减去均值并除以标准差；RMSNorm 不做均值中心化，只按均方根缩放：

<code>RMS(x)=√((1/D)Σ_i x_i²+ε)</code>

<code>y_i = γ_i x_i / RMS(x)</code>

标准 RMSNorm 有可学习缩放 <code>γ</code>，通常没有可学习平移 <code>β</code>，也没有 Running Statistics。它保留特征尺度归一化作用而省去均值中心化；作为现代 Transformer 补充，考试优先级低于 BN、LN 和 Pre-LN / Post-LN。

### Normalization 的反向传播骨架

将一组共同归一化的 <code>M</code> 个元素记作：

<code>μ=(1/M)Σ_i x_i</code>，<code>s=√(v+ε)</code>，<code>x̂_i=(x_i−μ)/s</code>，<code>y_i=γ_i x̂_i+β_i</code>

给定上游梯度 <code>g_i=∂L/∂y_i</code>，令 <code>q_i=γ_i g_i</code>，则：

<code>dv = −(1/(2s³)) Σ_i q_i(x_i−μ)</code>

<code>dμ = −(1/s) Σ_i q_i</code>

<code>dx_i = q_i/s + (2/M)(x_i−μ)dv + dμ/M</code>

BN 和 LN 的求导骨架相同，差别在于 <code>M</code> 和求和范围。BN 的统计组会耦合同组元素的梯度；Transformer LN 只耦合同一 Token 内的隐藏特征，不通过归一化本身耦合不同 Token。若题目指定 Eval 态 BN 且把 Running Statistics 视为固定常数，则：

<code>∂L/∂x_i = γ_i g_i / √(v_run+ε)</code>

此时均值、方差没有来自当前输入的梯度路径。

## GPU 线程、Triton mask 与 online softmax

### Warp、分歧执行和 block 大小

老师先问一个记忆题：一个 NVIDIA warp 通常由 **32 个线程**组成。若同一 warp 内线程进入不同条件分支，硬件会用执行 mask 分别执行分支路径；分支不同会降低该 warp 的并行效率。

老师接着强调全局索引是 Quiz 2 的重点，口头明确说应该出现在 quiz。CUDA 的一维全局索引为：

~~~cpp
int idx = blockIdx.x * blockDim.x + threadIdx.x;
~~~

Triton 的对应思路是取得当前 program instance 的 ID，再加上 block 内的 offsets：

~~~python
pid = tl.program_id(axis=0)
offsets = pid * BLOCK_SIZE + tl.arange(0, BLOCK_SIZE)
~~~

老师用 100 个线程解释为何常选 32 的倍数：100 个线程需要 4 个 warp，共有 128 个线程槽，最后一个 warp 只有 4 个有效线程，另有 28 个槽位没有工作。这是线程槽位利用率的例子，不等于完整 GPU occupancy 指标。

![Revision PPT 第 92 页：CUDA kernel 里的 block / thread 全局索引，以及 grid、block 的分工](/blog/2026/11-26/revision-slide-92.png)

### Triton 的 mask 与三个代码部分

老师说 Triton 在加载和存储向量时要使用显式 mask，因为元素总数可能不能整除 block size；不做边界判断会读写越界。代码骨架由三部分组成：index calculation、mask、actual computation。老师还专门提醒函数需要 <code>@triton.jit</code> decorator，并熟悉 <code>tl.load</code>、offset 与 <code>tl.store</code>。

下面是按课上讲解重建的向量加法骨架：

~~~python
@triton.jit
def vector_add_kernel(x_ptr, y_ptr, out_ptr,
                      n_elements,
                      BLOCK_SIZE: tl.constexpr):
    pid = tl.program_id(axis=0)
    offsets = pid * BLOCK_SIZE + tl.arange(0, BLOCK_SIZE)
    mask = offsets < n_elements

    x = tl.load(x_ptr + offsets, mask=mask, other=0)
    y = tl.load(y_ptr + offsets, mask=mask, other=0)
    tl.store(out_ptr + offsets, x + y, mask=mask)
~~~

PyCUDA 的同类题目要写出 <code>blockIdx</code>、<code>blockDim</code>、<code>threadIdx</code> 得到全局索引，用 <code>if (idx &lt; n)</code> 作边界保护，再完成元素运算。考试更可能要求补代码、补注释或填数字；录音没有说要从空白处完整写出一整套程序。

### FlashAttention：分块时怎样维持全局 softmax

老师问 online softmax 如何处理 attention 的分块计算。每处理一块 K/V，不必把完整 N×N attention score matrix 放到 global memory；算法维护 running maximum 和归一化和，并在新的 block 到来时对旧结果重新缩放。

对当前 block 的 scores <code>s_j</code>，可用以下状态更新描述：

~~~text
m_new = max(m_old, max_j s_j)
l_new = exp(m_old - m_new) * l_old
        + Σ_j exp(s_j - m_new)
o_new = exp(m_old - m_new) * o_old
        + Σ_j exp(s_j - m_new) * v_j
output = o_new / l_new
~~~

<code>m</code> 是运行最大值，<code>l</code> 是归一化分母，<code>o</code> 是加权 value 的累积量。每次更新都用新的最大值统一 rescale，最终结果与完整 softmax attention 的计算目标一致。不能直接把每块各自做完的 softmax 结果相加，因为每块有各自的局部归一化分母。

![Revision PPT 第 96 页：Attention 的 Q、K、V、score、softmax 与输出的分块内存示意](/blog/2026/11-26/revision-slide-96.png)

*课件用一个输出 token 的计算展示每个 block 需要读取和写入哪些中间量。Course Project 2 会把 tiled computation、online softmax 和 GPU execution behavior 放在一起实现。*

## 因果注意力、部署与代码题结构

### Causal attention 只看当前和过去

自回归 next-token prediction 使用 causal / masked self-attention。预测位置 <code>t</code> 时只能利用 <code>t</code> 及之前的 token，未来位置的 attention score 会被 mask。Revision PPT 第 70 页用矩阵显示允许与屏蔽的位置：每一行不能访问其右侧的未来 token。

![Revision PPT 第 70 页：因果 mask 屏蔽当前位置之后的 token](/blog/2026/11-26/revision-slide-70.png)

### 部署复习：Operation Fusion、Quantization 和 ONNX

Revision PPT 第 72–79 页把模型优化与部署分成几步：图级优化、量化、低精度硬件计算，以及用 ONNX / TFLite 这类较高层表示保存模型。下面按课件内容展开。

#### Basic graph optimizations：融合与删除

**Operation fusion（算子融合）**把若干可连续执行的运算合成一个计算单元。课件举的例子是融合 Linear 与 LayerNorm；融合后可以减少中间结果写入、读回和单独 kernel 的启动开销。前提是融合后的运算保持原有计算语义，且目标硬件 / runtime 支持该融合。

**Unused operation deletion（删除无用运算）**移除对推理结果没有作用的图节点。课件以 Dropout 为例：模型进入 inference / eval 模式后，Dropout 不再随机置零，推理图中的相应节点可被优化掉。这个规则针对推理图；训练时的 Dropout 仍承担正则化作用，不能当作无用运算直接删除。

ONNX Runtime 把常量折叠、冗余节点删除和节点融合等列为图优化；具体可用的融合随优化级别、图结构和执行后端而变化。[ONNX Runtime Graph Optimizations](https://onnxruntime.ai/docs/performance/model-optimizations/graph-optimizations.html)

#### Quantization：把浮点值映射为 int8

量化用较低位宽整数近似表示浮点值，可减小权重 / 激活的存储量与传输量，并让支持整数运算的硬件执行低精度计算。课件给出两种映射写法：

<code>x_int8 = round_clip(s x)</code>

<code>x_int8 = round_clip(s x + z)</code>

这里 <code>s</code> 是缩放系数，<code>z</code> 是 affine 映射中的偏移 / zero-point。<code>round_clip(u)</code> 表示先取整，再裁剪到 int8 可表示范围 <code>[−128,127]</code>。量化会产生舍入误差；若值超出表示范围，裁剪也会带来误差。因此选择 scale、偏移和裁剪范围会影响精度。不同资料可能把 scale 定义为“乘数”或“除数”，答题时沿用题目给出的公式约定。

#### Post-training quantization：用校准样本选范围

Post-training quantization（PTQ）在浮点模型训练完成后进行，不通过量化感知训练重新更新模型参数。要把连续浮点范围映射到有限 int8 格点，需要从校准样本估计量化范围。课件列出两类基本思路：

1. **Simple min & max：**在若干代表性样本上统计观测到的最小值和最大值，再据此选量化范围与 scale。若样本出现极端 outlier，范围会被拉宽，大多数常见值只能使用较少的量化格点。
2. **Minimize L2 loss：**尝试不同量化范围 / 参数，比较原浮点值与量化再还原值的平方误差，并选择使总 L2 误差较小的设置。概念上可写作 <code>min Σ_i (x_i − x̂_i)²</code>，其中 <code>x̂_i</code> 是量化后再映射回浮点范围的近似值。

校准数据应能代表模型实际推理时遇到的输入；PTQ 的目标是在降低表示精度、减少模型开销的同时，尽量控制量化噪声对任务表现的影响。课件所引资料为 [A White Paper on Neural Network Quantization (2021)](https://arxiv.org/abs/2106.08295)。

#### Quantized MAC：int8 相乘、int32 累加

课件展示的一种常见硬件计算路径是：输入和权重先表示为 int8；每次乘法产生乘积后，在 int32 accumulator 中累加；完成一组乘加后，再把结果重新量化为 int8 输出。

~~~text
int8 input × int8 weight
        ↓ multiply-accumulate
int32 accumulator
        ↓ requantize / round / clip
int8 output
~~~

点积是许多乘积的累加，单个中间乘积和最终总和的范围不同；使用更宽的 int32 累加器可容纳累加结果，之后再按输出 scale 转回 int8。考试记住数据类型的流向：**输入 / 权重 int8，累加 int32，输出量化回 int8。**

#### ONNX / TFLite：以计算图保存模型

另一种模型部署表示方式是记录模型各层及其连接，而不是只保存某个框架里的 Python 对象。ONNX 或 TFLite 等格式用图节点描述运算，并记录节点间的张量连接、模型参数、输入和输出，使模型能在不同工具链或 runtime 中读取。

课件给出的 PyTorch 模型：

~~~python
model = nn.Sequential(
    nn.Conv2d(3, 4, 3, padding=1),
    nn.ReLU(),
    nn.Conv2d(4, 1, 3, padding=1),
)
~~~

转换成 ONNX 计算图后，可直观理解为按数据流相连的 **Conv → ReLU → Conv** 节点，以及对应的权重 / bias initializer、输入与输出。保存或导出文件只是一步；部署前还要用目标 runtime 加载，并在相同输入上对照原框架输出，检查数值差异是否处于可接受容差内。

这与课程项目里的 ONNX 要求相连：ONNX 提供跨框架的模型表示，ONNX Runtime 等执行环境负责加载和运行；验证的重点是转换后的数值输出与 PyTorch 模型一致，而非 ONNX 文件是否成功生成。课件另提到 **Data augmentation 应依任务选择**，这里不展开。
### CUDA / Triton coding quiz 的准备方式

老师把 kernel 写作概括为三段，并说要记住：

1. 计算 index。
2. 检查边界 / 建立 mask。
3. 执行实际运算并写回。

转写重建的 PyCUDA 示例：

~~~cpp
__global__ void vector_add(float *a, float *b, float *c, int n) {
    int idx = blockIdx.x * blockDim.x + threadIdx.x;
    if (idx < n) {
        c[idx] = a[idx] + b[idx];
    }
}
~~~

Triton 题要认得 <code>@triton.jit</code>、<code>tl.program_id</code>、<code>tl.arange</code>、<code>tl.load</code>、mask 和 <code>tl.store</code>。在实际答题时，先辨认张量长度、block size、program / block ID，再推每个元素的 offset 和有效范围。三段代码模板适合补齐缺失的 index、mask、load/store 或注释。

### FlashAttention 完整代码不属于 Quiz 2 编程题线索

老师表示 FlashAttention 的 coding 不需要准备太多，Quiz 2 中更可能以 MCQ 检查概念讲 Course Project 时又说明 FlashAttention coding 已放入 Project 2。正式范围仍然写着所有 Lecture 和 Assignment，所以 tiling、online softmax、memory traffic 等概念仍值得复习。

## Quiz 2 的正式结构与口头提示

### PPT 明确确认的部分

Revision PPT 第 98 页给出的信息如下：

| 项目 | 正式说明 |
| --- | --- |
| 时间 | 上课开始时，19:15–20:15 |
| 时长 | 60 分钟 |
| 范围 | 全部 Lecture 与 Assignment materials，排除四张 poster 的新增内容 |
| 选择题 | 16 题，共 24 分，每题 1.5 分 |
| 其他题目 | 共 26 分：代码填空、注释填空和数字表格填空 |

因此大题要练的是读代码、补关键 API / 索引 / mask、写简短代码注释，以及跟着代码算出表格数字。老师说考前可提前 15 分钟到场，这属于录音中的安排提醒。

### 录音中恢复出的题号线索

老师表示 Q1 的 16 道 MCQ 前 8 题是 AI Ethics。伦理题会把课堂 overhead camera 点名的情境换掉，再要求分别按 EU AI Act 与香港政府框架判断风险。具体新情景无法从录音还原；香港政府框架的分类方法和旧题课程答案见后文。

余下 8 道 technical MCQ 来自最近两次 UReply，老师可能改写题干或保留选项再换问法。录音高可信度地把 Q3、Q4、Q5 依次对应为 ONNX、PyCUDA、Triton，并说它们分值高于另外两题。PPT 没有公布题号映射，因此这是录音复原，不是正式题单。

Q2 和 Q6 被老师描述为概念题，难度相对低，但要会读基础 Python。老师没有透露具体内容；录音后段题号有不一致，不能据此猜定题目。

### 复习优先级与不确定项

我会先复习 AI Ethics 的风险分类判断与课堂案例；然后熟练 ONNX 导出 / 验证，以及 PyCUDA、Triton 的 index、边界保护、load/store 模板；再复习两周 UReply 的题干变化。Einstein summation 和复杂 stride 计算可适当降低优先级，仍看懂基本概念。FlashAttention 完整 kernel 的实现属于 Project 2；Quiz 2 更应掌握分块、online softmax 与显存读写之间的关系。

## 两个 Course Project 的要求

两个项目都要完成。Project Instructions 第 2 页将它们的项目内权重定为 Project 1 的 70% 与 Project 2 的 30%；这不是整门课成绩中的百分比。正式截止日期是 2026 年 12 月 24 日星期四，通过 Blackboard 提交。

官方要求的文件为两个运行完成的 Colab Notebook、两份 Notebook PDF，以及 Project 1 的数据集 ZIP。老师在录音中提醒在两个项目中写上姓名、学号、项目标题，并补齐 docstrings、代码注释、运行结果和文字说明；Project 2 的四个函数还要补 Type Annotations。

### Project 1：繁体汉字逐字分类

任务是用分配的 CNN 识别一句话中的 12 个繁体字，每张图对应单个字符。我的学号末位为 8、倒数第二位为 4，Project Instructions 第 4 页分配结果是：

- 句子：交叉驗證全面評估模型效能
- 模型：MobileNet V3(L)，即 MobileNetV3-Large
- 类别数：12 个字符，按下面顺序映射成 label 1–12

| Label | 字符 | Label | 字符 | Label | 字符 |
| ---: | :---: | ---: | :---: | ---: | :---: |
| 1 | 交 | 2 | 叉 | 3 | 驗 |
| 4 | 證 | 5 | 全 | 6 | 面 |
| 7 | 評 | 8 | 估 | 9 | 模 |
| 10 | 型 | 11 | 效 | 12 | 能 |

图像中必须保留繁体的「驗、證、評」。分类器的最后输出维度要是 12；如果使用 ImageNet 预训练 MobileNetV3-Large，需要替换最终分类层。UReply 的预训练 CNN 题也在考这一结构修改。

Project Instructions 第 3 页要求为每个字准备至少 10 张图片，并为测试留图；老师口头解释为每类至少 9 张训练图与 1 张测试图。PPT 第 3 页原文写 “at least 10 images for one word”，我按录音里逐字的说明整理。教师允许用 AI 工具生成、自己手写拍照、扫描或使用网上资源。

Project Instructions 第 5 页要求解释项目、展示运行结果、训练并测试、评价指标、保存模型并用 ONNX 验证。第 6 页建议争取至少 95% test accuracy。老师说不会横向比较不同学生的不同指定模型表现，也不要求单独提交训练好的权重文件；他可能会在 Colab 中重新运行 Notebook。因此数据组织、实验过程、可复现结果和解释都需要留在 Notebook 里。

### 数据集与 Notebook 的实施计划

以下是从 Project 分析稿里抽出的建议，不是 Project PDF 逐项规定的硬要求。项目至少要求每类 10 张；若只用 1 张测试样本，结果容易受单张样本影响。我计划做得多一些，例如每类 100 张，再按 80/10/10 划分训练、验证、测试。划分后只对训练部分做增强，避免同一底图的旋转或平移版本同时出现在训练集和测试集。

官方示例按 <code>train/1/</code> 至 <code>train/12/</code> 分类别。Notebook 应记录类别映射、数据来源与数量、预处理、数据拆分和随机种子。一个清晰的实验报告顺序可以是：任务与类别、环境、数据准备、预处理、MobileNetV3-Large 修改、训练、测试指标、错误分析、ONNX 导出和验证、结论。Precision、Recall、F1、混淆矩阵能解释哪些字符容易混淆；这些属于提高分析质量的安排，不是 PDF 列出的全部必交评分项。

我会保留从训练到 ONNX Runtime 的验证步骤，并比较 PyTorch 与 ONNX 输出是否一致。提交时不另交 <code>.pt</code> / <code>.pth</code> 权重文件，按官方要求提交 Notebook、PDF 和数据 ZIP。

一个便于程序读取的最小目录可以按类别编号组织：

~~~text
dataset.zip
└── train/
    ├── 1/
    │   ├── IMG_1_1.png
    │   └── ...
    ├── 2/
    │   └── ...
    └── 12/
        └── ...
~~~

任务书以 train/1 到 train/12 展示数据结构，未要求一定另建 test 目录。只要 Notebook 中使用固定且可说明的方式留出 test 数据，就能记录实验如何复现；若自行拆出 train、validation、test 目录，也要同步说明它们与原始数据的对应关系。

预训练模型的最后一层要按 12 个类别替换。下面是 MobileNetV3-Large 常见写法示例，使用官方预训练权重；如果不采用预训练，则把 weights 设为 None。是否微调全部层或冻结部分层是自己的实验选择，课程文件没有限定具体训练策略。

~~~python
import torch.nn as nn
from torchvision.models import (
    mobilenet_v3_large,
    MobileNet_V3_Large_Weights,
)

model = mobilenet_v3_large(
    weights=MobileNet_V3_Large_Weights.DEFAULT
)
model.classifier[-1] = nn.Linear(
    model.classifier[-1].in_features, 12
)
~~~

Notebook 章节可以采用小型实验报告结构：1）任务目标与个人分配；2）运行环境；3）数据来源和样本统计；4）预处理与数据切分；5）模型结构及分类头修改；6）训练配置与 loss 变化；7）test 指标；8）错误分析；9）ONNX 导出；10）ONNX Runtime 与 PyTorch 对照；11）实验结论。这是项目分析稿提出的组织建议，任务书没有要求每一节必须使用这些标题。

### Project 2：Triton FlashAttention pipeline

Project Instructions 第 7 页要求展示对 tiled computation、online softmax、GPU execution behavior 的理解；第 8 页明确要求自己实现 FlashAttention 相关操作。不能只调用现成的 <code>scaled_dot_product_attention()</code> 或 flash-attn 库来代替实现。四个函数原型为：

~~~python
def generate_inputs(batch_size, num_heads, seq_len, head_dim,
                    device="cuda", dtype=torch.float16):
    ...

def standard_attention(Q, K, V):
    ...

def flash_attention(Q, K, V, block_size):
    ...

def benchmark_attention(seq_lengths, block_sizes):
    ...
~~~

任务包含生成随机 Q/K/V、实现 standard attention、实现 Triton FlashAttention，并在不同张量维度、序列长度和 block size 下比较运行时间。课程录音还要求写类型注解、docstrings、注释和运行结果。Standard Attention 会显式形成 N×N score / probability 矩阵；FlashAttention 逐块处理 K/V，用 online softmax 累积结果，减少完整矩阵物化和 global-memory traffic。

自己的测试计划可以先固定 batch、head 数与 head dimension，再扫描序列长度和 block size；先对比数值正确性，再比较运行时间，避免只展示更快却算错的 kernel。Project PDF 没有规定具体测试参数，也没有要求 peak memory comparison；这些可以作为补充实验。预算上建议做少量有代表性的配置，而非所有参数的笛卡尔积。

项目整理稿中的一组候选配置是 batch size 取 1 或 4、head 数取 8、head dimension 取 64 或 128、sequence length 取 128、256、512、1024、2048、4096，block size 取 16、32、64、128，dtype 使用 FP16。它们是实验建议，不是老师规定的固定数字；初次测试可以固定 batch / heads / head dimension，只比较 sequence length 与 block size，确认 kernel 正确后再扩展。

标准 attention 中一个 FP16 score matrix 的理论存储量是 <code>B × H × N² × 2 bytes</code>，这只计算一份矩阵，不含 Q/K/V、softmax 缓冲和其他 workspace。以 B=1、H=8 为例：

| Sequence length N | 单个 FP16 score matrix |
| ---: | ---: |
| 512 | 4 MiB |
| 1,024 | 16 MiB |
| 2,048 | 64 MiB |
| 4,096 | 256 MiB |
| 8,192 | 1,024 MiB |

这个平方增长说明长序列下中间矩阵会迅速变大。报告时先检查 Triton 输出与 standard attention 在合理浮点误差范围内接近，再测 runtime；若额外给 peak GPU memory，应标明它是补充测量。计时前做 warm-up、同步 CUDA、重复测量并报告统计量，是保证比较可读的实验做法，任务书没有指定这套具体测量协议。

## Assignment 1–5 的计分实现代码

### Assignment 1：矩阵运算与双线性插值

#### Q1.1 Pairwise dot product：三重循环版

```python
#@title Q1.1. pairwise_dot_forloop

def pairwise_dot_forloop(
    x: torch.Tensor,
    y: torch.Tensor
) -> Optional[torch.Tensor]:
  """
  Compute all pairwise dot products using exactly two nested Python loops.

  Args:
    x: 2D tensor with shape (m, k).
    y: 2D tensor with shape (n, k).

  Returns:
    A tensor with shape (m, n), or None for invalid input shapes.
  """
  #### Your code goes here
  # x:[m,k], y:[n,k]。输出 z[i,j] 是 x 的第 i 行与 y 的第 j 行的点积。
  if x.ndim != 2 or y.ndim != 2:
    return None
  # 两个向量长度必须相同，才能沿 k 维逐元素相乘并求和。
  if x.shape[1] != y.shape[1]:
    return None
  m = x.shape[0]
  n = y.shape[0]
  # 用 x.new_zeros 继承 x 的 dtype 和 device，结果矩阵形状为 [m,n]。
  z = x.new_zeros(m, n)
  # 两层循环枚举所有 (i,j) 配对；点积内部由 torch.sum 沿 k 维完成。
  for i in range(m):
    for j in range(n):
      z[i, j] = torch.sum(x[i] * y[j])
  return z
```

#### Q1.2 Pairwise dot product：张量广播版

```python
#@title Q1.2. pairwise_dot_nofor

def pairwise_dot_nofor(
    x: torch.Tensor,
    y: torch.Tensor
) -> Optional[torch.Tensor]:
  """
  Compute all pairwise dot products without Python loops.

  Args:
    x: 2D tensor with shape (m, k).
    y: 2D tensor with shape (n, k).

  Returns:
    A tensor with shape (m, n), or None for invalid input shapes.
  """
  #### Your code goes here
  # 与循环版相同，先验证输入最后一维 k 能对齐。
  if x.ndim != 2 or y.ndim != 2:
    return None
  if x.shape[1] != y.shape[1]:
    return None
  # 插入 singleton 维：a:[m,1,k]，b:[1,n,k]。
  # 广播后逐元素乘积 c:[m,n,k]，其中每个 (i,j,:) 是一对向量的逐项乘积。
  a = x.unsqueeze(1)
  b = y.unsqueeze(0)
  c = a * b
  # 沿最后的 k 维求和，得到所有配对点积 z:[m,n]。
  z = c.sum(dim=-1)
  return z
```

#### Q1.3 Pairwise dot product：einsum 版

```python
#@title Q1.3. pairwise_dot_einsum

def pairwise_dot_einsum(
    x: torch.Tensor,
    y: torch.Tensor
) -> Optional[torch.Tensor]:
  """
  Compute all pairwise dot products using torch.einsum.

  Args:
    x: 2D tensor with shape (m, k).
    y: 2D tensor with shape (n, k).

  Returns:
    A tensor with shape (m, n), or None for invalid input shapes.
  """
  #### Your code goes here
  # einsum 中 i/k 对应 x 的行/特征，j/k 对应 y 的行/特征；
  # 共享的 k 被求和，保留 i,j，因此输出为 [m,n]。
  if x.ndim != 2 or y.ndim != 2:
    return None
  if x.shape[1] != y.shape[1]:
    return None
  z = torch.einsum("ik, jk -> ij", x, y)
  return z
```

#### Q2.1 Bilinear interpolation：向量化版

```python
#@title Q2.1. interp2d_nofor

def interp2d_nofor(
    v: torch.Tensor,
    x_ref_list: torch.Tensor,
    y_ref_list: torch.Tensor,
) -> Optional[torch.Tensor]:
  """
  Bilinear interpolation at normalized coordinates, without Python loops.

  Args:
    v: 2D value grid with shape (h, w).
    x_ref_list: 1D tensor of normalized x coordinates in [0, 1].
    y_ref_list: 1D tensor of normalized y coordinates in [0, 1].

  Returns:
    1D tensor of interpolated values, or None for invalid inputs.
  """
  #### Your code goes here

  # 批量输入检查：每个查询点由同一位置的 x_ref、y_ref 组成。
  if (not isinstance(v, torch.Tensor) or not isinstance(x_ref_list, torch.Tensor) or
      not isinstance(y_ref_list, torch.Tensor)):
    return None
  if v.ndim != 2 or x_ref_list.ndim != 1 or y_ref_list.ndim != 1:
    return None
  if x_ref_list.shape[0] != y_ref_list.shape[0] or v.shape[0] == 0 or v.shape[1] == 0:
    return None
  if (torch.any(x_ref_list < 0) or torch.any(x_ref_list > 1) or
      torch.any(y_ref_list < 0) or torch.any(y_ref_list > 1)):
    return None
  h, w = v.shape

  # 插值需要浮点运算；整数网格先转成 float32，浮点网格保留原 dtype。
  out_dtype = v.dtype if v.is_floating_point() else torch.float32
  vv = v.to(out_dtype)

  # 将 [0,1] 归一化坐标映射到像素坐标范围 [0,w-1] / [0,h-1]。
  x_grid = x_ref_list * (w-1)
  y_grid = y_ref_list * (h-1)
  
  # 左上邻点取 floor；右下邻点取下一格，并 clamp 以处理最右/最下边界。
  x1 = torch.floor(x_grid).long()
  y1 = torch.floor(y_grid).long()
  x2 = torch.clamp(x1+1, max=w-1)
  y2 = torch.clamp(y1+1, max=h-1)

  # wx/wy 是查询点在相邻像素之间的分数距离，用作线性插值权重。
  wx = x_grid - x1
  wy = y_grid - y1
  
  # 四个角点值按 (y,x) 索引；高级索引逐个查询点取对应像素。
  f11 = vv[y1, x1]
  f12 = vv[y1,x2]
  f21 = vv[y2,x1]
  f22 = vv[y2,x2]

  # 双线性插值：四角权重相乘后加权求和；四个权重之和为 1。
  value = f11*(1-wx)*(1-wy)+f12*wx*(1-wy)+f21*(1-wx)*wy+f22*wx*wy

  return value
```

### Assignment 2：精度、数据检查与基础训练

#### A.1 CPU 矩阵与存储量（1%）

```python
# Example: a is given. Create b and c in the same spirit.
# a 将 1..24 按行放入 [4,6]；reshape 不改变元素个数。
a = torch.reshape(torch.linspace(1, 24, 24), (4, 6))

# b 含 4096 个数，先转 FP16 再重排为 [16,32,8]。
b = torch.arange(1, 4097, dtype=torch.float32)
b = b.to(torch.float16).reshape(16, 32, 8)
# 基本切片得到 [16,16,8] 的 view，通常与 b 共用底层存储。
c = b[:, :16, :]
```

#### A.1 CPU 张量存储字节数（1%）

```python
# numel 是逻辑元素数，element_size 是每个元素占用的字节数。
a_mem_cost = a.numel() * a.element_size()
b_mem_cost = b.numel() * b.element_size()
c_mem_cost = c.numel() * c.element_size()

print(f'Tensor a consumes {a_mem_cost} bytes')
print(f'Tensor b consumes {b_mem_cost} bytes')
print(f'Tensor c consumes {c_mem_cost} bytes')
```

#### A.2 GPU 矩阵与切片（1%）

```python
d = torch.arange(
    1, 4097, dtype=torch.float32, device='cuda'
).to(torch.float16).reshape(16, 32, 8)
# d 的 shape=[16,32,8]、dtype=FP16；创建它时会在 CUDA device 上分配 storage。
e = d[:, :16, :]
```

#### A.2 GPU 张量逻辑大小与显存统计（1%）

```python
# 这里先算逻辑张量大小；view 的逻辑字节数不等于新增分配的显存。
d_mem_cost = d.numel() * d.element_size()
e_mem_cost = e.numel() * e.element_size()

# empty_cache 释放缓存分配器中未使用的块，不会释放仍被 d/e 引用的 storage。
torch.cuda.empty_cache()
mem_cost_using_memory_allocated = torch.cuda.memory_allocated()

print(f'Tensor d consumes {d_mem_cost} bytes')
print(f'Tensor e consumes {e_mem_cost} bytes')
print(
    f'PyTorch currently reports '
    f'{mem_cost_using_memory_allocated} allocated GPU bytes.'
)
print(
    f'The logical sizes sum to {d_mem_cost + e_mem_cost} bytes, '
    f'but e is a view of d and shares its storage, so e does not '
    f'allocate another {e_mem_cost} bytes. The measurement can also '
    f'include other live tensors or allocator effects.'
)
```

#### A.3 浮点求和（1%）

```python
# 显式以 FP32 表示再求和，便于和低精度累加结果比较。
a_f32_sum = torch.sum(a.to(torch.float32))

print(f'summation of the array using float32 is {a_f32_sum}, '
      f'this is different from float64 result (a_gt)')

# 注意：当前 a 来源于 linspace，默认仍是 FP32；若要测 FP16，需显式先转 dtype。
a_f16_sum = torch.sum(a)

print(f'summation of the array using float16 is {a_f16_sum}, '
      f'this is different from float64 result (a_gt)')
```

#### A.4 直接计算与数值稳定 Softmax（2%）

```python
def cal_simple_softmax(x: torch.Tensor) -> torch.Tensor:
  """
  Args:
      x (torch.Tensor): The input tensor for which to compute the Softmax.

  Returns:
      torch.Tensor: the Softmax results.
  """
  # 直接按 softmax 定义计算；大正数可能令 exp 溢出。
  exp_x = torch.exp(x)
  sum_exp_x = torch.sum(exp_x)
  softmax_x = exp_x / sum_exp_x
  return softmax_x
```

#### A.4 稳定 Softmax（2%）

```python
def cal_precise_softmax(x: torch.Tensor) -> torch.Tensor:
  """
  Args:
      x (torch.Tensor): The input tensor for which to compute the Softmax.
  Returns:
      torch.Tensor: the Softmax results.
  """
  # softmax(x) = softmax(x-c)；取最大值作 c 不改变结果并降低指数范围。
  x_max = torch.max(x)
  x_stable = x - x_max
  exp_x = torch.exp(x_stable)
  sum_exp_x = torch.sum(exp_x)
  softmax_x = exp_x / sum_exp_x
  return softmax_x
```

#### B.1 查看样本标签与图像（1%）

```python
###################
# Your code goes here, how to extract first 10 samples?
###################
# 前十个标签通常是类别索引，而非类别名称。
sample_labels = train_labels[:10]
print(f'Here are the labels for the first 10 samples: '
      f'{sample_labels}')
print('Each number is an index to the class names')
print('So the actual class names of these 10 samples should be:')
print([class_names[i] for i in sample_labels.tolist()])
```

#### B.1 计算统计量并可视化样本（1%）

```python
###################
# Your code goes here, what are the var names?
###################
mean_train = train_data.mean().item()
std_train = train_data.std().item()

for i in range(6):
  plt.subplot(2, 3, i + 1)
  # 每格展示一张图；类别索引通过 class_names 映射为可读名称。
  im = train_data[i]     # Load the i-th training image
  label = class_names[train_labels[i].item()]  # Load the i-th training label
  plt.imshow(im, cmap='gray', vmin=0.0, vmax=1.0)
  plt.title(label)
plt.tight_layout()
plt.show()
```

#### B.2 训练集均值与标准差（1%）

```python
###################
# Your code goes here, what are the var names and methods?
###################

# .item() 将单元素 Tensor 转成 Python 数值，便于打印与记录。
mean_train = train_data.mean().item()
std_train = train_data.std().item()
print(f'mean = {mean_train}, std = {std_train}')
```

#### B.3 两层 MLP 网络（1%）

```python
class MLPNetwork(nn.Module):
  def __init__(self) -> None:
    """Initialize the MLP layers."""
    super().__init__()
    # [B,1,28,28] 展平为 [B,784]，把空间像素作为全连接层特征。
    self.flatten = nn.Flatten()
    # Define a MLP model here
    self.mlp = nn.Sequential(
      ###################
      # Your code goes here
      ###################
      # 第一层：每张图的 784 个像素映射到 128 维隐藏表示。
      nn.Linear(784, 128),
      nn.ReLU(),
      # 输出 10 个类别 logits；交叉熵接 logits，不在模型末端加 softmax。
      nn.Linear(128, 10),
    )

  def forward(self, x: torch.Tensor) -> torch.Tensor:
    """Compute class logits for a batch of images."""
    # 输入 [B,1,28,28] -> [B,784] -> [B,10] logits。
    x = self.flatten(x)
    logits = self.mlp(x)
    return logits

model = MLPNetwork().to(device)
print('==== This is the model we created ====')
print(model)
```

### Assignment 3：手写反向传播与残差网络

#### A.1 MUL 反向传播

```python
#@title CustomizedMul

class CustomizedMul(CustomizedLayer):
  def __init__(self):
    pass

  def set_params(self, param_dict: Dict[str, np.ndarray]) -> None:
    pass

  def forward(self, inputs: List[np.ndarray]) -> np.ndarray:
    x, y = inputs
    # 前向逐元素相乘：每个输出位置 o=x*y。
    return x * y

  def input_gradients(
    self,
    inputs: List[np.ndarray],
    outputs: np.ndarray,
    output_gradient: np.ndarray
  ) -> Union[np.ndarray, List[np.ndarray]]:
    #####################
    # Your code goes here
    #####################
    # 链式法则：若 o=x*y，则 dJ/dx=(dJ/do)*y，dJ/dy=(dJ/do)*x。
    # 运算逐元素进行，因此两个输入梯度与对应输入 shape 相同。
    x, y = inputs
    grad_x = output_gradient * y
    grad_y = output_gradient * x
    return [grad_x, grad_y]


  def param_gradients(
      self,
      inputs: List[np.ndarray],
      outputs: np.ndarray,
      output_gradient: np.ndarray
  ) -> Dict[str, np.ndarray]:
    return {}
```

#### A.2 ReLU(x * y) 反向传播

```python
#@title CustomizedMulReLU

class CustomizedMulReLU(CustomizedLayer):
  def __init__(self):
    pass

  def set_params(self, param_dict: Dict[str, np.ndarray]) -> None:
    pass

  def forward(self, inputs: List[np.ndarray]) -> np.ndarray:
    x, y = inputs
    # f(x,y)=ReLU(x*y)；后向门控条件由乘积 x*y 是否大于 0 决定。
    return np.maximum(x * y, 0)

  def input_gradients(
    self,
    inputs: List[np.ndarray],
    outputs: np.ndarray,
    output_gradient: np.ndarray
  ) -> Union[np.ndarray, List[np.ndarray]]:
    #####################
    # Your code goes here
    #####################
    # 先穿过 ReLU，再穿过乘法：上游梯度乘 1[x*y>0]，
    # 随后分别乘另一输入，得到对 x 与 y 的梯度。
    x, y = inputs
    grad_x = output_gradient * y * (x * y > 0)
    grad_y = output_gradient * x * (x * y > 0)
    return [grad_x, grad_y]

    
  def param_gradients(
      self,
      inputs: List[np.ndarray],
      outputs: np.ndarray,
      output_gradient: np.ndarray
  ) -> Dict[str, np.ndarray]:
    return {}
```

#### A.3 Linear + ReLU 反向传播

```python
#@title CustomizedLinearReLU

class CustomizedLinearReLU(CustomizedLayer):
  def __init__(self, in_features, out_features):
    self.in_features = in_features
    self.out_features = out_features
    # 权重按 [输出特征, 输入特征] 存储；每个输出特征有一个 bias。
    self.weight = np.zeros((out_features, in_features))
    self.bias = np.zeros(out_features)

  def set_params(self, param_dict: Dict[str, np.ndarray]):
    self.weight = param_dict['weight']
    self.bias = param_dict['bias']

  def forward(self, inputs: List[np.ndarray]) -> np.ndarray:
    #####################
    # Your code goes here
    #####################
    x = inputs[0]       # Get the input tensor
    # x:[B,I], W:[O,I]；x @ W.T 得 [B,O]，bias 沿 batch 维广播。
    z = x @ self.weight.T + self.bias
    return np.maximum(z, 0) # ReLU

  def input_gradients(
    self,
    inputs: List[np.ndarray],
    outputs: np.ndarray,
    output_gradient: np.ndarray
  ) -> Union[np.ndarray, List[np.ndarray]]:
    #####################
    # Your code goes here
    #####################
    # ReLU 反传：正区间导数为 1，非正区间为 0；outputs>0 等价于 z>0。
    grad_z = output_gradient * (outputs > 0)
    
    # grad_z:[B,O]，W:[O,I]，故 dJ/dx:[B,I]。
    grad_x = grad_z @ self.weight 
    
    return [grad_x]

  def param_gradients(
      self,
      inputs: List[np.ndarray],
      outputs: np.ndarray,
      output_gradient: np.ndarray
  ) -> Dict[str, np.ndarray]:
    #####################
    # Your code goes here
    #####################
    # 对参数求导也先把上游梯度穿过 ReLU 门控，得到 dJ/dz。
    grad_z = output_gradient * (outputs > 0)
    # W[o,i] 连接输入 i 与输出 o：dW=grad_z.T @ x，shape [O,I]。
    grad_weight = grad_z.T @ inputs[0]
    # bias 在 batch 内共享，因此对 batch 维求和，结果 shape [O]。
    grad_bias = np.sum(grad_z, axis=0)
    return {'weight': grad_weight,
            'bias': grad_bias}
```

#### A.4 多通道 Conv2d 反向传播

```python
#@title CustomizedConv2d

class CustomizedConv2d(CustomizedLayer):
  def __init__(self, in_channels, out_channels, kernel_size):
    if (kernel_size % 2 == 0):
      raise ValueError(f"Kernel size {kernel_size} must be odd")
    self.in_channels = in_channels
    self.out_channels = out_channels
    self.kernel_size = kernel_size
    self.weight = np.zeros((out_channels, in_channels, kernel_size, kernel_size))
    self.bias = np.zeros(out_channels)

  def set_params(self, param_dict: Dict[str, np.ndarray]):
    self.weight = param_dict['weight']
    self.bias = param_dict['bias']

  def forward(self, inputs: List[np.ndarray]) -> np.ndarray:
    # 采用 NCHW 布局：input=[B,Cin,H,W]，weight=[Cout,Cin,k,k]。
    input = inputs[0] # [batch_size, in_channels, height, width]
    batch_size, in_channels, height, width = input.shape
    if self.in_channels != in_channels:
      raise ValueError(f'Input channels {in_channels} do not '
                       f'match expected {self.in_channels}')
    w = self.weight # [out_channels, in_channels, kernel_size, kernel_size]
    b = self.bias
    # 四周各补 1 个 0；对 3x3、stride=1 卷积保持 H/W 不变。
    padded_input = np.pad(input, ((0, 0), (0, 0), (1, 1), (1, 1)),
                          mode='constant')
    # stride=1 输出尺寸：padded_size - kernel_size + 1。
    out_height = height + 2 - self.kernel_size + 1
    out_width = width + 2 - self.kernel_size + 1
    output = np.zeros((batch_size, self.out_channels, out_height, out_width),
                      np.float64)
    # 固定核偏移 (dy,dx)，一次处理全部 batch、通道和输出空间位置。
    # 每个偏移的乘积沿输入通道 Cin 求和，再累加到 output。
    for dx in range(0, self.kernel_size):
      for dy in range(0, self.kernel_size):
        # channel order: [B, out_channels, in_channels, H, W]
        y_start = dy
        y_end = y_start + out_height
        x_start = dx
        x_end = x_start + out_width
        # 输入扩成 [B,1,Cin,Hout,Wout]，权重扩成 [1,Cout,Cin,1,1]；
        # 广播乘积后沿 axis=2 (Cin) 求和，结果为 [B,Cout,Hout,Wout]。
        output += (padded_input[:, np.newaxis, :, y_start:y_end, x_start:x_end] *
                   w[np.newaxis, :, :, np.newaxis, np.newaxis, dy, dx]
        ).sum(axis=2)
    # bias [Cout] reshape 为 [1,Cout,1,1]，广播到每张图的每个空间位置。
    output += b[np.newaxis, :, np.newaxis, np.newaxis]
    return output

  def input_gradients(
    self,
    inputs: List[np.ndarray],
    outputs: np.ndarray,
    output_gradient: np.ndarray
  ) -> Union[np.ndarray, List[np.ndarray]]:
    #####################
    # Your code goes here
    #####################
    input = inputs[0]
    batch_size, in_channels, height, width = input.shape
    padded_input = np.pad(input, ((0, 0), (0, 0), (1, 1), (1, 1)), mode='constant')
    
    out_height = height + 2 - self.kernel_size + 1
    out_width = width + 2 - self.kernel_size + 1
    
    # 用 scatter-add 反传：多个输出窗口可能连接同一个输入像素，贡献要累加。
    grad_padded_input = np.zeros_like(padded_input)
    
    for dx in range(0, self.kernel_size):
        for dy in range(0, self.kernel_size):
            y_start = dy
            y_end = y_start + out_height
            x_start = dx
            x_end = x_start + out_width
            
            # 上游 dJ/dY:[B,Cout,Hout,Wout]；扩为 [B,Cout,1,Hout,Wout]。
            # 当前核位置权重扩为 [1,Cout,Cin,1,1]，可与之广播相乘。
            grad_out = output_gradient[:, :, np.newaxis, :, :]
            # [1, C_out, C_in, 1, 1]
            w_slice = self.weight[np.newaxis, :, :, np.newaxis, np.newaxis, dy, dx]
            
            # 对 Cout 求和，得到该核偏移对输入区域的梯度 [B,Cin,Hout,Wout]。
            grad_input_slice = (grad_out * w_slice).sum(axis=1)
            
            # 目标输入区域会被不同核偏移/输出位置重复访问，必须用 += 累积。
            grad_padded_input[:, :, y_start:y_end, x_start:x_end] += grad_input_slice
            
    # 前向给输入四周补过 1，因此裁掉对应边缘，只返回原输入大小的梯度。
    grad_x = grad_padded_input[:, :, 1:-1, 1:-1]
    return [grad_x]


  def param_gradients(
    self,
    inputs: List[np.ndarray],
    outputs: np.ndarray,
    output_gradient: np.ndarray
  ) -> Dict[str, np.ndarray]:
    #####################
    # Your code goes here
    #####################
    input = inputs[0]
    batch_size, in_channels, height, width = input.shape
    padded_input = np.pad(input, ((0, 0), (0, 0), (1, 1), (1, 1)), mode='constant')
    
    out_height = height + 2 - self.kernel_size + 1
    out_width = width + 2 - self.kernel_size + 1
    
    # dW[o,c,dy,dx] = sum_{b,y,x} dY[b,o,y,x] * Xpad[b,c,y+dy,x+dx]。
    grad_weight = np.zeros_like(self.weight)
    # bias 不依赖输入像素位置，所以沿 batch 和输出空间维求和。
    grad_bias = output_gradient.sum(axis=(0, 2, 3))
    
    for dx in range(0, self.kernel_size):
        for dy in range(0, self.kernel_size):
            y_start = dy
            y_end = y_start + out_height
            x_start = dx
            x_end = x_start + out_width
            
            # [B, 1, C_in, H_out, W_out]
            in_slice = padded_input[:, np.newaxis, :, y_start:y_end, x_start:x_end]
            # [B, C_out, 1, H_out, W_out]
            grad_out = output_gradient[:, :, np.newaxis, :, :]
            
            # 广播乘积 [B,Cout,Cin,Hout,Wout]；对 B,Hout,Wout 求和，
            # 得到当前核位置的权重梯度 [Cout,Cin]。
            grad_weight[:, :, dy, dx] = (in_slice * grad_out).sum(axis=(0, 3, 4))
            
    return {'weight': grad_weight, 'bias': grad_bias}
```

#### B.1–B.3 共用的双卷积模块

```python
#@title A utility function for creating the network

def gen_double_conv(in_channels, out_channels):
  # 两层 3x3 卷积都用 padding=1，保持 H/W；ReLU 在两层之间及末尾提供非线性。
  return [nn.Conv2d(in_channels, out_channels, 3, padding=1),
          nn.ReLU(),
          nn.Conv2d(out_channels, out_channels, 3, padding=1),
          nn.ReLU()]
```

#### B.1 DeeperCNN

```python
class DeeperCNN(nn.Module):
  def __init__(
    self,
    img_size: int=32,
    in_channels: int=1,
    num_classes: int=10,
  ):
    #####################
    # Your code goes here
    #####################
    super().__init__()

    base_channel = 16

    # 起始双卷积把输入映射到 16 通道；随后 AvgPool 将 H/W 各减半。
    self.start_conv = nn.Sequential(
        *gen_double_conv(in_channels, base_channel)
    )

    
    self.start_ds = nn.Sequential(
        nn.AvgPool2d(2)
    )

    # 每个中间块先把 16->32 通道并下采样，再处理 32 通道，最后反卷积上采样回 16。
    # 输出空间尺寸恢复后，才可与恒等残差分支逐元素相加。
    def make_mid_block():
        return nn.Sequential(
            nn.Conv2d(
                base_channel, base_channel * 2,
                3, padding=1
            ),
            nn.ReLU(),
            nn.AvgPool2d(2),
            nn.Conv2d(
                base_channel * 2, base_channel * 2,
                3, padding=1
            ),
            nn.ReLU(),
            nn.ConvTranspose2d(
                base_channel * 2, base_channel,
                2, stride=2
            ),
            nn.ReLU(),
        )

    # 一共 8 个独立中间块；ModuleList 会注册每份参数供优化器更新。
    self.mid_block = make_mid_block()

    self.extra_mid_blocks = nn.ModuleList(
        [make_mid_block() for _ in range(7)]
    )

    # Last block: preserve original architecture
    self.end_conv1 = nn.Sequential(
        *gen_double_conv(
            base_channel, base_channel * 2
        )
    )

    self.end_ds1 = nn.Sequential(
        nn.AvgPool2d(2)
    )

    self.end_conv2 = nn.Sequential(
        *gen_double_conv(
            base_channel * 2, base_channel * 4
        )
    )

    # 起始池化、end_ds1、end_ds2 共 3 次 /2 下采样，末端边长为 img_size//8。
    n_pooling_layer = 3
    last_layer_size = img_size // (2 ** n_pooling_layer)

    self.end_ds2_linear = nn.Sequential(
        nn.AvgPool2d(2),
        nn.Flatten(),
        nn.Linear(
            last_layer_size * last_layer_size *
            base_channel * 4,
            base_channel * 8
        ),
        nn.ReLU(),
        nn.Linear(base_channel * 8, num_classes)
    )


  def forward(self, x):
    #####################
    # Your code goes here
    #####################
    # 主干顺序：起始双卷积 + 池化 -> 8 个中间块 -> 末端双卷积和分类头。
    after_start = self.start_ds(
        self.start_conv(x)
    )

    after_mid = self.mid_block(after_start)

    for block in self.extra_mid_blocks:
        after_mid = block(after_mid)

    output = self.end_ds2_linear(
        self.end_conv2(
            self.end_ds1(
                self.end_conv1(after_mid)
            )
        )
    )

    return output

  def get_n_conv_linear_layers(self) -> int:
    #####################
    # Your code goes here
    #####################
    module_types = (
        nn.Conv2d,
        nn.ConvTranspose2d,
        nn.Linear
    )

    # 只统计卷积、转置卷积和线性层，不把池化层/激活层计入该数量。
    return sum(
        isinstance(module, module_types)
        for module in self.modules()
    )
```

#### B.2 ResCNN

```python
class ResCNN(DeeperCNN):
  def __init__(
    self,
    img_size: int=32,
    in_channels: int=1,
    num_classes: int=10,
  ):
    #####################
    # Your code goes here
    #####################
    super().__init__(img_size, in_channels, num_classes)


  def forward(self, x):
    #####################
    # Your code goes here
    #####################
    # 恒等残差 y=F(x)+x 要求两支 shape 一致；起始双卷积保持通道和空间大小。
    after_start = self.start_ds(
        self.start_conv(x) + x
    )

    # 中间块先下采样再上采样，输出恢复到输入 shape，才能执行逐元素相加。
    after_mid = self.mid_block(after_start) + after_start

    # Remaining independent middle blocks
    for block in self.extra_mid_blocks:
        after_mid = block(after_mid) + after_mid

    # Final blocks remain unchanged
    output = self.end_ds2_linear(
        self.end_conv2(
            self.end_ds1(
                self.end_conv1(after_mid)
            )
        )
    )

    return output

  def get_n_conv_linear_layers(self) -> int:
    #####################
    # Your code goes here
    #####################
    return super().get_n_conv_linear_layers()
```

#### B.3 不同维度下的投影残差连接

```python

class ProjectionResCNN(ResCNN):
  def __init__(
    self,
    img_size: int=32,
    in_channels: int=1,
    num_classes: int=10,
  ):
    super().__init__(img_size, in_channels, num_classes)
    #####################
    # Your code goes here
    #####################

    # 1x1 投影捷径把 16 个输入通道变成末端主支的 32 通道，使相加 shape 匹配。
    self.shortcut_proj = nn.Conv2d(
        in_channels=16,
        out_channels=32,
        kernel_size=1,
        stride=1
    )

    # 暂存主支最后一个 ReLU 并换成 Identity，确保先 main+shortcut 再 ReLU。
    self.end_conv1_post_relu = self.end_conv1[-1]
    self.end_conv1[-1] = nn.Identity()

  def forward(self, x):
    #####################
    # Your code goes here
    #####################
    # Starting residual block
    after_start = self.start_ds(
        self.start_conv(x) + x
    )

    # First middle residual block
    after_mid = self.mid_block(after_start) + after_start

    # Remaining middle residual blocks
    for block in self.extra_mid_blocks:
        after_mid = block(after_mid) + after_mid

    # 两条支路都读取 after_mid：主支路做双卷积，捷径用 1x1 卷积投影通道。
    main = self.end_conv1(after_mid)

    # Projection shortcut
    shortcut = self.shortcut_proj(after_mid)

    # 残差块为 ReLU(F(x)+P(x))；若先激活 main 再相加，计算图就不同。
    after_end_conv1 = self.end_conv1_post_relu(
        main + shortcut
    )

    # Remaining network
    output = self.end_ds2_linear(
        self.end_conv2(
            self.end_ds1(after_end_conv1)
        )
    )

    return output

  def get_n_conv_linear_layers(self) -> int:
    #####################
    # Your code goes here
    #####################
    return super().get_n_conv_linear_layers()
```

### Assignment 4：ViT 与 Multi-Head Attention

#### A.1 Patch embedding（1.5 分）

```python
#@title Problem A.1. Patch embedding class — 1.5 marks

def power_base_10000(x):
  """
  Computes the power of 10000.0 to the input tensor.

  Args:
    x: The input tensor.
  """
  return torch.exp(math.log(10000.0) * x)

class PatchEmbedding(nn.Module):
  """
  A module to convert an image into a sequence of patches and embed them.
  This is the first layer of a Vision Transformer.
  """
  def __init__(self, img_size, patch_size=4, in_channels=1, embedding_dim=768):
    """
    Args:
      img_size: The size of the image.
      patch_size: The size of the patch.
      in_channels: The number of channels in the image.
      embedding_dim: The dimension of the embedding.
    """
    super().__init__()
    #####################
    # Your code goes here
    #####################
    # kernel=stride=patch_size：无重叠切块并把每个 patch 线性映射到 embedding_dim。
    self.projection = nn.Conv2d(
        in_channels=in_channels,
        out_channels=embedding_dim,
        kernel_size=patch_size,
        stride=patch_size
    )

  def forward(self, x):
    """
    Args:
      x: The input tensor with shape (Batch_Size, In_Channels, Height, Width).

    Returns:
      The output tensor with shape (Batch_Size, Embedding_Dim, Number_of_Patches).
    """
    #####################
    # Your code goes here
    #####################
    # Conv 同时完成切块与线性投影：得到 [B,D,H/P,W/P] 的 patch 特征图。
    x = self.projection(x)
    
    # 合并两个空间轴：输出 [B,D,L]，其中 L=(H/P)*(W/P)。
    x = x.flatten(2)
    
    return x
```

#### A.2 Positional encoding（1.5 分）

```python
#@title Problem A.2. PositionalEncoding — 1.5 marks

class PositionalEncoding(nn.Module):
  """
  Adds positional information to the patch embeddings.
  """
  def __init__(self, embedding_dim, max_seq_length=512):
    """
    Args:
      embedding_dim: The dimension of the embedding.
      max_seq_length: The maximum sequence length.
    """
    super().__init__()
    # 固定位置表 [Lmax,D]；register_buffer 后会随模型移动 device，但不作为参数训练。
    position_encoding_table = torch.zeros(max_seq_length, embedding_dim)
    # Create a position table.
    # position_encoding_table[i, :] should be length embedding_dim vector that
    # encodes the position i.
    #####################
    # Your code goes here
    #####################
    # position:[Lmax,1]，每个位置号会广播到偶数/奇数通道的不同频率。
    position = torch.arange(0, max_seq_length, dtype=torch.float).unsqueeze(1)
    
    # div_term:[D/2]，频率按 10000^(-2i/D) 缩放，提供从快到慢的多个位置周期。
    div_term = power_base_10000(
        -2 * torch.arange(
            1, embedding_dim // 2 + 1,
            dtype=torch.float
        ) / embedding_dim
    )
    # 偶数维写 sin、奇数维写 cos，合起来形成 [Lmax,D] 的确定性编码表。
    position_encoding_table[:, 0::2] = torch.sin(position * div_term)
    
    # 4. odd (1::2) to cos
    position_encoding_table[:, 1::2] = torch.cos(position * div_term)
    
    self.register_buffer('position_encoding_table', position_encoding_table)

  def forward(self, x):
    """
    Args:
      x: The input tensor with shape
          (Batch_Size, Sequence_Length, Embedding_Dim).

    Returns:
      The output tensor with shape (Batch_Size, Sequence_Length, Embedding_Dim).
    """
    # x:[B,L,D]；切出前 L 个编码并广播 batch 维相加，shape 保持不变。
    _, seq_length, _ = x.shape
    return x + self.position_encoding_table[np.newaxis, :seq_length, :]
```

#### A.3 ViT classifier（2 分）

```python
#@title Problem A.3. ViTClassifier — 2 marks

# Transformer class
class ViTClassifier(nn.Module):
  """
  Complete Vision Transformer model for classification.
  """
  def __init__(self, img_size=32, patch_size=4, in_channels=1, num_classes=10,
               embedding_dim=768, num_heads=12, num_layers=6, dropout_rate=0.1):
    super().__init__()

    # patch_embedding 输出 [B,D,L]；forward 中转置成 Transformer 的 [B,L,D]。
    self.patch_embedding = PatchEmbedding(
        img_size, patch_size, in_channels, embedding_dim
    )
    self.positional_encoding = PositionalEncoding(
        embedding_dim, (img_size // patch_size)**2
    )

    # batch_first=True，因此 Encoder 输入/输出均采用 [B,L,D]。
    encoder_layer = nn.TransformerEncoderLayer(
        d_model=embedding_dim,
        nhead=num_heads,
        dropout=dropout_rate,
        batch_first=True
    )
    self.transformer_encoder = nn.TransformerEncoder(
        encoder_layer, num_layers=num_layers
    )

    # 可训练 CLS token [1,1,D]，forward 时扩展至 batch 并置于 patch 序列最前。
    self.cls_token = nn.Parameter(torch.randn(1, 1, embedding_dim))

    # This is the MLP head for classification.
    self.mlp_head = nn.Sequential(
        nn.LayerNorm(embedding_dim),
        nn.Linear(embedding_dim, num_classes)
    )

  def forward(self, x):
    """
    Args:
      x: The input tensor with shape (Batch_Size, In_Channels, Height, Width).

    Returns:
      The output tensor with shape (Batch_Size, Num_Classes).
    """
    # 1. patch embedding -> [B,D,L]，transpose -> token-first [B,L,D]。
    # (Batch_Size, In_Channels, Height, Width) ->
    #     (Batch_Size, H_p * W_p, Embedding_Dim)
    # H_p = Height // Patch_Size
    # W_p = Width // Patch_Size
    batch_size, _, _, _ = x.shape
    patches_embedded = self.patch_embedding(x).transpose(1, 2)

    # 2. 将位置编码逐 token 相加；数值 shape 不变。
    # (Batch_Size, H_p * W_p, Embedding_Dim) ->
    #     (Batch_Size, H_p * W_p, Embedding_Dim)
    patches_with_pos = self.positional_encoding(patches_embedded)

    # 3. CLS 放在位置 0；拼接后序列长度从 L 变成 L+1。
    # After concatenating, the shape of the input tokens should be
    # (Batch_Size, H_p * W_p + 1, Embedding_Dim)
    #####################
    # Your code goes here
    #####################
    # Transform (1, 1, embedding_dim) cls_token to the whole batch_size
    cls_tokens = self.cls_token.expand(batch_size, -1, -1)
    
    # put cls_token at the beginning of the sequence(dim=1)
    input_tokens_extended = torch.cat((cls_tokens, patches_with_pos), dim=1)

    # 4. Encoder 让 CLS 与 patch tokens 交互；输出仍为 [B,L+1,D]。
    output_tokens = self.transformer_encoder(input_tokens_extended)

    # 5. 只取位置 0 的 CLS 表示 [B,D]，分类头输出 [B,num_classes] logits。
    #####################
    # Your code goes here
    #####################
    # After the Transformer, the shape remains (B, L+1, D).
    # We only need to extract the feature at the 0th position (i.e., where the CLS token is located).
    # Slicing [:, 0, :] extracts the 0th token across all batches, resulting in a shape of (B, D).
    cls_token = output_tokens[:, 0, :]  # TODO: select the output CLS token.
    output = self.mlp_head(cls_token)

    return output
```

#### C. Customized multi-head attention（3 分）

```python
#@title Problem C. CustomizedMultiHeadAttention — 3 marks

class CustomizedMultiHeadAttention(object):

  def __init__(self, embedding_dim: int, num_heads: int, dropout: float = 0.1):
    self.embedding_dim = embedding_dim
    self.num_heads = num_heads
    self.dim_each_head = embedding_dim // num_heads

  def set_params(self,
    param_dict: Dict[str, np.ndarray]
  ) -> None:
    """
    Set the parameters of the layer, like weight and bias of linear layer.

    Args:
      wq: The weight matrix for Q.
      wk: The weight matrix for K.
      wv: The weight matrix for V.
      wout: The weight matrix for the output.
    """
    self.wq = param_dict['wq']
    self.wk = param_dict['wk']
    self.wv = param_dict['wv']
    self.wout = param_dict['wout']

  def _split_heads(self, x: np.ndarray) -> np.ndarray:
    """
    Splits KQV matrix into multiple heads.

    Args:
      x: A tensor of shape (batch_size, sequence_length, embedding_dim)

    Returns:
      A tensor of shape (batch_size, num_heads, sequence_length, dim_each_head)
    """
    batch_size, seq_len, _ = x.shape
        # D=num_heads*head_dim：先拆出 heads，再把 head 轴移到序列轴之前。
        x = x.reshape(batch_size, seq_len,
                  self.num_heads, self.dim_each_head).transpose(0, 2, 1, 3)
    return x

  def _combine_heads(self, x: np.ndarray) -> np.ndarray:
    """
    Combines multiple heads into a single matrix.

    Args:
      x: A tensor of shape
          (batch_size, num_heads, sequence_length, dim_each_head)

    Returns:
      A tensor of shape (batch_size, sequence_length, embedding_dim)
    """
    # [B,H,L,Dh] -> [B,L,H,Dh]，再合并 H 与 Dh 恢复 [B,L,D]。
    batch_size, _, seq_len, _ = x.shape
    x = x.transpose((0, 2, 1, 3))
    return x.reshape(batch_size, seq_len, self.embedding_dim)

  def forward(self, input_k: np.ndarray, input_v: np.ndarray, input_q: np.ndarray) -> np.ndarray:
    """
    Forward pass of the layer.

    Args:
      input_k: A tensor of shape (batch_size, kv_length, feature_dim)
      input_v: A tensor of shape (batch_size, kv_length, feature_dim)
      input_q: A tensor of shape (batch_size, q_length, feature_dim)

    Returns:
      The output of the layer, shape is (batch_size, q_length, embedding_dim).
    """
    #####################
    # Your code goes here
    #####################
    # 包装成 Torch Tensor；query length 可与 key/value length 不同。
    query = torch.from_numpy(input_q)
    key = torch.from_numpy(input_k)
    value = torch.from_numpy(input_v)
    # 独立投影生成 Q/K/V，形状分别约为 [B,Lq,D]、[B,Lk,D]、[B,Lk,D]。
    q = F.linear(query, torch.from_numpy(self.wq))
    k = F.linear(key, torch.from_numpy(self.wk))
    v = F.linear(value, torch.from_numpy(self.wv))

    batch_size, query_length, _ = q.shape
    key_length = k.shape[1]

    # 把 D 拆成 [H,Dh] 并将 H 并入 batch，后续 bmm 可一次并行算多个头。
    def split_for_attention(x, length):
      reshaped = x.reshape(batch_size, length, self.num_heads, self.dim_each_head)
      transposed = reshaped.transpose(1, 2)
      return transposed.reshape(batch_size * self.num_heads,
                                length, self.dim_each_head)

    q = split_for_attention(q, query_length)
    k = split_for_attention(k, key_length)
    v = split_for_attention(v, key_length)

    # Scaled dot-product attention (no bias, mask or dropout as specified).
    # QK^T/sqrt(Dh) 缩放点积；scores:[B*H,Lq,Lk]，最后一维对应 key 位置。
    scaled_q = q * math.sqrt(1.0 / self.dim_each_head)
    scores = torch.bmm(scaled_q, k.transpose(1, 2))
    # Use the provided NumPy softmax, while preserving reference arithmetic.
    # 对每个 query 的 key-score 沿最后一维做 softmax，权重和为 1。
    attention_weights = torch.from_numpy(softmax(scores.numpy()))
    # [B*H,Lq,Lk] @ [B*H,Lk,Dh] -> [B*H,Lq,Dh]，按权重汇聚 Value。
    attended = torch.bmm(attention_weights, v)

    # Concatenate all heads: [B*H, S, Hd] -> [B, S, D].
    attended = attended.reshape(batch_size, self.num_heads,
                                query_length, self.dim_each_head)
    combined = attended.transpose(1, 2).reshape(
        batch_size, query_length, self.embedding_dim
    )
    # 合并头得到 [B,Lq,D]，Wout 混合 heads 的信息，输出 shape 与 query 对齐。
    output = F.linear(combined, torch.from_numpy(self.wout))
    return output.numpy()
```

### Assignment 5：CUDA、Triton 与矩阵乘法（每题 2 分）

#### A. CUDA Leaky ReLU（2%）

```python
# TODO: implement the CUDA kernel and wrapper.
relu_module = SourceModule(r"""

 __global__ void leaky_relu_kernel(
    float *x, float slope, int n
) {
    // 一维全局索引：每个线程负责一个线性元素 i；本例没有循环步进多个元素。
    int i = blockIdx.x * blockDim.x + threadIdx.x;

    // 最后一个 block 可能覆盖到 n 以外；越界线程必须退出。
    if (i < n) {
        float value = x[i];
        // Leaky ReLU: 正值原样通过，负值乘 slope；原地写回 GPU 缓冲区。
        x[i] = (value >= 0.0f) ? value : slope * value;
    }
}
""")
def leaky_relu_cuda(x, slope=0.1):
    """
    TODO: provide implementation of the CUDA kernel and wrapper function.
    Computes leaky ReLU using a CUDA kernel without modifying the input.

    Args:
        x: Contiguous one-dimensional NumPy float32 input array.
        slope: Multiplier for negative values. Defaults to 0.1.

    Returns:
        numpy.ndarray: Output with the same shape and dtype as x.

    Raises:
        NotImplementedError: This student exercise must be implemented.
    """
    # 复制输入，保证函数修改 GPU 副本而不覆盖调用者的 NumPy 输入。
    out = np.array(
        x, dtype=np.float32, copy=True, order="C"
    )

    # 分配与 out.nbytes 等大的 device buffer；这里同一块 d_out 先存输入再存输出。
    d_out = cuda.mem_alloc(out.nbytes)

    # Copy the input to GPU memory.
    cuda.memcpy_htod(d_out, out)

    # Retrieve the compiled CUDA kernel.
    kernel = relu_module.get_function(
        "leaky_relu_kernel"
    )

    # 一维 launch：每 block 256 个线程；向上取整确保覆盖全部 n 个元素。
    threads = 256
    blocks = (out.size + threads - 1) // threads

    # CUDA 的 block=(线程块维度)，grid=(线程块数量)；总线程数 blocks*threads。
    kernel(
        d_out,
        np.float32(slope),
        np.int32(out.size),
        block=(threads, 1, 1),
        grid=(blocks, 1)
    )

    # Copy the result back to the CPU.
    cuda.memcpy_dtoh(out, d_out)

    return out
```

#### B. CUDA scaled subtraction（2%）

```python
# TODO: CUDA kernel, launch grid, and output allocation.
minus_module = SourceModule(r"""
__global__ void scaled_minus_kernel(
    const float *A,
    const float *B,
    float *C,
    float alpha,
    int R,
    int S
) {
    // x 轴对应列，y 轴对应行；每个二维线程负责矩阵里的一个候选坐标。
    int col = blockIdx.x * blockDim.x + threadIdx.x;
    int row = blockIdx.y * blockDim.y + threadIdx.y;
    // 矩阵大小不一定是 block 尺寸的整数倍，行、列都要分别做边界检查。
    if (row < R && col < S) {
        // C-contiguous row-major 的线性地址 = row * 每行元素数 + col。
        int offset = row * S + col;
        // 对有效元素执行 C[row,col] = alpha*A[row,col] - B[row,col]。
        C[offset] = alpha * A[offset] - B[offset];
    }
}

""")

def scaled_minus_cuda(a, b, alpha=0.5):
    """
    TODO: provide implementation of the CUDA kernel, launch grid,
    and output allocation.
    Computes alpha * a - b elementwise using a CUDA kernel.

    Args:
        a: Contiguous two-dimensional NumPy float32 input array.
        b: Contiguous NumPy float32 array with the same shape as a.
        alpha: Scale applied to a. Defaults to 0.5.

    Returns:
        numpy.ndarray: Output with the same shape and dtype as a.

    Raises:
        NotImplementedError: This student exercise must be implemented.
    """
    # CUDA kernel 按连续 FP32 地址访问；把输入统一成 C-order float32。
    a = np.ascontiguousarray(a, dtype=np.float32)
    b = np.ascontiguousarray(b, dtype=np.float32)

    # 两个矩阵必须同为 [rows,cols]，逐元素计算才有定义。
    assert a.ndim == 2 and a.shape == b.shape

    rows, cols = a.shape

    # Allocate CPU output.
    out = np.empty_like(a)

    # Allocate GPU buffers.
    d_a = cuda.mem_alloc(a.nbytes)
    d_b = cuda.mem_alloc(b.nbytes)
    d_out = cuda.mem_alloc(out.nbytes)

    # Copy inputs from CPU to GPU.
    cuda.memcpy_htod(d_a, a)
    cuda.memcpy_htod(d_b, b)

    kernel = minus_module.get_function(
        "scaled_minus_kernel"
    )

    # 16x16 block 覆盖 256 个候选坐标；横向索引 col，纵向索引 row。
    block_x = 16
    block_y = 16

    # grid_x 覆盖 cols，grid_y 覆盖 rows；上取整后的多余线程由 kernel mask 跳过。
    grid_x = (cols + block_x - 1) // block_x
    grid_y = (rows + block_y - 1) // block_y

    # 参数顺序必须与 C kernel 签名一致；grid/block 的 x/y 轴也要与索引公式一致。
    kernel(
        d_a, d_b, d_out,
        np.float32(alpha),
        np.int32(rows),
        np.int32(cols),
        block=(block_x, block_y, 1),
        grid=(grid_x, grid_y)
    )

    # 同步取回 device 输出到预先分配的 NumPy 数组。
    cuda.memcpy_dtoh(out, d_out)

    return out
```

#### C. Triton scaled subtraction（2%）

```python
# TODO: implement a masked 2D Triton kernel and wrapper.
# What is the annotation for the function?
@triton.jit
def scaled_minus_kernel(A, B, C, R, S, alpha,
                        BR: tl.constexpr, BC: tl.constexpr):
    """
    TODO: provide the implementation
    Writes one masked output tile of C = alpha * A - B.

    Args:
        A: Pointer to a row-major float32 input matrix of shape (R, S).
        B: Pointer to a row-major float32 input matrix of shape (R, S).
        C: Pointer to the output matrix of shape (R, S), written in place.
        R: Number of matrix rows.
        S: Number of matrix columns.
        alpha: Scale applied to A.
        BR: Compile-time power-of-two row tile size.
        BC: Compile-time power-of-two column tile size.

    Returns:
        None. Stores valid tile elements in C.
    """
    # 每个 Triton program 处理一个 BR x BC 输出 tile；grid 两轴分别枚举行、列 tile。
    pid_r = tl.program_id(0)
    pid_c = tl.program_id(1)

    # rows:[BR], cols:[BC]；不同 program 的 pid 让 tile 坐标平铺覆盖矩阵。
    rows = pid_r * BR + tl.arange(0, BR)
    cols = pid_c * BC + tl.arange(0, BC)

    # 加 singleton 维形成笛卡尔网格：[BR,1] 与 [1,BC] 广播成 [BR,BC]。
    # offset = row*S+col；S 是每行 stride，不能误用总行数 R。
    offsets = rows[:, None] * S + cols[None, :]

    # 两个条件都须成立，所以用逐元素 AND；靠近右/下边缘的 tile 会有无效坐标。
    mask = (
        (rows[:, None] < R)
        & (cols[None, :] < S)
    )

    # mask=False 的地址不会读；other=0 只是给被屏蔽 lane 的临时值，不能替代 store mask。
    a_tile = tl.load(
        A + offsets,
        mask=mask,
        other=0.0
    )
    b_tile = tl.load(
        B + offsets,
        mask=mask,
        other=0.0
    )

    # 逐元素运算保持 tile shape [BR,BC]。
    result = alpha * a_tile - b_tile

    # 写回也必须带相同边界 mask，避免越界写；有效元素在各 tile 中恰好写一次。
    tl.store(
        C + offsets,
        result,
        mask=mask
    )

def scaled_minus_triton(a, b, alpha=0.5, tile=(16,64)):
    """
    TODO: provide the implementation
    Computes alpha * a - b elementwise using masked Triton tiles.

    Args:
        a: Contiguous two-dimensional float32 CUDA tensor.
        b: Contiguous float32 tensor with the same shape and device as a.
        alpha: Scale applied to a. Defaults to 0.5.
        tile: Power-of-two tile dimensions (rows, columns). Defaults to (16, 64).

    Returns:
        torch.Tensor: Output with the same shape, dtype, and device as a.

    Raises:
        NotImplementedError: This student exercise must be implemented.
    """
    # wrapper 负责 host-side 形状/device/dtype/layout 检查，kernel 假设这些前提成立。
    assert a.shape == b.shape and a.ndim == 2
    assert a.is_cuda and b.device == a.device
    assert a.dtype == b.dtype == torch.float32
    assert a.is_contiguous() and b.is_contiguous()

    # R/S 是矩阵行列数，BR/BC 是每个 program 负责的 tile 高/宽。
    R, S = a.shape
    BR, BC = tile

    assert BR > 0 and BC > 0
    assert triton.next_power_of_2(BR) == BR
    assert triton.next_power_of_2(BC) == BC

    # 输出未初始化；只要 launch grid 和 store mask 覆盖每个有效坐标一次即可。
    out = torch.empty_like(a)

    # Triton grid 的第 0/1 维分别对应 pid_r/pid_c，与 kernel 的 program_id 对齐。
    grid = (
        triton.cdiv(R, BR),
        triton.cdiv(S, BC)
    )

    # BR/BC 是 constexpr 编译期 tile 尺寸；每个 program 接收矩阵指针和边界大小。
    scaled_minus_kernel[grid](
        a, b, out,
        R, S, alpha,
        BR=BR,
        BC=BC
    )

    return out
```

#### D. Triton full-reduction matrix multiplication（2%）

```python
# TODO: implement the full-reduction Triton kernel and wrapper.
# What is the annotation for the function?
@triton.jit
def simple_mm_kernel(A, BT, C, M, N, K, BM:tl.constexpr,
                     BN:tl.constexpr, BK:tl.constexpr):
    # tl.constexpr 标记 tile/归约长度为编译期常量，tl.arange 才能据此构造静态向量。
    """
    TODO: provide the implementation
    Writes an output tile of A @ B using a single full reduction.

    Args:
        A: Pointer to row-major float32 A of shape (M, N).
        BT: Pointer to contiguous float32 B.T of shape (K, N).
        C: Pointer to row-major float32 output of shape (M, K).
        M: Number of output rows.
        N: Reduction dimension.
        K: Number of output columns.
        BM: Compile-time power-of-two output row tile size.
        BN: Compile-time reduction size, equal to N rounded up to a power of two.
        BK: Compile-time power-of-two output column tile size.

    Returns:
        None. Stores the masked output tile in C.
    """

    # 目标：C=A@B，C[m,k]=sum_{n=0}^{N-1} A[m,n]B[n,k]。
    # 每个 program 计算 C 的一个 BM x BK tile，沿完整 N 维一次性归约。
    pid_m = tl.program_id(0)
    pid_k = tl.program_id(1)

    # rows:[BM] 标识输出行，cols:[BK] 标识输出列；尾部 tile 可能含越界项。
    rows = pid_m * BM + tl.arange(0, BM)
    cols = pid_k * BK + tl.arange(0, BK)

    # ns:[BN] 是点积的归约坐标。BN>=N 且为 2 的幂，便于 Triton 静态构造向量。
    ns = tl.arange(0, BN)

    # A:[M,N] 的地址 = row*N+n；BT 是连续存储的 B.T:[K,N]，地址 = col*N+n。
    # 将 B 转置后，固定输出列 k 时，B[:,k] 成为 BT[k,:] 连续的一行，便于沿 n 取数。
    a_ptrs = A + rows[:, None] * N + ns[None, :]
    bt_ptrs = BT + cols[:, None] * N + ns[None, :]

    # A tile shape [BM,BN]，BT tile shape [BK,BN]。
    # 行/列掩码处理输出 tile 边界，n<N 屏蔽补到 BN 的 padding；无效加载填 0。
    a_tile = tl.load(
        a_ptrs,
        mask=(rows[:, None] < M) & (ns[None, :] < N),
        other=0.0
    )

    bt_tile = tl.load(
        bt_ptrs,
        mask=(cols[:, None] < K) & (ns[None, :] < N),
        other=0.0
    )

    # Broadcasting 配对每个输出行与输出列的 N 维向量：
    # [BM,1,BN] * [1,BK,BN] -> [BM,BK,BN]，最后一维逐项相乘。
    # 显式工作集约为 BM*BN + BK*BN + BM*BK*BN + BM*BK 个元素；
    # BN 随完整归约维 N 增长，乘积中间张量尤其大。这用于教学展示，不是高性能 GEMM tile。
    products = (
        a_tile[:, None, :]
        * bt_tile[None, :, :]
    )

    # axis=2 对应最后的 N/BN 归约轴：将每对行列的逐项乘积求和，得到 [BM,BK]。
    # n>=N 的补位项加载为 0，因此不会改变数学上的点积结果。
    c_tile = tl.sum(products, axis=2)

    # C:[M,K] row-major，地址 = row*K+col；有效性取决于输出行 M 与列 K。
    c_ptrs = C + rows[:, None] * K + cols[None, :]
    c_mask = (
        (rows[:, None] < M)
        & (cols[None, :] < K)
    )

    # store 只写有效的真实输出坐标；边缘 tile 的其他 lane 不触碰 C。
    tl.store(c_ptrs, c_tile, mask=c_mask)



def validate_mm(a,b):
    """
    Checks matrix shapes, devices, dtypes, and layout for multiplication.

    Args:
        a: Contiguous float32 CUDA tensor of shape (M, N).
        b: Contiguous float32 tensor of shape (N, K) on the same device as a.

    Returns:
        None.

    Raises:
        AssertionError: An input requirement or numerical correctness check fails.
    """
    # 矩阵乘法维度要求 A:[M,N]、B:[N,K]，中间维 N 必须相等。
    assert a.ndim == b.ndim == 2 and a.shape[1] == b.shape[0]
    # 后续 kernel 使用同一 CUDA device 上的连续 FP32 指针进行线性地址计算。
    assert a.is_cuda and b.device == a.device
    assert a.dtype == b.dtype == torch.float32
    assert a.is_contiguous() and b.is_contiguous()


def matmul_triton(a,b,block=4):
    """
    TODO: provide the implementation
    Computes a @ b with a full reduction in each Triton program.

    Args:
        a: Contiguous float32 CUDA tensor of shape (M, N).
        b: Contiguous float32 tensor of shape (N, K) on the same device as a.
        block: Power-of-two output tile side length. Defaults to 4.

    Returns:
        torch.Tensor: Float32 output of shape (M, K) on the input device.

    Raises:
        NotImplementedError: This student exercise must be implemented.
    """
    # 先检查维度、device、dtype 和连续性，避免把错误布局交给 kernel。
    validate_mm(a,b)

    # A:[M,N]，B:[N,K]；结果 C:[M,K]，每个 C[m,k] 是长度 N 的行列点积。
    M, N = a.shape
    K = b.shape[1]

    assert block > 0
    assert triton.next_power_of_2(block) == block

    # 转置后 BT:[K,N] 且 contiguous。对输出列 k，BT[k,:] 就是 B[:,k]，
    # 可用 row*N+n 连续读取；若只做 b.T 视图，内存步幅通常不连续。
    bt = b.T.contiguous()

    # 输出 shape [M,K]；empty 不清零，kernel 必须覆盖每个有效输出元素。
    out = torch.empty(
        (M, K),
        device=a.device,
        dtype=torch.float32
    )

    # N 可能不是 2 的幂；补到 BN，并在加载时用 n<N 的 mask，补位乘积为 0。
    BN = triton.next_power_of_2(N)

    # BM/BK 决定每个 program 计算多少输出行/列；BN 则覆盖完整点积维。
    BM = block
    BK = block

    # grid=(ceil(M/BM),ceil(K/BK))；维 0 对应 pid_m，维 1 对应 pid_k。
    grid = (
        triton.cdiv(M, BM),
        triton.cdiv(K, BK)
    )

    # 传入 A、BT、输出及真实 M/N/K；BM/BN/BK 为编译期常量，用来构造 tile。
    simple_mm_kernel[grid](
        a, bt, out,
        M, N, K,
        BM=BM,
        BN=BN,
        BK=BK
    )

    return out
```

## 11 道 UReply 英文题目与选项

### 1. Metrics

**Which of the following metrics are appropriate for evaluating a Traditional Chinese character recognition model?**

(I) F1 score  
(II) AUC of the ROC  
(III) RMSE

A. (I) and (II) only  
B. (I) and (III) only  
C. (II) and (III) only  
D. (I), (II) and (III)

**Answer: A.** F1 score 与 ROC AUC 都用于分类评估。F1 综合 precision 和 recall；ROC AUC 衡量不同阈值下模型区分正负类的能力。RMSE 衡量连续数值预测误差，通常用于回归。对多类别汉字识别，ROC AUC 的具体计算需按 one-vs-rest / averaging 定义；这道题只在指标类型层面区分分类与回归。

录音中老师额外解释了 Precision、Recall、F1、ROC AUC 与 RMSE。二分类时：

~~~text
Precision = TP / (TP + FP)
Recall    = TP / (TP + FN)
F1        = 2 * Precision * Recall / (Precision + Recall)
TPR       = TP / (TP + FN)
FPR       = FP / (FP + TN)
RMSE      = sqrt(mean((y - y_hat)^2))
~~~

F1 是 precision 与 recall 的调和平均。ROC 曲线通过改变分类阈值计算 TPR 与 FPR，曲线下面积为 ROC AUC。RMSE 把平方误差平均后开根号，单位与预测目标相同；训练时常用 MSE 作为损失，不代表评估时必须把 RMSE 换成 MSE。

### 2. Pretrained model

**In recognizing Traditional Chinese characters, if adapting a pretrained CNN model, what structural modification is required before training?**

A. Removing the softmax activation from nn.CrossEntropyLoss because PyTorch requires one-hot targets  
B. Changing the input channel count of the first convolutional layer to 12 to match the number of character classes  
C. Replacing the final classification layer so its output dimension matches 12 classes instead of 1,000 ImageNet classes  
D. Removing all batch normalization layers so the model can be exported to ONNX format

**Answer: C.** 最终分类层输出 12 个 logits，对应 12 个字符类别。第一层输入通道数取决于图像通道，不取决于类别数。PyTorch CrossEntropyLoss 接受 logits 和类别索引，内部实现 log-softmax 与负对数似然，不要求把标签改成 one-hot。

### 3. ONNX

**What is the primary purpose of exporting and verifying the trained CNN model using ONNX?**

A. To compress the handwritten character dataset into a single lossless .zip archive  
B. To serialize the model into a framework-agnostic computation graph and confirm its numerical outputs match PyTorch  
C. To automatically search for optimal learning rates and batch sizes during training  
D. To convert convolutional layers into Triton online softmax kernels

**Answer: B.** ONNX 保存可交换的模型计算图；导出后在 ONNX Runtime 等环境加载，并对照 PyTorch 输出检查数值一致性。

### 4. Flash Attention

**Why does Flash Attention compute attention in tiled blocks across K and V rather than materializing the full N×N attention score matrix in high-bandwidth global memory?**

A. Avoids large global memory reads/writes  
B. Changes exact softmax into linear sum  
C. Limits sequence length to one token  
D. Removes the need for query projections

**Answer: A.** Tiling 和 online softmax 减少全局显存读写，并避免完整 N×N 矩阵的物化；它仍然计算精确 attention 的目标。

### 5. Fuse operations

**Why do graph optimizers fuse consecutive operations during model deployment?**

A. Disable GPU execution providers  
B. Replace dynamic shapes with loops  
C. Increase total floating-point operations  
D. Reduce memory read/write traffic

**Answer: D.** 融合减少中间张量的写入与读取，也能少启动一些独立 kernel。

### 6. Training and inference

**When switching a PyTorch model from model.train() to model.eval(), how do normalization layers and dropout layers change their behavior?**

A. Batch stats and no normalization  
B. Frozen stats and no dropout  
C. Batch stats and higher dropout  
D. Running stats and zeroed weights

**Answer: B.** BatchNorm 在 eval 下用固定的 running statistics；Dropout 关闭。运行统计量在训练前向时更新，eval 的前向与反向过程不更新它们。

### 7. Block size

**In a Vision Transformer (ViT) used for image classification, how is the global image representation typically aggregated for the final classification head?**

A. Using causal triangular masks  
B. Using 2×2 max pooling  
C. Using a learnable CLS token  
D. Using fixed int8 lookup tables

**Answer: C.** CLS token 与 patch tokens 一起经过 Transformer；最后用其输出表示做分类。

![Revision PPT 第 71 页：ViT 将可训练 CLS token 放在 patch 序列前，作为分类表示](/blog/2026/11-26/revision-slide-71.png)

### 8. Causal self-attention

**In causal (masked) self-attention for autoregressive next-token prediction, what is the purpose of masking attention scores above the main diagonal?**

A. Eliminate positional embeddings  
B. Prevent attending to future tokens  
C. Replace softmax normalization  
D. Reduce hidden dimension size

**Answer: B.** 每个位置只能看到当前位置与之前的位置，不能读取未来 token。

### 9. Unmasked self-attention

**If the input tokens (x1, x2, x3) to an unmasked self-attention layer without positional encoding are permuted to (x2, x1, x3), how does the attention weight matrix behave?**

A. Weights permute with inputs  
B. Weights zero out future tokens  
C. Weights become uniform constants  
D. Weights remain identical in order

**Answer: A.** 没有 positional encoding、且使用 unmasked self-attention 时，对输入 token 做置换，会使相应 attention 行列和输出随置换重排；attention 权重不会固定在原索引位置。

### 10. Skip connection

**Why does a residual block with an identity skip connection y = F(x) + x help train deeper networks more effectively than plain stacked layers?**

A. Identity branches double channels  
B. Residual paths replace softmax  
C. Skip connections eliminate activations  
D. Identity paths preserve gradients

**Answer: D.** Identity 分支给梯度提供直接路径，使梯度能够绕过残差变换的一部分层传回较早位置。

### 11. Broadcasting

**Which pair of tensor shapes can be added together using standard element-wise broadcasting rules?**

A. (5,1,4) and (6,4)  
B. (2,4,1) and (4,2)  
C. (4,3) and (3,4)  
D. (5,3,4) and (5,4)

**Answer: A and B both broadcast under standard NumPy / PyTorch rules.** A 对齐为 <code>(5,1,4)</code> 和 <code>(1,6,4)</code>，结果是 <code>(5,6,4)</code>。B 对齐为 <code>(2,4,1)</code> 和 <code>(1,4,2)</code>，结果是 <code>(2,4,2)</code>。C 的末两维不相等且都不是 1；D 对齐后中间维 3 与 5 不兼容。

## 成绩说明、AI Ethics 与课程评价

### 成绩比例是老师对本课程操作的口头说明

老师描述了 A 约 10%、A− 约 20% 的指导比例，并说会尝试争取到约 11% 与 21%。他还解释，班级排名、人数和百分位会出现在推荐信资料里。

录音转写里老师先说 criterion-based / criterion-referenced grading，再说自己会尽量按过去的 curve 方式处理。他给出的参考比例是 A 约 10%、A− 约 20%，并说会尝试各多争取约一个百分点。录音还提到名额受其他教授审核；人数如何取整、最终批准多少、各等级分界是多少都没有给出，因此这里只保留课堂说明，不把比例当作成绩承诺。推荐信有时会要求填写 class rank、class size 和 percentile，是老师解释成绩分布约束时举的背景。

老师口头提到成绩提交日期是 12 月 28 日；这描述的是成绩提交安排，不能据此判断学生何时能看到成绩。

### AI Ethics 从课堂录音和课件链接复习

11 月 26 日老师说 Quiz 2 的 16 道 MCQ 中，前 8 道是 AI Ethics：两道是把旧的风险分类题换成新场景，另外 6 道中有 2 道新题、4 道改写题。场景一换，分类也可能变；复习时要先认出题目使用的框架，再分析用途和对象。

### 1. EU AI Act：四档风险分级

课件第 70 页借助风险金字塔介绍四档。可以记成“禁用—严格管理—透明告知—一般低风险”：

| 档位 | 分类 | 复习时抓住的意思与例子 |
| --- | --- | --- |
| Tier 1 | Unacceptable risk（不可接受风险） | 法规禁止的特定做法，例如利用人的脆弱性操纵其行为、社会评分，以及特定的实时远程生物识别用途。 |
| Tier 2 | High risk（高风险） | 并非一概禁止；须满足相应要求并接受风险管理、数据治理、记录和人工监督等义务。例子包括部分招聘、教育评估、关键基础设施和生物识别用途。 |
| Tier 3 | Limited risk（有限风险／透明度义务） | 重点是让用户知道自己正在与 AI 互动或看到合成内容。老师举了 chatbot、deepfake。 |
| Tier 4 | Minimal or no risk（最低／无额外风险义务） | 多数普通 AI 应用落在这里；老师举了游戏 AI。 |

**课堂原例的答题口径：**11 月 12 日老师把“在 AIMS5702 教室安装顶置摄像头点名”判为 *Unacceptable risk*，理由是摄像头识别学生面部、收集个人信息，而这不是他所说的政府或移民执法等官方用途。复习旧题时应记住老师给这个原例的答案；但他在 11 月 26 日提醒考试会换场景，不能把“摄像头”三个字直接等同某一档。

**法规边界：**欧盟委员会对 Tier 1 的解释比课堂口头说法窄。AI Act 禁止的是有限列举的用途；其中实时远程生物识别的禁令针对执法机关在公众可进入空间中的使用，并设有严格例外。远程生物识别在未被禁止时也可能属于高风险；一对一身份验证和在大量人群中进行远程识别也不是同一种情形。因此，题目要看系统是否真正识别身份、用途是谁的、地点是否公众可进入、是否实时及是否属于执法用途。单凭“摄像头点名”不足以普遍推出不可接受风险。[欧盟委员会：AI Act 风险分级](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai)；[欧盟委员会：生物识别与高风险分类问答](https://digital-strategy.ec.europa.eu/en/faqs/navigating-ai-act)。

### 2. 香港政府 Ethical AI Framework：风险门槛与课堂案例

课件第 71 页说明该框架供香港政府内部采用，并列出相关法律：Personal Data (Privacy) Ordinance、知识产权、反歧视条例、《基本法》、《维护国家安全条例》及《香港国安法》。数字政策办公室说明，框架最初为政府部门设计，也提供给其他机构一般参考。[框架主页](https://www.digitalpolicy.gov.hk/en/our_work/data_governance/policies_standards/ethical_ai_framework/) 可下载最新的[官方框架 PDF](https://www.digitalpolicy.gov.hk/en/our_work/data_governance/policies_standards/ethical_ai_framework/doc/Ethical_AI_Framework_en.pdf)。

**这和 EU 的四档金字塔不是同一套标签。**官方框架现行版本用 risk-gating questions 判断项目是 *high-risk* 还是 *non-high-risk*：任一风险门槛回答“Yes”，就应在项目开始前交 IT Board/CIO 审核；所有门槛回答“No”也不代表项目完全没有风险，项目仍须完成影响评估和相应审核。门槛会检查：是否处理敏感个人资料（例如生物识别数据）、是否系统性观察或监控、是否评价或评分个人（尤其工作表现、位置或行为），以及处理规模等。

**课堂原例的答题口径：**11 月 12 日老师把“房屋委员会用顶置摄像头记录员工上下班时间”说成 *no risk*，理由是政府部门的正式用途。若选项把最低档写成 *Low risk*，这对应老师对旧题的口头答案。**这只是该原例的课程口径，不应推广成‘政府用途就没有风险’。**按官方框架，若系统进行面部识别或系统性监控、评价员工工作情况，可能触发高风险门槛；要看摄像头做什么处理、数据如何使用、覆盖范围与实际影响，不能只看部署单位是不是政府。

香港框架还列出十项伦理原则，可压缩记为：公平、多元与共融、人类监督、合法合规、数据私隐、安全、问责、有益 AI、合作与开放、可持续与公正转型。做场景题时，至少说明被影响的人、用途、数据和潜在后果，再判断是否触发门槛。

### 3. 中国内地监管与生成内容标识

课件第 72 页把三部基础法律列为记忆题：**《网络安全法》《数据安全法》《个人信息保护法》**。此外，国家网信办会按 AI 的具体机制和使用场景制定规则；课件举了 2022 年推荐算法规定，以及 2023 年深度合成规定作为例子。答题时先分清基础法律与按场景制定的管理办法，不要把它们混成一部“AI 法”。课件引用的[内地 AI 监管概览](https://regulations.ai/regulations/RAI-CN-NA-SUMMARY-2026) 可用于追溯例子；具体考试仍以课件列出的名称为准。

课件第 76 页给出标识 AI 生成信息的四个理由：

1. 减少误导信息和 deepfake 造成的伤害；
2. 满足不同地区的法律与监管要求；
3. 让用户知道内容来源，维持信任与透明；
4. 通过水印、来源标记和自动检测帮助识别合成内容。

课件用 Boris Eldagsen 将 AI 生成的作品提交摄影比赛、获奖后主动拒领奖项的新闻，说明创作来源没有披露会影响评审与公众信任。[1News 原报道](https://www.1news.co.nz/2023/04/18/photographer-admits-award-winning-photo-was-ai-generated/)。第 77 页引用 Graphite 对网络文章来源的研究；其页面现已补充更新研究，并说明结果是从抽样文章和 AI 检测器推估，不能直接解释成用户实际看到或阅读的文章比例。[Graphite 研究及方法说明](https://graphite.io/research/ai-now-writes-as-many-online-articles-as-humans-do)。

**版权记忆句要会，绝对化表述要留意：**课件的原话是“AI-generated content does not hold copyright; however, it may infringe upon existing copyrights”。考试可按这句话记忆：生成物本身不当然有版权，但它可能复制或侵害已有作品。严格讨论还要看适用法域、人的创作贡献和具体使用方式，不能把课件短句当成全球统一结论。第 80 页举了慕尼黑法院处理 ChatGPT 生成受保护歌词的案件，说明训练或输出都可能出现具体版权争议；这是一个地区和事实特定的案例，不是所有 AI 生成内容都侵权。[Reuters 案例报道](https://www.reuters.com/world/german-court-sides-with-plaintiff-in-copyright-case-against-openai-2025-11-11/)。

第 78 页的东京演员工会案例补充了声音／肖像权益：训练前取得同意并付费、说明声音数据如何管理与披露；对已故演员的使用也要设置边界。[课件引用的新闻链接](https://japannews.yomiuri.co.jp/society/general-news/20261017-354108/)。

### 4. HHH 与 AI companion 的人身安全

第 79 页的 HHH 模型是三个检查问题：

- **Helpful：**是否理解用户目标，遵循合理指令，给出有用回答或提出相关问题？
- **Honest：**信息是否尽量准确，并说明不确定性、能力和限制？
- **Harmless：**是否避免偏见、侮辱、有毒内容和帮助危险行为？

第 81–85 页把这套原则用于 AI companion：以人为中心、先考虑“不造成伤害”；评估未成年人等脆弱群体可能承受的影响；不要让系统与未成年人模拟浪漫或性关系；发现绝望、自伤或暴力风险时，不要附和或升级危险想法，而应暂停互动、转介真人或求助渠道。产品要持续说明用户正在和 AI 互动，区分“模拟同理心”和真实关怀；避免用拟人化误导用户、用情绪强度和沉迷式循环延长互动，并设置年龄保护、休息提示和危机支持。

课件以 14 岁的 Sewell Setzer 与 Character.AI chatbot 的案例说明风险：孩子对拟人化 chatbot 产生强烈情感依赖，课件指出最后互动没有阻止其自伤想法。把它当作设计教训来记：**只看模型是否回答得像人不够，还要看脆弱用户是否可能被操纵、依赖或带向危险行为。**第 86–87 页最后提醒不要盲信生成式 AI，也不要沉迷。

### Course Evaluation 与考后分享

老师提醒填写学院发出的 Course Evaluation，希望大家参与以提高 response rate。他开玩笑地说别把课程写得“太简单”，因为未来课程可能因此变难；我把它作为课堂上的非正式提醒，不影响按实际体验填写评价。

考后 Transformer 项目分享预计约一小时，涉及十多个 FYP 项目的使用经验与工程问题。老师说这段选听内容不纳入 Quiz 2 或其他 assessment。

## 复习资料和后续笔记

这堂课的内容可以与已有 AIMS5702 笔记连起来看：

- [CNN 与反向传播](/blog/2026/2026-10-15-aims5702-cnn/)
- [Transformer](/blog/2026/2026-10-22-aims5702-transformer/)
- [GPU 编程、Triton 与 FlashAttention](/blog/2026/2026-11-12-aims5702-gpu-programming/)
