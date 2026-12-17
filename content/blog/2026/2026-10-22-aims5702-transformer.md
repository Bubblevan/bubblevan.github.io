---
schema: bubblevan/v1
id: blog-20261022-aims5702-transformer
content_kind: blog
title: "AIMS5702 第六讲：反向传播、感受野与 Transformer"
date: 2026-10-22
updated: 2026-11-05
status: draft
visibility: public
summary: "沿着课堂从梯度、卷积与残差网络走到自注意力和位置编码，并补充 Assignment 3 中 Linear + ReLU 的上游梯度与 batch 参数梯度。"
topics: [AIMS5702, Deep Learning, Backpropagation, CNN, ResNet, RNN, Transformer, Attention, ViT]
projects: []
aliases: []
authors: [bubblevan]
---

10 月 22 日的 AIMS5702 先从线性层和卷积层的梯度讲起，随后回顾 ResNet、感受野和 RNN，再进入 Transformer。课后八道 uReply 题也横跨这些主题：卷积输出尺寸与参数量、sigmoid 导数、ViT patch 数、感受野和自注意力复杂度。把题目放回知识链里看，它们分别在检查梯度怎样传递、局部运算怎样改变张量、序列模型怎样利用上下文，以及这些结构要付出多少计算。

这篇按这条依赖关系整理课件，卷积的基础动机可接着看[前一讲的 AIMS5702 CNN 笔记](/blog/2026/2026-10-15-aims5702-cnn/)，更早的图像输入与 MLP 内容在[深度学习基础笔记](/blog/2026/2026-09-24-aims5702-deep-learning-basics/)；这里重点补上反向传播、残差连接，以及从 CNN 的局部感受野过渡到 Transformer 的逻辑。

## 1. 反向传播到底在计算什么？

一次训练迭代可以拆成四件事：前向计算得到预测，损失函数把预测和目标变成标量，反向传播计算损失对参数的梯度，优化器再根据梯度更新参数。反向传播本身不更新权重；它沿计算图应用链式法则，把局部导数逐层组合起来。

```python
for x, target in loader:
    optimizer.zero_grad(set_to_none=True)
    logits = model(x)
    loss = loss_fn(logits, target)
    loss.backward()
    optimizer.step()
```

`zero_grad` 清掉上一次迭代累积在参数上的梯度；`backward()` 负责求导；`step()` 才执行参数更新。自动微分通常会保存前向过程所需的中间结果，反向计算结束后计算图可被释放。日常训练一般不需要每一步调用 `torch.cuda.empty_cache()`；PyTorch 的缓存分配器会复用显存。这里把录音里“清理内存”的说法具体区分为清零梯度、释放不再使用的计算图和显存缓存复用，三者不是同一件事。

### 链式法则如何变成逐层计算

先看两个函数复合：$y=f(x)$，$L=g(y)$。参数 $x$ 对损失的影响必须经过中间量 $y$，所以

$$
\frac{\partial L}{\partial x}
=\frac{\partial L}{\partial y}\frac{\partial y}{\partial x}.
$$

深度网络只是把这条关系重复很多次。前向传播从输入开始保存中间激活；反向传播从标量损失开始，先得到最后一层的梯度，再把它传给前一层。每层只需要知道自己的局部导数和从后面传来的上游梯度，不必一次性展开整张网络的巨大复合表达式。

![课件中的链式法则与逐层反向传播示意](/blog/2026/10-22/aims5702/transformer-slide-08-backprop-chain-rule.png)

*课件第 8 页：复合函数的导数可以沿网络层逐步传回。*

### 线性层的梯度从哪里来

令输入 $x\in\mathbb{R}^{d_{in}}$，权重 $W\in\mathbb{R}^{d_{out}\times d_{in}}$，偏置 $b\in\mathbb{R}^{d_{out}}$，线性层输出为

$$
y=Wx+b.
$$

假设反向传播已经给出上游梯度 $g_y=\partial L/\partial y$。对 $y$ 作微小变化：

$$
dy=W\,dx+dW\,x+db.
$$

损失的微分是 $dL=g_y^Tdy$。把 $dx$、$dW$ 和 $db$ 各自的系数收集起来，就得到

$$
\frac{\partial L}{\partial x}=W^Tg_y,\qquad
\frac{\partial L}{\partial W}=g_yx^T,\qquad
\frac{\partial L}{\partial b}=g_y.
$$

这三个式子分别回答：输入的每个方向对损失有多大影响；每个权重该往哪个方向改；偏置该如何改。若一个 batch 有 $B$ 个样本，权重共享于所有样本，因此各样本对 $W$ 的梯度会相加；若损失使用 batch mean，再整体除以 $B$。偏置梯度也按同样的 reduction 规则求和或取平均。

### 作业里的 Linear + ReLU：上游梯度怎样穿过这一层

AIMS5702 Assignment 3 把线性层和 ReLU 合在一个自定义层里，前向计算是

$$
Z=XW^T+b,\qquad A=\operatorname{ReLU}(Z),
$$

其中 $X\in\mathbb{R}^{B\times d_{in}}$，$W\in\mathbb{R}^{d_{out}\times d_{in}}$，$b\in\mathbb{R}^{d_{out}}$，所以 $Z,A\in\mathbb{R}^{B\times d_{out}}$。反向函数收到的 `output_gradient` 记作 $G_A=\partial L/\partial A$。它是后续计算传回来的上游梯度；在作业的测试器里，这个数组由测试代码提供，再交给 PyTorch 的 `backward` 作对照。它不是 Linear + ReLU 层自己计算的量。

要把梯度从 $A$ 传到 $Z$，应用链式法则并乘上 ReLU 的局部导数：

$$
G_Z=G_A\odot\mathbf{1}[Z>0].
$$

ReLU 把负数映射为 0，无法从输出还原原值；反向传播只计算局部导数。$Z>0$ 的位置让梯度通过，$Z\leq0$ 的位置按作业约定乘 0。对 ReLU 来说，也可以用前向输出 $A>0$ 构造同一张掩码。

之后分别对输入和参数求导：

$$
\frac{\partial L}{\partial X}=G_ZW,\qquad
\frac{\partial L}{\partial W}=G_Z^TX,\qquad
\frac{\partial L}{\partial b}=\sum_{r=1}^{B}G_{Z,r:}.
$$

形状能直接检查转置是否放对：$G_Z$ 是 $(B,d_{out})$，所以 $G_Z^TX$ 是 $(d_{out},B)(B,d_{in})=(d_{out},d_{in})$，与 $W$ 相同；偏置在前向时沿 batch 维广播，反向时便要把 $B$ 个样本的贡献沿第 0 维相加，得到 $(d_{out},)$。若上游梯度已包含 batch mean 的 $1/B$，这里不要再除一次；缩放由 loss 的 reduction 方式决定。

作业测试的第一组维度是 $B=3,d_{in}=4,d_{out}=8$：$X$ 为 $(3,4)$，$W$ 为 $(8,4)$，$G_Z$ 为 $(3,8)$。于是 $G_ZW$ 回到 $(3,4)$，$G_Z^TX$ 得到 $(8,4)$，`grad_z.sum(axis=0)` 得到 $(8,)$。这三个结果分别与输入、weight、bias 的形状对应。

作业接口也把梯度的去向分开：`input_gradients` 返回 `[grad_x]`，交给前一层继续反传；`param_gradients` 返回 `{'weight': grad_weight, 'bias': grad_bias}`，供优化器更新本层参数。用一个标量核对符号：$x=2,W=3,b=0$ 时，$a=6$；若 $L=(a-10)^2$，则 $\partial L/\partial a=-8$，ReLU 的导数为 1，于是 $\partial L/\partial W=-16$、$\partial L/\partial b=-8$、$\partial L/\partial x=-24$。负的 $\partial L/\partial x$ 表示若 $x$ 可调，局部增大 $x$ 会降低损失；神经网络的输入通常不是待优化参数，这个梯度是交给上一层的信号。

### 激活函数给反向传播增加什么

Sigmoid 将实数映射到 $(0,1)$。令 $\sigma(z)=1/(1+e^{-z})$，求导后可改写成只依赖函数输出的形式：

$$
\sigma'(z)=\frac{e^{-z}}{(1+e^{-z})^2}
=\sigma(z)(1-\sigma(z)).
$$

课堂题图把输入变量写作 $y$，选项 D 对应 $f(y)(1-f(y))$。这里的 $y$ 是 sigmoid 的输入记号，不要和前面线性层的输出向量 $y$ 混为一谈。

<details>
<summary>展开：uReply 的 sigmoid 导数题图</summary>

![uReply：sigmoid 导数](/blog/2026/10-22/aims5702/quiz-04-sigmoid-derivative.jpg)
</details>

ReLU 定义为 $\operatorname{ReLU}(z)=\max(0,z)$。输入为正时导数为 1，输入为负时导数为 0；在 $z=0$ 处不可导，框架会采用一个约定的次梯度，PyTorch 对 ReLU 在零点取 0。反向传播乘上这些局部导数，因此激活函数不只是前向过程里的非线性，也决定哪些梯度能通过。

## 2. 卷积的梯度为何会累加？

全连接层里的一个权重通常对应一个输入—输出连接；卷积核则在许多空间位置重复使用。一个卷积核元素会参与多个输出位置的计算，所以它收到的梯度是所有相关位置贡献的总和。反过来，一个输入像素也可能影响多个卷积输出；边缘位置受到的影响数会少于内部位置，padding 的设定也会改变哪些连接存在。

可以把卷积暂时看成一组局部乘加：每个输出只看输入的一个窗口，同一组核权重在窗口滑动时复用。反向求输入梯度时，把每个输出的上游梯度按对应权重传回输入窗口；反向求核梯度时，把窗口内的输入值乘以上游梯度，并在 batch 和空间位置上累加。这个局部连接结构解释了为什么卷积梯度计算既要考虑张量维度，也要考虑滑动窗口之间的重叠。

### 三道卷积题分别在检查什么

一维卷积在 dilation 为 1 时，输出长度为

$$
L_{out}=\left\lfloor\frac{L_{in}+2P-K}{S}\right\rfloor+1,
$$

其中 $L_{in}$ 是输入长度，$K$ 是 kernel size，$P$ 是每侧 padding，$S$ 是 stride。题图给出 $45,5,2,3$，所以

$$
L_{out}=\left\lfloor\frac{45+2\times2-5}{3}\right\rfloor+1=15.
$$

答案是 C。整数除法要向下取整；窗口不能以不完整的方式再多滑一步。

二维卷积的空间尺寸对高度和宽度分别套同一条公式。$128\times128$ 输入经过 $5\times5$、stride 1、padding 0 的卷积后，每边变为 $128-5+1=124$，输出空间大小是 $124\times124$，答案 C。

若有 $C_{in}$ 个输入通道、$C_{out}$ 个输出通道，kernel 为 $K_h\times K_w$，带 bias 的参数量是

$$
C_{out}(C_{in}K_hK_w+1).
$$

题图中的 $C_{in}=3$、$C_{out}=96$、$K_h=K_w=3$，权重数为 $3\times3\times3\times96=2592$，再为 96 个输出通道各加一个 bias，总计 $2688$，答案 D。

<details>
<summary>展开：三道卷积题的 uReply 题图</summary>

![uReply：一维卷积输出长度](/blog/2026/10-22/aims5702/quiz-01-conv1d-output.jpg)

![uReply：二维卷积参数量](/blog/2026/10-22/aims5702/quiz-02-conv-parameter-count.jpg)

![uReply：二维卷积输出分辨率](/blog/2026/10-22/aims5702/quiz-03-conv2d-output.jpg)
</details>

## 3. 深层网络为什么加入残差连接？

把许多卷积层串起来，并不保证训练误差随深度增加而下降。深层普通网络可能出现退化现象：网络更深后，优化反而更难，训练误差没有达到浅层网络的水平。这和过拟合要区分：过拟合通常表现为训练误差继续下降而验证误差变差；退化问题关注的是训练本身变难。

ResNet 在一段变换 $F(x)$ 外加一条恒等捷径，输出写成

$$
y=F(x;\theta)+x.
$$

如果目标映射接近恒等映射，网络可以让残差分支 $F$ 学到接近零的修正，而不用多层变换精确地互相抵消。更直接地看梯度：

$$
\frac{\partial L}{\partial x}
=\left(J_F(x)+I\right)^T\frac{\partial L}{\partial y},
$$

其中 $J_F$ 是残差分支对输入的 Jacobian，$I$ 来自跳接路径。梯度因此有一条不经过 $F$ 内部层的直接项。它改善了深层网络的优化条件，但不保证任意网络、任意初始化都不会梯度消失或训练失败。

![ResNet 残差块：变换分支与恒等捷径相加](/blog/2026/10-22/aims5702/transformer-slide-35-residual-block.png)

## 4. 感受野为何限制 CNN 的长距离建模？

感受野是一个输出位置能够依赖的输入区域。对连续的 $3\times3$、stride 1、无 dilation 卷积，每增加一层，感受野边长增加 2：第一层是 3，第二层是 5，第三层是 7。一般地，若所有层 stride 都为 1，叠 $L$ 层后边长为 $1+2L$；16 层得到 $33\times33$。深度会扩大上下文，但增长速度有限。

更通用的递推式能同时处理卷积和池化。令 $r_l$ 表示第 $l$ 层一个位置覆盖的输入边长，$j_l$ 表示该层相邻位置在原输入上相隔多少格，初始为 $r_0=j_0=1$。kernel 为 $k_l$、stride 为 $s_l$、dilation 为 $d_l$ 时，

$$
r_l=r_{l-1}+(k_l-1)d_lj_{l-1},\qquad
j_l=j_{l-1}s_l.
$$

对于额外的一层 $3\times3$、stride 1 卷积，$j=1$，所以感受野每个维度增加 2，课堂题答案 C。对 $2\times2$、stride 2 pooling，新的感受野是 $r+ j$，采样间隔则变成 $2j$。课堂选择题用“每次 pooling 感受野扩大一倍”概括下采样带来的尺度变化，答案 A；严格计算具体边长时，应使用递推式，不能把每一种网络里的数值都机械地乘 2。

![课件给出的卷积深度、pooling 与感受野变化示例](/blog/2026/10-22/aims5702/transformer-slide-37-receptive-field.png)

<details>
<summary>展开：两道感受野 uReply 题图</summary>

![uReply：额外增加一层 3×3 卷积的感受野变化](/blog/2026/10-22/aims5702/quiz-06-conv-receptive-field.jpg)

![uReply：2×2、stride 2 pooling 与感受野尺度](/blog/2026/10-22/aims5702/quiz-07-pooling-receptive-field.jpg)
</details>

CNN 的局部运算适合利用相邻像素的结构；若两个相关位置相距很远，信息需要经过更多层或下采样路径才能相互影响。RNN 把序列位置逐步传到隐藏状态，早期位置的信息可能要经过很多次递归更新才能影响末尾输出。课件借 RNN、LSTM 引到 Transformer：LSTM 的门控和 cell state 提供了保留信息的路径，但计算仍按时间步递归；自注意力则允许一个 token 在一层里直接读取其他 token 的表示。RNN 的状态递推和时间反传可以对照 [AIMS5710 的 RNN 课程记录](/blog/2026/2026-10-13-aims5710-rnn/)继续复习。

![课件中的 RNN 与 LSTM 序列结构，作为进入 Transformer 前的回顾](/blog/2026/10-22/aims5702/transformer-slide-43-rnn-lstm-bridge.png)

小红帽故事里的远距离指代是课堂给出的直觉例子：理解当前词时，相关线索未必就在它前一个位置。注意力可以在计算上直接建立这种跨位置连接；它并不自动“理解”指代，仍需通过训练学会哪些位置相关。

![课件用故事中的跨句线索引出长距离依赖](/blog/2026/10-22/aims5702/transformer-slide-55-long-range-context.png)

## 5. 自注意力怎样把上下文变成向量？

先区分一般 attention 与 self-attention。一般 attention 有一组 query，以及另一组提供 key/value 的上下文；self-attention 则从同一段序列 $X$ 生成 query、key 和 value。它们来自相同输入，但不是同一个张量的简单改名，而是经过不同的可学习投影：

$$
Q=XW_Q,\qquad K=XW_K,\qquad V=XW_V.
$$

可以把 query 看作当前位置正在寻找的内容，把 key 看作各位置可供匹配的特征，把 value 看作匹配后要汇总的信息。这是帮助记忆的功能解释；实际向量由训练得到的矩阵投影，不对应人类可读的标签。

对每个 query 与所有 key 做点积，得到相关性分数；除以 $\sqrt{d_k}$ 后逐行 softmax，再用权重加权求和 values：

$$
\operatorname{Attention}(Q,K,V)
=\operatorname{softmax}\!\left(\frac{QK^T}{\sqrt{d_k}}\right)V.
$$

若序列长度为 $N$，则 $QK^T$ 是 $N\times N$ 矩阵。矩阵第 $i$ 行经过 softmax 后，描述第 $i$ 个 query 分配给所有 key 的权重，行和为 1；乘以 $V$ 后，第 $i$ 个输出成为所有 value 的加权平均。缩放因子 $\sqrt{d_k}$ 用来控制点积随维度增大的幅度，避免 logits 过大而使 softmax 饱和。

![课件把注意力拆成相似度、softmax 权重和 value 加权汇总三步](/blog/2026/10-22/aims5702/transformer-slide-60-attention-steps.png)

![缩放点积注意力的 Q、K、V 矩阵表达式](/blog/2026/10-22/aims5702/transformer-slide-66-scaled-dot-product.png)

### 多头注意力为什么要做多组投影

单头注意力只用一套投影计算一张注意力图。多头注意力让不同 head 使用各自的 $W_Q^{(h)},W_K^{(h)},W_V^{(h)}$，分别计算结果，再拼接并投影回模型维度：

$$
\operatorname{head}_h=\operatorname{Attention}
(QW_Q^{(h)},KW_K^{(h)},VW_V^{(h)}),\qquad
\operatorname{MHA}=\operatorname{Concat}(\operatorname{head}_1,\ldots,\operatorname{head}_H)W_O.
$$

不同 head 可以学习不同的匹配模式，但不能仅凭可视化就断言每个 head 都对应一个稳定、可命名的语言功能。课件图中多组输出沿特征维拼接，最终仍回到每个 token 的表示。

![多头注意力用不同投影并行计算，再拼接结果](/blog/2026/10-22/aims5702/transformer-slide-78-multi-head.png)

一个 Transformer Encoder Layer 通常把多头注意力和逐 token 的前馈网络串起来。注意力子层负责位置之间的信息交换；前馈网络对每个位置分别做相同的特征变换，例如 $\operatorname{FFN}(z)=\phi(zW_1+b_1)W_2+b_2$，本身不在 token 之间混合信息。课件最后的结构图展示了这两部分；Add & Norm 和 Dropout 被标为后续讲解内容，因此这里先记住数据流，不把它们当成本讲已推导完的机制。

![课件中的 Transformer Encoder Layer 与 PyTorch 配置示例](/blog/2026/10-22/aims5702/transformer-slide-98-encoder-layer.png)

## 6. 为什么 Transformer 必须知道 token 的位置？

self-attention 的相似度计算不会因为输入序列原先的排列顺序而自动获知“谁在前、谁在后”。不加位置特征时，如果把 token 和对应表示一起置换，输出也只会按同样方式置换；注意力本身不提供序列顺序。语言中交换词序可能改变句意，因此模型需要额外的位置信息。

课件先展示简单的位置编号，再转到位置编码。把 token embedding $e_i$ 与位置向量 $p_i$ 相加，得到 $x_i=e_i+p_i$，之后才送进注意力层。这样 Q/K/V 投影都能使用包含词义和位置的信息。

文本进入模型前还要经过 tokenizer：原始字符串被切成 token，转成 token ID，再由 embedding table 映射成向量；位置向量与这些向量组合后，才进入 Transformer。模型产生的仍是隐藏向量，语言模型头再把它投影为词表 logits，选出下一个 token ID，最后由 tokenizer 解码。注意力里的 $V$ 是上下文表示，不会直接变回可读文本。

![位置向量与 token embedding 相加后进入 Transformer Encoder](/blog/2026/10-22/aims5702/transformer-slide-89-add-position.png)

![课件对没有位置编码时置换行为的说明](/blog/2026/10-22/aims5702/transformer-slide-83-position-invariance.png)

正弦位置编码用不同频率的正弦、余弦组成位置向量。对偶数维 $2i$ 与奇数维 $2i+1$，原始 Transformer 的定义为

$$
PE(pos,2i)=\sin\!\left(\frac{pos}{10000^{2i/d_{model}}}\right),\qquad
PE(pos,2i+1)=\cos\!\left(\frac{pos}{10000^{2i/d_{model}}}\right).
$$

低维度变化较快，高维度变化较慢；整个向量以确定的方式编码位置，不需要训练一张固定长度的位置查找表。对同一组正弦—余弦频率，两个位置向量的内积可以写成相对距离的函数：

$$
PE(i)^TPE(j)=\sum_k\cos\bigl(\omega_k(i-j)\bigr).
$$

这条性质只是在描述正弦位置向量彼此的点积。经过 token 内容和可学习投影后，实际 attention score 还依赖词向量、投影矩阵和上下文，并不只是位置差。

![多频率正弦与余弦形成的位置编码向量](/blog/2026/10-22/aims5702/transformer-slide-92-sinusoidal-position.png)

![正弦位置编码向量的内积可写成相对位置差的函数](/blog/2026/10-22/aims5702/transformer-slide-94-relative-offset.png)

RoPE（Rotary Position Embedding）采用另一种方式：按位置和维度频率，将 query 与 key 的二维分量对旋转。旋转角随位置变化；在一致的旋转约定下，两个位置的 query/key 点积会带入它们的相对位移。它作用在注意力里的 Q/K 表示上，不能简单描述成把原始词 embedding 整体旋转。

![RoPE 按位置旋转 query 和 key 的成对维度](/blog/2026/10-22/aims5702/transformer-slide-96-rope.png)

## 7. 这些结构的计算成本怎样比较？

序列长度为 $N$、特征维度为 $D$ 时，形成 $QK^T$ 需要 $O(N^2D)$ 运算，计算权重后的 $AV$ 也需要 $O(N^2D)$。因此，uReply 题问 self-attention 的序列交互项时，答案是 C：$O(N^2D)$。

这不是完整 Transformer 层的全部开销。把输入映射成 Q/K/V、再把多头输出映射回来，通常还需 $O(ND^2)$；Transformer 的前馈子层也常为 $O(ND^2)$ 量级（当隐藏宽度与 $D$ 成比例时）。注意力分数矩阵本身是 $N\times N$，其激活存储为 $O(N^2)$；这和模型权重所需空间不是一回事。序列长度翻倍时，注意力交互项约增至四倍，这是长上下文成本迅速上升的原因之一。

![课件比较全连接层与自注意力的运算规模](/blog/2026/10-22/aims5702/transformer-slide-69-complexity.png)

<details>
<summary>展开：self-attention 复杂度 uReply 题图</summary>

![uReply：self-attention 关于序列长度 N 与特征维度 D 的时间复杂度](/blog/2026/10-22/aims5702/quiz-08-attention-complexity.jpg)
</details>

这里和 CNN 的比较是结构上的取舍：卷积的计算局部、参数共享，扩大远程信息交互需要堆层或下采样；自注意力可以在一层里连接任意两个 token，但需要计算并保存两两交互。Transformer 不是“没有成本的全局感受野”，而是把局部传播路径换成了更直接、随序列长度平方增长的交互。

### ViT 如何把图片变成序列

Vision Transformer（ViT）把图像切成不重叠 patch，再把每个 patch 展平并投影成 token embedding。$224\times224$ 图像按 $16\times16$ patch 切分时，每边有 $224/16=14$ 个 patch，一共 $14\times14=196$ 个图像 token；如果再加一个 `[CLS]` token，输入 Transformer 的序列长度就是 197。

每个 RGB patch 展平后有 $16\times16\times3=768$ 个数，再经线性投影映射到模型维度。题图问的是“不计 `[CLS]` 的 patch 序列长度”，所以答案 A：196；768 是单个 patch 展平后的维数，不是 patch 数。

<details>
<summary>展开：ViT patch 数 uReply 题图</summary>

![uReply：224×224 图像按 16×16 patch 切分](/blog/2026/10-22/aims5702/quiz-05-vit-patch-count.jpg)
</details>

## 本讲 uReply 完整题面与选项

下列是 10 月 22 日课堂 uReply 题目。原题截图已分别放在对应知识点的小节中；这里补上文字题干、全部选项和答案，便于搜索与复习。

<details>
<summary>展开：8 道 uReply 题目全文</summary>

**1. 1D convolution output width**  
A 1D convolutional layer processes an input sequence of length $W_{in}=45$ using a kernel of size $K=5$, padding $P=2$, and stride $S=3$. What is the resulting output width $W_{out}$?

- A. 13
- B. 14
- C. 15
- D. 16

答案：**C（15）**。$\lfloor(45+2\times2-5)/3\rfloor+1=15$。

**2. 2D convolution parameter count**  
Consider a convolutional layer with input channels $C^{(l)}=3$, output channels $C^{(l+1)}=96$, and kernel size $K=3$. If bias is enabled, what is the number of parameters (including bias) in this layer?

- A. 864
- B. 960
- C. 2592
- D. 2688

答案：**D（2688）**。权重有 $3\times3\times3\times96=2592$ 个，再加 96 个 bias。

**3. 2D convolution output resolution**  
Consider a 2D convolutional layer with input resolution $H_{in}=128$, $W_{in}=128$, kernel size $K=5$, stride $S=1$, and padding $P=0$. What are the dimensions of the output tensor resolution $H_{out}\times W_{out}$?

- A. $128\times128$
- B. $126\times126$
- C. $124\times124$
- D. $64\times64$

答案：**C（$124\times124$）**。每个空间维度为 $128-5+1=124$。

**4. Sigmoid derivative**  
Given a sigmoid activation function defined as $f(y)=1/(1+e^{-y})$, what is its derivative evaluated in terms of $f(y)$?

- A. $f(y)f(y)(1-f(y))$
- B. $1-f(y)f(y)$
- C. $(1-f(y))(1-f(y))$
- D. $f(y)(1-f(y))$

答案：**D**。$f'(y)=f(y)(1-f(y))$。

**5. ViT patch sequence length**  
Given an input image of size $224\times224\times3$, a Vision Transformer (ViT-B/16) splits the image into non-overlapping patches of size $16\times16\times3$. What is the resulting sequence length, excluding the `[CLS]` token?

- A. 196
- B. 197
- C. 256
- D. 768

答案：**A（196）**。每边有 $224/16=14$ 个 patch，共 $14^2=196$ 个；加上 `[CLS]` 才是 197。

**6. Receptive field of stacked convolutions**  
If a convolutional network uses $3\times3$ convolution layers exclusively (without pooling), how much does the receptive field increase in each dimension with each additional convolutional layer?

- A. Doubles in size
- B. Increases by 1
- C. Increases by 2
- D. Increases by 3

答案：**C**。stride 为 1 时，每增加一层 $3\times3$ 卷积，感受野边长增加 2。

**7. Receptive field and pooling**  
How does the receptive field scale with respect to the number of $2\times2$ pooling layers (with stride 2)?

- A. Doubles in size
- B. Increases by 1
- C. Increases by 2
- D. Increases by 3

答案：**A**。这是题目对 stride-2 下采样带来的尺度变化的概括；具体网络的感受野边长仍应按 kernel、stride 和前一层采样间隔逐层递推。

**8. Self-attention time complexity**  
What is the time complexity of self-attention with respect to the sequence length $N$ and feature dimension $D$?

- A. $O(N^2D^2)$
- B. $O(N\log N)$
- C. $O(N^2D)$
- D. $O(ND^2)$

答案：**C**。$QK^T$ 和注意力权重乘 $V$ 的 token 间交互项均为 $O(N^2D)$。

</details>

## 本讲留下的知识边界

我把这讲记成一条具体的模型设计链：反向传播用局部导数和链式法则训练参数；卷积通过局部连接和权重共享处理网格数据；残差路径帮助深层网络优化；卷积和递归结构传递远距离信息需要多步；自注意力用 $QK^T$ 在 token 间直接建立联系，同时带来 $N^2$ 级的交互成本；位置编码则补上注意力本身没有的顺序信息。

课件最后一页已经展示 Encoder Layer，但把 Add & Norm、Dropout 留到后续内容。八道 uReply 题适合作为计算和概念检查；它们本身不能证明考试只考这些点。下一步可以把下一讲的层结构与本篇 Q/K/V、位置编码接起来，再补全 Transformer block 的残差、归一化和前馈网络。
