---
schema: bubblevan/v1
id: blog-20261112-aims5702-gpu-programming
content_kind: blog
title: "AIMS5702 第九讲：GPU 编程、Triton 与 FlashAttention"
date: 2026-11-12
updated: 2026-11-20
status: draft
visibility: public
summary: "从 CPU/GPU 的执行差异出发，梳理 SIMD、CUDA 的线程层级、显存访问与算子融合，再推导 Triton 和 FlashAttention 如何减少数据移动。"
topics: [AIMS5702, GPU Programming, CUDA, SIMD, SIMT, Triton, FlashAttention]
projects: []
aliases: []
authors: [bubblevan]
---

11 月 12 日的 AIMS5702 第九讲围绕 GPU 编程展开。课程先回看并行计算从 CPU 多线程、SIMD 到 CUDA SIMT 的变化，再把 GPU 的线程组织、内存层级和自定义算子连起来，最后用 Triton 与 FlashAttention 说明：高性能计算不只取决于做了多少算术，也取决于数据在处理器和显存之间移动了多少次。

## 先把问题说清：为什么要写 GPU 程序

AlexNet 在 2012 年展示了 GPU 对深度学习计算的推动作用。GPU 的并行吞吐量适合大量相似的数值运算；CUDA 则让开发者能编写在 GPU 上执行的通用计算程序。课程把这条发展线延伸到如今的 CUDA C++ 和 Triton：开发者可以针对工作负载写自定义 kernel，或融合多个操作，避免框架逐个调用通用算子造成的调度和内存开销。

![第 4 页：从图形处理器到通用 GPU 计算](/blog/2026/11-12/aims5702-gpu-slide-p4.png)

## 从多线程、SIMD 到 SIMT

CPU 多线程让多个执行线程并行工作，但线程调度、同步、锁和内存访问都会增加开销。对规则的数值任务，另一种做法是 SIMD（Single Instruction, Multiple Data）：一条指令同时作用于一组数据，例如一次向量指令并行处理多个加法。

SIMD 的限制是程序必须适合硬件向量宽度和规则的数据布局；遇到分支时，不同数据走不同路径，也不容易保持所有运算通道都忙。CUDA 采用 SIMT（Single Instruction, Multiple Threads）编程模型：程序员写出许多相似的线程，每个线程处理不同数据；硬件再把线程组织为 warp，共同执行指令。

NVIDIA CUDA 中一个 warp 通常含 32 个线程。若同一个 warp 内的线程走不同分支，硬件通常需要分别执行各分支并屏蔽当前不适用的线程，分支发散会降低并行效率。因此，GPU kernel 的数据划分和分支结构都可能影响速度。

**课堂 uReply｜Warp 宽度**

> In an NVIDIA GPU, a warp typically consists of how many threads executing the same stream of instructions simultaneously?
>
> A. 4 threads　B. 16 threads　C. 32 threads　D. 64 threads

答案：**C，32 threads**。这是 NVIDIA CUDA 的典型 warp 宽度；同一 warp 中的线程以 SIMT 方式执行同一指令流。

![uReply 题目：NVIDIA GPU 的 warp 通常包含多少个线程](/blog/2026/11-12/ureply-warp.jpg)

**课堂 uReply｜分支发散时的执行路径**

> How does CUDA handle conditional branching where threads within the same warp take different execution paths?
>
> A. By dynamically splitting the warp into independent hardware cores instantly
>
> B. Via execution masking by the compiler, serializing the execution of both branches
>
> C. By running branches concurrently on separate L2 caches
>
> D. Branching has zero performance penalty on modern GPUs

答案：**B**。当 warp 内线程走向不同分支时，执行会用谓词/活动线程掩码让适用的 lane 执行当前路径，再处理另一条路径；这通常使分支不能像两组独立线程那样同时前进，因而可能降低吞吐量。题目把 masking 归到 compiler，简化了实际硬件机制；关键是理解分支路径受 lane mask 控制，并可能被分段执行。

![uReply 题目：同一 warp 内线程走不同分支时 CUDA 如何处理](/blog/2026/11-12/ureply-cuda-divergence.jpg)

![第 28 页：SIMD 与 GPU 并行执行模型的比较](/blog/2026/11-12/aims5702-gpu-slide-p28.png)

![第 37 页：SIMT 以线程为编程单位，由硬件组织并行执行](/blog/2026/11-12/aims5702-gpu-slide-p37.png)

## CUDA 的执行层级：线程、线程块、网格和 SM

CUDA kernel 是由许多线程并行执行的 GPU 函数。线程组成 block，block 组成 grid；每个线程可用内建索引确定自己负责的数据位置。GPU 由多个 Streaming Multiprocessor（SM）组成，block 会被分派到 SM 上执行。同一个 block 的线程可以使用该 SM 上的共享内存协作；一个 SM 会调度其中多个 warp。

需要避免一个常见误解：warp 是线程执行与调度的分组，block 是可分派到 SM 的工作单元；不是“每个 warp 固定占用一个 SM”。一个 SM 通常会驻留并调度多个 warp，实际数量受寄存器、共享内存和硬件资源限制。

**课堂 uReply｜Hopper 的矩阵计算单元**

> Which hardware component in an NVIDIA Hopper (H100) Streaming Multiprocessor (SM) is specifically optimized to accelerate matrix calculations?
>
> A. Arithmetic Logic Unit (ALU)　B. Warp Scheduler　C. Tensor Core　D. Threads

答案：**C，Tensor Core**。Hopper SM 中的 Tensor Core 专门加速矩阵乘加等矩阵运算；warp scheduler 负责调度 warp，线程则是执行模型中的工作单位。

![uReply 题目：Hopper（H100）SM 中专门加速矩阵运算的硬件](/blog/2026/11-12/ureply-tensor-core.jpg)

![第 48 页：CUDA 的线程、warp、block、grid 与 SM 组织](/blog/2026/11-12/aims5702-gpu-slide-p48.png)

### 一维向量加法：索引和边界检查

假设两个长度为 \(n\) 的向量相加。每个 GPU 线程先算出全局索引：

    i = blockIdx.x * blockDim.x + threadIdx.x

然后只在索引仍位于输入范围内时读写数据：

    if i < n:
        c[i] = a[i] + b[i]

例如 \(n=10{,}000\)，每个 block 有 256 个线程，则需要

$$
\left\lceil\frac{10{,}000}{256}\right\rceil=40
$$

个 block，总共启动 \(40\times256=10{,}240\) 个线程。最后一个 block 中有 240 个线程的索引越过数组末尾，所以边界检查不可省略，否则会发生越界读写。

**课堂 uReply｜一维全局索引**

> When launching a CUDA kernel with `add<<<grid_size, block_size>>>`, what is the correct formula to calculate the global linear index (i) for a 1D vector?
>
> A. `int i = blockIdx.x + threadIdx.x;`
>
> B. `int i = threadIdx.x * blockDim.x + blockIdx.x;`
>
> C. `int i = blockIdx.x * blockDim.x + threadIdx.x;`
>
> D. `int i = gridDim.x * blockIdx.x + threadIdx.x;`

答案：**C**。`blockIdx.x` 给出 block 编号，乘以每个 block 的线程数 `blockDim.x` 得到该 block 的起始偏移，再加上线程在 block 内的编号 `threadIdx.x`。还需用 `i < n` 处理最后一个 block 的越界线程。

![uReply 题目：CUDA 一维向量的全局线性索引公式](/blog/2026/11-12/ureply-global-index.jpg)

![第 60 页：向量加法的 kernel 索引与边界检查](/blog/2026/11-12/aims5702-gpu-slide-p60.png)

二维数据也按相同原则计算位置。若线程得到行索引 \(r\) 和列索引 \(c\)，行主序数组中的线性偏移为

$$
\operatorname{offset}=r\times \operatorname{width}+c.
$$

block 大小要与硬件资源和任务规模相匹配。课件提到线程数通常取 32 的倍数，128、256、512 是常见选择；具体选择仍应看寄存器、共享内存占用和实际测量结果。

**课堂 uReply｜为什么 block size 常取 32 的倍数**

> Why is it heavily recommended in practice to choose CUDA block sizes as a multiple of 32?
>
> A. To prevent wasted threads within warps
>
> B. To bypass global memory capacity limits
>
> C. Because the maximum grid dimensionality is strictly 32
>
> D. To force the compiler to compile using PyCUDA instead of NVCC

答案：**A**。warp 宽度通常为 32，block 线程数取 32 的倍数能让 block 中的线程完整组成若干 warp，避免 block 内最后一个 warp 仅有部分有效线程。对整个 grid 最后一个 block 的尾部数据，仍可能有无效 lane，因此仍需边界 mask；block size 也要结合资源占用和性能实测选择。

![uReply 题目：实践中为什么建议 CUDA block size 取 32 的倍数](/blog/2026/11-12/ureply-block-size.jpg)

## GPU 内存层级：很多时候瓶颈是搬数据

CPU 是 host，GPU 是 device；两者有各自的处理器和内存。数据要在主机与设备之间传输，kernel 也需要启动，因此很小的任务可能被传输和启动成本主导。GPU 的全局内存（HBM）容量较大，但访问延迟较高，频繁读写也会占用显存带宽。

可先用下面的层次记忆：

- **寄存器**：线程私有，速度快，数量有限。
- **共享内存**：由程序显式管理，位于 SM 上，可供同一 block 的线程协作和复用数据。
- **L1 cache**：靠近 SM，由硬件管理缓存；它与共享内存是不同的存储机制。
- **L2**：多个 SM 共享的缓存。
- **全局显存 HBM**：容量较大，张量通常驻留于此，但反复读写会消耗带宽。

![第 65 页：GPU 的片上缓存与全局显存层级](/blog/2026/11-12/aims5702-gpu-slide-p65.png)

如果计算主要受显存带宽限制，那么减少数据搬运可能比减少几次乘加更有效。以

$$
a+b\times c+d\times e
$$

为例，若拆成两次乘法和两次加法，四个独立操作各自读输入、写中间结果，共约 12 次逐元素读写；若融合为一个 kernel，则读取 \(a,b,c,d,e\) 五个值并写出一个结果，共约 6 次逐元素读写。融合减少了中间张量写回 HBM 的流量，也减少了 kernel 启动次数。

![第 62 页：带宽受限任务中，自定义融合算子可以减少内存访问](/blog/2026/11-12/aims5702-gpu-slide-p62.png)

这是一个数据访问次数的简化比较；真实程序还会受到缓存命中、数据布局、算子实现和硬件等因素影响。算子融合也会增加单个 kernel 的复杂度，需在具体设备上测量收益。

## Triton：用张量块表达 GPU kernel

Triton 以 Python 风格编写 GPU kernel，但仍需明确每个 program 处理的数据区间，并为越界位置创建 mask。下面用一维向量加法概括课件中的流程：

    pid = tl.program_id(0)
    offsets = pid * BLOCK + tl.arange(0, BLOCK)
    mask = offsets < n
    x = tl.load(x_ptr + offsets, mask=mask, other=0)
    y = tl.load(y_ptr + offsets, mask=mask, other=0)
    tl.store(out_ptr + offsets, x + y, mask=mask)

这里每个 program 处理一段连续元素；mask 同时保护 load 和 store。Triton 编译器会把这种块状表达映射到 GPU 执行。它降低了编写自定义 kernel 的门槛，但并不意味着开发者可以忽略访存、并行划分和正确性。

**课堂 uReply｜Triton 的显式 mask**

> In Triton kernels, why is an explicit mask required when loading/storing data vectors (e.g., `tl.load(a + offsets, mask=mask)`)?
>
> A. To prevent out-of-bounds memory errors.
>
> B. To encrypt the data stream passing through the L2 cache.
>
> C. To switch between FP32 and FP64 precision automatically.
>
> D. To satisfy Python syntax requirements for loop unrolling.

答案：**A**。当张量长度不是 `BLOCK` 的整数倍时，最后一个 program 的部分 `offsets` 会超出有效范围。传给 `tl.load` 和 `tl.store` 的 mask 让越界 lane 不访问内存；load 还可用 `other` 指定无效 lane 的填充值。

![uReply 题目：Triton load/store 为什么需要显式 mask](/blog/2026/11-12/ureply-triton-mask.jpg)

![第 68 页：用 Triton 的 program、offset 与 mask 执行张量运算](/blog/2026/11-12/aims5702-gpu-slide-p68.png)

## FlashAttention：分块计算，避免物化完整注意力矩阵

标准 attention 的主要步骤是

$$
S=\frac{QK^\top}{\sqrt{d_k}},\qquad
P=\operatorname{softmax}(S),\qquad
O=PV.
$$

在因果语言模型中，通常还会在 softmax 前对未来位置施加 causal mask；训练时也可能加入 dropout。朴素实现会先把 \(N\times N\) 的分数矩阵 \(S\) 和概率矩阵 \(P\) 写入 HBM，再读取它们完成后续操作。序列长度 \(N\) 增长时，这些中间矩阵的存储和读写会成为显著成本。

![第 74 页：标准 attention 的矩阵乘法、softmax 与中间矩阵](/blog/2026/11-12/aims5702-gpu-slide-p74.png)

FlashAttention 的核心是把 Q、K、V 分块，让分数和概率尽量留在 GPU 的片上 SRAM / shared memory 中，分块完成计算并累积输出，避免将完整的 \(N\times N\) 中间结果反复写回 HBM。它以分块与在线归一化换取较少的显存流量；并没有改变 attention 的数学结果。其主要矩阵乘法仍需 \(O(N^2d)\) 算术量，序列长度方向仍是二次复杂度；优化重点是降低 HBM 读写和避免保存完整的 \(N\times N\) 分数、概率中间矩阵。

关键难点是 softmax 不能把各块分别归一化后直接拼起来。不同块的指数项必须相对于同一个全局最大值缩放。对每个 query 行，逐块维护运行最大值 \(m\)、指数和 \(l\) 和加权输出 \(o\)。初始化为

**课堂 uReply｜Online Softmax 如何跨块计算**

> How does Online Softmax solve the block-tiling problem in FlashAttention?
>
> A. By running softmax on the CPU instead of the GPU
>
> B. By recording and updating running values separately across blocks
>
> C. By discarding values smaller than the average token weight
>
> D. By computing global tensor shapes before kernel invocation

答案：**B**。每处理一个 tile，就更新运行最大值、指数归一化和以及加权 value 累积量。这样能保持数值稳定并合并各块贡献，不必先把完整的注意力分数矩阵写入 HBM。

![uReply 题目：Online Softmax 如何解决 FlashAttention 的分块问题](/blog/2026/11-12/ureply-online-softmax.jpg)

$$
m_0=-\infty,\qquad l_0=0,\qquad o_0=0.
$$

对第 \(j\) 个 key/value 块，先计算分数块 \(S_j=Q_{\mathrm{tile}}K_j^\top/\sqrt{d_k}\)，并在需要时对分数施加 mask。再更新稳定的运行最大值和缩放因子：

$$
m_j=\max\!\left(m_{j-1},\operatorname{rowmax}(S_j)\right),
\qquad
\alpha_j=\exp(m_{j-1}-m_j).
$$

以新的最大值为基准计算当前块的指数权重：

$$
P_j=\exp(S_j-m_j).
$$

旧块的累积量要乘上 \(\alpha_j\)，换算到新的最大值基准；当前块贡献则加进来：

$$
l_j=\alpha_j l_{j-1}+\operatorname{rowsum}(P_j),
\qquad
o_j=\alpha_j o_{j-1}+P_jV_j.
$$

遍历完所有块后，输出为

$$
O=\frac{o_{\mathrm{final}}}{l_{\mathrm{final}}}.
$$

这些量按 query 行分别维护。公式的直觉是：每当新块包含更大的分数，就把此前的指数和与加权输出按新最大值重新缩放，再合并新块；因此即使块是分开处理，结果仍与对完整分数行做稳定 softmax 一致。

**课堂 uReply｜分块 softmax 的数学难点**

> What is the main mathematical challenge when attempting to tile softmax computations across separate blocks in FlashAttention?
>
> A. Softmax has a negative derivative everywhere.
>
> B. Softmax is not an associative property
>
> C. Softmax cannot be evaluated using floating-point numbers.
>
> D. Exponential terms may encounter division by zero on GPU accelerators.

答案：**B**。这里的准确理解是：不能把每个 tile 各自归一化后的 softmax 结果直接拼接，因为各块的分母必须对应整行的统一归一化常数。在线算法通过可更新的统计量 \((m,l,o)\) 合并各块；因此题目所说“not an associative property”是在表达“局部 softmax 结果不能直接独立拼接”，并非否定上面的运行统计量合并公式。

![uReply 题目：FlashAttention 跨 block 分块计算 softmax 的数学难点](/blog/2026/11-12/ureply-tile-softmax.jpg)

![第 80 页：分别对分块做 softmax 后不能直接拼成全局 softmax](/blog/2026/11-12/aims5702-gpu-slide-p80.png)

![第 81 页：在线 softmax 的运行最大值与指数和递推](/blog/2026/11-12/aims5702-gpu-slide-p81.png)

### 课件展示的性能结果

课件中 GPT-2 attention 的一组比较显示，FlashAttention 将该设置下的 HBM 读写量从 40.3 GB 降至 4.4 GB，运行时间从 41.7 ms 降至 7.3 ms。此处记录的是课件所列实验设置下的数字，不应直接外推为所有模型、序列长度和 GPU 上的固定加速比。

![第 83 页：课件所列 GPT-2 attention 的计算量、HBM 读写和运行时间比较](/blog/2026/11-12/aims5702-gpu-slide-p83.png)

老师说明，本课程关注 attention 的矩阵乘法和 softmax；FlashAttention 论文中 causal masking 与 dropout 的具体内部处理不作为本课程的考查重点。复习时要理解在线 softmax 怎样跨块维护归一化统计量，以及减少 HBM 中间结果读写的原因。

## 课堂安排与复习提示

本讲开头先回顾前一周的 AI ethics uReply 概念题，之后进入 GPU 编程。题目原文和截图已收在[模型推理与 AI ethics 笔记](/blog/2026/2026-10-29-aims5702-model-inference-datasets/)中。老师在课堂收尾时预告，**11 月 19 日**会进行课堂练习 / Lab、海报 Q&A，随后安排复习。录音转写提到 Lab 可能在 Blackboard 于当日约 17:30 发布；这是课堂口头预告，具体发布时间以 Blackboard 为准。

Q&A 会围绕两张项目海报提问，每张海报各回答一道题，每题 1 分，共 2 分。老师提醒同学提前熟悉负责的海报内容；Q&A 时不能拿海报对照。姓氏分组只是备课建议，想准备另一组海报可以主动联系相应助教。

![第 84 页：后续课程安排，课堂练习、Q&A 与复习](/blog/2026/11-12/aims5702-gpu-slide-p84.png)

### 本讲的理解顺序

1. 先能写出 CUDA 的全局索引，并解释尾部线程为什么需要边界 mask。
2. 分清 thread、warp、block、grid 和 SM 的关系；知道共享内存适合 block 内复用。
3. 看一个 kernel 时，除了数 FLOPs，也估计全局显存读写和中间张量的大小。
4. 解释 Triton 的 program / offsets / mask 怎样覆盖一段张量。
5. 不死记 FlashAttention 名字：能从在线 softmax 的 \(m,l,o\) 递推说明它怎样分块得到等价结果，并减少 HBM 读写。
