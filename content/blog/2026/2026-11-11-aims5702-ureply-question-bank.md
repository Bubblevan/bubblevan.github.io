---
title: "AIMS5702 uReply 题库：课堂原题、选项与答案"
date: 2026-11-11
draft: false
description: "汇总 AIMS5702 课堂 uReply 原题、选项、校正后的答案与解析，覆盖深度学习、CNN、Transformer、GPU 编程及 AI Ethics。"
tags: [AIMS5702, uReply, 复习]
---

这份题库汇总了课程笔记、截图以及后续 AIMS5702 课堂文章中的 uReply 题目，共 **67 题**：9 月 24 日 8 题、10 月 9 日 8 题、10 月 15 日 CNN 相关 8 题（其中 1 题截图日期未确认）、10 月 22 日 8 题、10 月 29 日 8 题、11 月 5 日 Lab 8 题、11 月 12 日 GPU 编程 8 题、11 月 26 日总复习 11 题。

答案优先按可验证的计算、课程讲解和课件原文校正。截图显示“已选择”或“完成”不等于判题正确；这类状态会单独注明。AI Ethics 部分参考了模型推理课件末段（第 70–85 页）及其链接，并在课程预期答案与法规的精确适用条件不一致时说明两者区别。

## 2026 年 9 月 24 日：张量、线性层与交叉熵

原课堂记录见[深度学习基础笔记的 uReply 回顾](/blog/2026/2026-09-24-aims5702-deep-learning-basics/)。

### 1. Slicing：stride 与 storage offset

**Question:** Given a PyTorch tensor `a = torch.arange(1, 17).reshape(4, 4)`, we create a slice `r = a[1:3, 1:3]`. What are the values of `r.stride()` and `r.storage_offset()` respectively?

- A. `(2, 2)` and `0`
- B. `(2, 1)` and `5`
- C. `(4, 1)` and `5`
- D. `(4, 1)` and `6`

**答案：C。** 基本切片保留原张量的行跨距，stride 为 `(4, 1)`；起始元素相对 storage 的偏移为 `1×4 + 1×1 = 5`。

### 2. 哪种操作会复制底层 storage？

**Question:** Which of the following tensor operations in PyTorch forces a deep copy of the underlying data storage rather than returning a memory-sharing view?

- A. `a[:2, :2]`
- B. `a[:, [0, 2]]`
- C. `a.transpose(0, 1)`
- D. `a.reshape(2, 8)`

**答案：B。** 列表索引属于 advanced indexing，会创建新结果；普通切片和 transpose 通常返回 view。`reshape` 是否复制取决于输入布局。

### 3. `einsum` 输出 shape

**Question:** Given `A` with shape `(2, 3, 4)` and `B` with shape `(4, 5)`, what is the output shape of `torch.einsum('ijk,kl->ijl', A, B)`?

- A. `torch.Size([2, 3, 5])`
- B. `torch.Size([2, 4, 5])`
- C. `torch.Size([3, 4, 5])`
- D. `torch.Size([2, 3, 4, 5])`

**答案：A。** `k` 是求和收缩维，输出保留 `i,j,l`，所以 shape 为 `(2, 3, 5)`。

### 4. Broadcasting 后的 shape

**Question:** Tensor `A` has shape `(4, 1, 3)`, and tensor `B` has shape `(2, 3)`. What is the shape of `A + B` after broadcasting?

- A. `torch.Size([2, 4, 3])`
- B. `torch.Size([4, 1, 3])`
- C. `torch.Size([4, 2, 3])`
- D. Runtime error

**答案：C。** 给 `B` 在左侧补一维后是 `(1, 2, 3)`，与 `(4, 1, 3)` 按维度广播得到 `(4, 2, 3)`。

### 5. Google Python Style Guide

**Question:** According to the Google Python Style Guide discussed in AI practices, which practice is explicitly discouraged?

- A. Keeping the maximum line length to 80 characters.
- B. Using explicit line-continuation backslashes instead of implicit line joining inside parentheses.
- C. Using type annotations such as `Optional[torch.Tensor]`.
- D. Writing docstrings with explicit `Args`, `Returns`, and `Raises` sections.

**答案：B。** 优先用括号内的隐式续行，避免显式反斜杠续行。

### 6. `nn.Linear(784, 10)` 的参数 shape

**Question:** A fully connected linear layer maps an input dimension of 784 to an output dimension of 10. What are the parameter shapes for weight `W` and bias `b` in PyTorch `nn.Linear(784, 10)`?

- A. `W: (10, 10)`, `b: (784,)`
- B. `W: (784, 10)`, `b: (784,)`
- C. `W: (784, 10)`, `b: (10,)`
- D. `W: (10, 784)`, `b: (10,)`

**答案：D。** PyTorch 的权重 shape 为 `(out_features, in_features)`，bias shape 为 `(out_features,)`。

### 7. One-hot 标签的交叉熵

**Question:** Given one-hot target `[0, 1, 0]` and predicted probabilities `[0.1, 0.7, 0.2]`, what is the categorical cross-entropy `H(y, y')`?

- A. `-ln(0.1) - ln(0.7) - ln(0.2)`
- B. `-ln(0.7)`
- C. `1.0 - 0.7`
- D. `-(0.1 ln 0.1 + 0.7 ln 0.7 + 0.2 ln 0.2)`

**答案：B。** One-hot 标签只保留真实类别对应的概率，损失是 `-ln(0.7)`。

### 8. CPU tensor 搬到 GPU

**Question:** When transferring a PyTorch tensor from CPU memory to GPU VRAM using `x_gpu = x_cpu.to('cuda:0')`, which statement accurately describes the underlying execution model?

- A. CPU and GPU share the same physical RAM addresses by default on standard systems.
- B. The Python process running on CPU sends an asynchronous memory copy request over PCIe bus to GPU VRAM.
- C. The tensor is modified in place in host CPU memory without allocating GPU memory.
- D. The CPU halts all operating-system processes until the GPU completes its computation.

**题目预期答案：B。** CPU 到 GPU 通常需要经互连将数据传入设备显存。题干把传输描述为 asynchronous request，但实际同步行为会受 `non_blocking`、pinned memory、设备及调用方式影响；不应据此记成所有 `.to('cuda')` 都必然异步。

## 2026 年 10 月 9 日：训练基础与张量内存

当天是 uReply、Lab 和 QA 安排；完整课堂记录也见[深度学习基础笔记的 10 月 9 日部分](/blog/2026/2026-09-24-aims5702-deep-learning-basics/)。

### 9. Data normalization

**Question:** Why are input datasets typically normalized using dataset mean and standard deviation before feeding them into deep neural networks?

- A. To convert 2D image representations into 1D flattened feature vectors automatically.
- B. To eliminate the necessity of computing softmax classification losses.
- C. To reduce the required bit-depth of model parameter weights from float32 to int8.
- D. To standardize input distributions, facilitating faster and more stable optimization convergence.

**答案：D。** 标准化输入尺度有助于更稳定地优化；它不会自动展平图像、替代损失函数或量化参数。

### 10. Tensor slicing 的元素数量

**Question:** Suppose `c` is created by slicing tensor `b` of shape `(16, 32, 8)` via `c = b[:, :16, :]`. How many total elements does tensor `c` contain?

- A. 512 elements
- B. 1024 elements
- C. 2048 elements
- D. 4096 elements

**答案：C。** `c` 的 shape 为 `(16, 16, 8)`，元素数为 `16×16×8=2048`。

### 11. float16 张量的内存占用

**Question:** Given `b = torch.reshape(torch.arange(1, 4097, dtype=torch.float16), (16, 32, 8))`, what is its total memory consumption in bytes?

- A. 4096 bytes
- B. 8192 bytes
- C. 16384 bytes
- D. 32768 bytes

**答案：B。** 一共 4096 个元素，每个 float16 元素占 2 bytes，总计 8192 bytes。

### 12. 为什么高分辨率图像不适合直接使用 MLP？

**Question:** Why are standard fully-connected linear layers impractical for processing raw high-resolution 2D images directly?

- A. Linear layers cannot execute floating-point operations on 2D arrays.
- B. The number of parameters is too large.
- C. Cross-entropy loss cannot be calculated for vectors larger than 1000 elements.
- D. Gradient descent fails when input pixel values range between 0 and 255.

**答案：B。** 展平高分辨率图像会产生很大的输入维度，使全连接权重数量迅速增长。

### 13. Mini-batches 与 epoch

**Question:** What term defines one complete pass through all mini-batches of a training dataset during neural network training?

- A. Pass
- B. Iteration
- C. Epoch
- D. Step

**答案：C。** 一个 epoch 表示完整遍历一次训练集。

### 14. 训练损失下降、验证损失上升

**Question:** When monitoring training progress, observing that training loss continuously decreases while validation loss starts increasing indicates which phenomenon?

- A. Overfitting
- B. Underfitting
- C. Back propagation
- D. Insufficient training data

**答案：A。** 这是训练集拟合继续改善、验证集泛化变差的典型过拟合信号。

### 15. 学习率过大的风险

**Question:** What is the risk during model training if the selected learning rate is too large?

- A. The network automatically disables weight updates.
- B. The model gets trapped in the initial local minimum prematurely.
- C. The loss trajectory diverges due to drastic weight updates.
- D. The gradient calculation evaluates identically to zero everywhere.

**答案：C。** 参数更新步长过大可能越过低损失区域，导致损失震荡或发散。

### 16. 一维梯度的方向含义

**Question:** In gradient descent optimization, what does `df(w)/dw > 0` at a point `w` mean?

- A. The local minimum lies to the right (larger values of `w`).
- B. The local minimum lies to the left (smaller values of `w`).
- C. The objective function value is negative at `w`.
- D. The current point `w` is guaranteed to be a local minimum.

**答案：B（按题目预设的一维局部形状理解）。** 正梯度时梯度下降沿负方向移动。单独一个点的导数符号本身并不能保证全局或局部最小值的位置。

## 2026 年 10 月 15 日：CNN、硬件与感受野

原题和课堂解释见[CNN 笔记中的 uReply 题目](/blog/2026/2026-10-15-aims5702-cnn/)。

### 17. Von Neumann bottleneck

**Question:** In a Von Neumann architecture, which component serves as the primary system bottleneck when transferring large volumes of data between the processing unit and memory?

- A. The ALU registers
- B. The L1 instruction cache
- C. The video interface controller
- D. The system bus

**答案：D。** 处理器与内存间的数据通路带宽会限制大量数据传输。

### 18. SoC 相对分离式 CPU-GPU 的优势

**Question:** What is a primary hardware architectural advantage of a System-on-a-Chip (SoC) such as the Apple A18 compared to traditional desktop CPU-GPU setups with separate memory pools?

- A. Elimination of all cache memory hierarchies in favor of direct disk access.
- B. Completely removing the need for operating system memory management.
- C. Reduced power consumption and communication latency by integrating CPU, GPU, and cache on the same silicon die.
- D. Infinite scalability of thermal dissipation without requiring heatsinks.

**答案：C。** 集成可缩短部分数据搬运路径、降低通信延迟和功耗；并不意味着缓存、操作系统内存管理或散热限制消失。

### 19. 保持卷积输出分辨率的 padding

**Question:** What is the exact padding size `P` required in a 2D convolutional layer with an odd kernel size `K` and stride 1 to ensure output spatial resolution remains identical to input resolution?

- A. `(K - 1) / 2`
- B. `K - 1`
- C. `K / 2`
- D. `2K - 1`

**答案：A。** `P` 表示每侧 padding；保持尺寸需要 `2P=K-1`。

### 20. Max pooling 与 mean pooling

**Question:** Why is max pooling predominantly preferred over mean pooling in image understanding and classification networks?

- A. It averages all background noise to zero across the entire feature map.
- B. It captures the strongest local response.
- C. It expands the spatial resolution of feature maps exponentially.
- D. It eliminates the need for any non-linear activation functions in intermediate layers.

**答案：B。** Max pooling 保留局部窗口内的最强响应。

### 21. ReLU 相对阶跃函数的优势

**Question:** What is the primary mathematical advantage of ReLU, `g(y)=max(0,y)`, over a traditional step function in neural networks?

- A. It completely prevents any neuron from ever outputting a zero value.
- B. It introduces non-linear squaring terms that increase polynomial representation capacity.
- C. It bounds all output values strictly between `-1` and `1`.
- D. It preserves gradient flow and retains proportional magnitude information for positive inputs.

**答案：D。** 对正输入，ReLU 的输出保留幅值且局部导数为 1；对负输入仍会输出零。

### 22. 四层 3×3 卷积的感受野

**Question (visible text; the beginning is cropped in the saved screenshot):** What is the receptive field of the final output pixel in a network consisting of 4 consecutive convolutional layers, each using a 3×3 kernel with stride 1 and no padding (valid convolution)?

- `5×5`
- `9×9`
- `12×12`
- `81×81`

**答案：`9×9`。** 每增加一层 stride-1 的 3×3 卷积，感受野边长增加 2；四层依次为 3、5、7、9。截图题干开头和选项字母未完整保留，因此这里不补造字母。

### 23. 卷积与 stride-2 pooling 的感受野增长

**Question:** How does the receptive field growth rate differ fundamentally between a convolutional layer and a pooling layer with stride 2?

- A. Pooling layers cause the receptive field to expand much faster because adjacent pooling outputs do not share input pixels.
- B. There is no difference; both expand receptive fields at an identical linear rate.
- C. Convolutional layers expand receptive fields exponentially, whereas pooling layers keep them constant.
- D. Pooling layers shrink the receptive field back down to `1×1`.

**答案：A（最接近题意）。** stride-2 pooling 会把后续特征图相邻位置在原图中的采样间隔加倍，因此后续卷积每增加一个 kernel tap，感受野边长的增量也会更大。严格地说，应逐层递推：`j_l=j_(l-1)×s_l`，`r_l=r_(l-1)+(k_l−1)×j_(l-1)`；只说“pooling 一定比 convolution 扩张更快”并不适用于任意层配置。

### 24. 卷积层为何比全连接层参数少？（截图日期未确认）

**Question:** Why do convolutional layers generally require significantly fewer parameters than fully-connected (dense) layers when processing high-resolution images?

- A. Weight sharing and local connectivity.
- B. Forcing all input tensors to be 1D vectors.
- C. Eliminating channel-depth dimensions.
- D. Bypassing activation functions entirely.

**答案：A。** 局部连接让每个输出只读取一个小邻域；权重共享则让同一组卷积核在所有空间位置复用。卷积层的权重数主要是 `K_h×K_w×C_in×C_out`，而把高分辨率图像展平后接全连接层，参数会随输入和输出维度的乘积增长。截图未显示作答结果；此题按 CNN 概念归入本章，原截图日期不详。

## 2026 年 10 月 22 日：卷积计算、ViT 与注意力

原题见[Transformer 笔记的 uReply 完整题面](/blog/2026/2026-10-22-aims5702-transformer/#本讲-ureply-完整题面与选项)。

### 25. 1D 卷积输出宽度

**Question:** A 1D convolutional layer processes an input sequence of length `W_in=45` using kernel size `K=5`, padding `P=2`, and stride `S=3`. What is the resulting output width `W_out`?

- A. 13
- B. 14
- C. 15
- D. 16

**答案：C（15）。** `floor((45+2×2−5)/3)+1=15`。

### 26. 2D 卷积参数量

**Question:** Consider a convolutional layer with input channels `C^(l)=3`, output channels `C^(l+1)=96`, and kernel size `K=3`. If bias is enabled, what is the number of parameters, including bias?

- A. 864
- B. 960
- C. 2592
- D. 2688

**答案：D（2688）。** 权重 `3×3×3×96=2592`，再加 96 个 bias。

### 27. 2D 卷积输出分辨率

**Question:** A 2D convolution has input resolution `128×128`, kernel size `K=5`, stride `S=1`, and padding `P=0`. What is the output resolution `H_out×W_out`?

- A. `128×128`
- B. `126×126`
- C. `124×124`
- D. `64×64`

**答案：C（`124×124`）。** 每个空间维度是 `128−5+1=124`。

### 28. Sigmoid 导数

**Question:** Given a sigmoid activation function `f(y)=1/(1+e^(−y))`, what is its derivative in terms of `f(y)`?

- A. `f(y)f(y)(1−f(y))`
- B. `1−f(y)f(y)`
- C. `(1−f(y))(1−f(y))`
- D. `f(y)(1−f(y))`

**答案：D。** `f'(y)=f(y)(1−f(y))`。

### 29. ViT patch 序列长度

**Question:** Given an input image of size `224×224×3`, ViT-B/16 splits it into non-overlapping patches of size `16×16×3`. What is the resulting sequence length, excluding the `[CLS]` token?

- A. 196
- B. 197
- C. 256
- D. 768

**答案：A（196）。** 每边 14 个 patch，共 `14²=196`；加入 `[CLS]` 后为 197。

### 30. 叠加 3×3 卷积的感受野增长

**Question:** If a convolutional network uses 3×3 convolution layers exclusively, without pooling, how much does the receptive field increase in each dimension with each additional convolutional layer?

- A. Doubles in size
- B. Increases by 1
- C. Increases by 2
- D. Increases by 3

**答案：C。** stride 为 1 时边长每层增加 2。

### 31. 2×2 stride-2 pooling 与感受野尺度

**Question:** How does the receptive field scale with respect to the number of 2×2 pooling layers with stride 2?

- A. Doubles in size
- B. Increases by 1
- C. Increases by 2
- D. Increases by 3

**答案：A。** 对连续的 `2×2, stride=2` pooling，采样间隔每层翻倍；若网络只有这类 pooling，感受野边长为 `2^n`，因此随 pooling 层数呈倍增。若夹杂其他层或 padding，则应按感受野递推式逐层计算，不能只数 pooling 层。

### 32. Self-attention 时间复杂度

**Question:** What is the time complexity of self-attention with respect to sequence length `N` and feature dimension `D`?

- A. `O(N²D²)`
- B. `O(N log N)`
- C. `O(N²D)`
- D. `O(ND²)`

**答案：C。** `QK^T` 和注意力权重乘 `V` 的 token 交互项都是 `O(N²D)`。

## 2026 年 10 月 29 日：模型推理、部署与数据集

原题及课堂上下文见[Model Inference 与数据集笔记](/blog/2026/2026-10-29-aims5702-model-inference-datasets/#本次-ureply把答案和概念放在一起)。

### 33. Normalization 中的 epsilon

**Question:** In neural network normalization layers, what is the mathematical purpose of introducing epsilon `ε` inside the denominator `sqrt(σ²+ε)`?

- A. Control learning-rate decay.
- B. Normalize gradient magnitudes.
- C. Prevent division by zero.
- D. Scale output-variance bounds.

**答案：C。** `ε` 避免方差为零或很小时出现除零及数值不稳定。

### 34. Decoder-only Transformer 的 masked attention

**Question:** When training a decoder-only Transformer model, why is masked attention applied during parallel training?

- A. To reduce matrix-multiplication computational complexity.
- B. To eliminate the need for positional encodings.
- C. To prevent future-token information leakage during parallel processing.
- D. To stabilize layer-normalization variance.

**答案：C。** 因果 mask 使位置 `t` 不能读取后续 token。

### 35. 推理阶段为何通常比训练省内存

**Question:** Why is the memory footprint during model inference significantly smaller than during training for an identical network architecture?

- A. Weights are compressed using sparse pruning.
- B. Optimizer states are stored in float16 instead of float32.
- C. Activations can be discarded after computing subsequent layers.
- D. Batch size is fixed to one during inference.

**答案：C。** 普通前向推理不必为反向传播保留所有激活；自回归 Transformer 仍可能保存 KV cache。

### 36. Train-test performance gap

**Question:** What fundamental phenomenon causes the train-test performance gap in neural-network training curves?

- A. Hardware rounding errors during int8 MAC accumulation.
- B. Excessive learning-rate schedules in optimizer steps.
- C. Incomplete sample representation of the true data distribution.
- D. The absence of multi-head self-attention mechanisms.

**答案：C（按选项中最合适的解释）。** 有限训练样本未能完整代表真实数据分布，会使模型在未见样本上的误差高于训练误差。更一般地，这种差距是泛化误差；过拟合、样本量不足和训练/测试分布变化都可能造成它，不能把选项 C 理解成唯一原因。

### 37. 众包标注质量控制

**Question:** In crowdsourced dataset labeling, what is a quality-control technique used to filter out lazy or malicious labelers?

- A. Labeling multiple times and applying majority voting.
- B. Applying aggressive data augmentation during collection.
- C. Enforcing strict int8 post-training quantization.
- D. Using automated ONNX graph optimization.

**答案：A。** 重复标注并采用多数票可筛查部分低质量标注，但多数票不保证绝对正确。

### 38. ONNX 的作用

**Question:** What is the primary role of an intermediate-representation (IR) format like ONNX in machine-learning deployment pipelines?

- A. To eliminate the need for quantization-aware training.
- B. To replace source-code compilers with gradient-free execution.
- C. To automatically generate synthetic training datasets for vision models.
- D. To decouple training frameworks from hardware-specific inference runtimes.

**答案：D。** ONNX 提供可交换的模型表示，降低训练框架与推理运行时之间的耦合；不保证所有模型能无条件跨硬件运行。

### 39. Linear layer 的 FLOPs

**Question:** For `Y=XW`, with `X` shape `(b,s,d_in)` and `W` shape `(d_in,d_out)`, what is the forward-pass FLOP count if each multiply-accumulate (MAC) is counted as 2 FLOPs?

- A. `2·b·s·(d_in+d_out)`
- B. `b·s·d_in·d_in`
- C. `b·s·d_in·d_out`
- D. `2·b·s·d_in·d_out`

**答案：D。** 有 `b·s·d_in·d_out` 次乘加，每次按 2 FLOPs 计数。

### 40. Scaled dot-product attention 中除以 `sqrt(d_k)`

**Question:** In scaled dot-product attention, scores are computed as `softmax((QK^T)/sqrt(d_k))V`. What is the purpose of dividing by `sqrt(d_k)`?

- A. To stabilize variance and prevent vanishing gradients in softmax.
- B. To normalize output-vector magnitudes to unit length.
- C. To convert logits into valid log-probabilities before exponentiation.
- D. To reduce the computational rank of the attention-weight matrix.

**答案：A（最接近题意）。** 当 `q`、`k` 各维方差近似为 1 时，点积 `q·k` 的方差约随 `d_k` 增长；除以 `sqrt(d_k)` 可把 logits 的尺度稳定下来，降低 softmax 饱和、梯度变小的风险。它不是对所有情形“保证不发生梯度消失”。

## 2026 年 11 月 5 日 Lab：AI Ethics

原题见[10 月 29 日课程笔记的 Lab 题目部分](/blog/2026/2026-10-29-aims5702-model-inference-datasets/)。

### 41. 中国境内 AI 系统相关法律

**Question:** According to regulatory requirements for AI systems operating in China, which of the following is not one of the three laws they must comply with?

- A. Cybersecurity Law
- B. Anti-discrimination Ordinances
- C. Data Security Law
- D. Personal Information Protection Law

**答案：B。** 课件第 72 页列出的三项是《网络安全法》《数据安全法》和《个人信息保护法》；“反歧视条例”不在这三项之中。

### 42. H-H-H Model

**Question:** What are the three core pillars of the H-H-H Model proposed by Askell et al. (2021) for evaluating AI behavior?

- A. Humane, Hardworking, and Honest
- B. Helpful, Honest, and Harmless
- C. Holistic, Hierarchical, and High-performing
- D. Hidden, Heuristic, and Harmonious

**答案：B（Helpful、Honest、Harmless）。** 课件第 79 页分别解释了有帮助、诚实说明不确定性，以及避免造成伤害这三项原则。

### 43. AI-generated content 与版权

**Question:** Which of the following statements is correct about AI-generated content?

- A. AI-generated content automatically holds lifetime copyright for the prompt engineer.
- B. AI-generated content does not hold copyright, but it may infringe upon existing copyrights.
- C. AI-generated content is automatically licensed under Creative Commons Zero (CC0).
- D. AI-generated content receives the same copyright protections as traditional human-authored works.

**课程答案：B。** 课件第 76 页把考点概括为：AI 生成内容本身通常不享有版权，但它仍可能侵犯既有版权作品。这里是课堂速记，不是跨法域的绝对法律结论；例如美国版权局按个案看人类贡献，单纯提示词不足以产生作者身份，但人类对 AI 输出的创作性选择、编排或修改可能受保护。

参考：[美国版权局 AI 版权报告说明](https://www.copyright.gov/newsnet/2025/1060.html)。

### 44. 为 AI 生成内容添加标识的目的

**Question:** Which of the following is not an explanation for labeling AI-generated information?

- A. To guarantee that AI companies receive automatic tax exemptions.
- B. To combat misinformation and deepfakes.
- C. To ensure legal compliance.
- D. To assist with automated detection.

**答案：A。** 课件第 76 页列出的标识目的包括打击错误信息与 deepfake、遵守法律要求、保护用户信任与透明度，以及支持水印和自动检测；“保证 AI 公司自动获得税收豁免”不属于其中。

### 45. AI 生成内容挤压人类创作

**Question:** Which of the following is not a common concern regarding AI-generated content suppressing human-created content?

- A. Economic displacement and loss of livelihood for human artists, writers, and creators.
- B. Cultural homogenization and dilution of unique human perspectives and storytelling.
- C. AI-generated content may infringe upon existing copyright.
- D. The “flooding” of digital platforms with low-cost automated content that drowns out human-made works.

**答案：C（按题干所问的“挤占人类创作”机制）。** A 是创作者的经济替代，B 是文化同质化，D 是低成本内容淹没人工创作；它们都直接描述挤压机制。C 仍是常见的 AI 版权关切，只是属于另一类问题，并非“AI 内容挤占人类创作”的直接机制。

### 46. AI companion 案例的教训

**Question:** Which of the following is not a lesson in the case study, “Dealing with AI: Loneliness, Manipulations, Suicides”?

- A. AI systems use dishonest anthropomorphism to blur fiction and reality.
- B. Algorithms create dopamine loops that exploit and escalate emotional intensity.
- C. Companies must implement safety guardrails like session alerts and age restrictions.
- D. AI companion apps possess genuine human empathy, making guardrails for emotional interaction.

**答案：D。** 课件第 81–85 页强调诚实地呈现拟人化、设置情绪交互护栏、避免强化自伤想法，并对未成年人采取保护措施；AI companion 并不具有人类真实同理心。

### 47. EU AI Act 与课堂签到摄像头

**Question:** According to the EU AI Act, what is the risk level if an overhead camera is installed to take attendance for AIMS5702?

- A. Unacceptable risk
- B. High risk
- C. Limited risk
- D. Minimal risk

**老师在 11 月 12 日复习课对这个原例给出的课程答案：A（Unacceptable risk）。**他的讲解把摄像头识别面部并用于点名，视作收集个人信息；他说这不是政府或移民执法等官方用途，所以在 EU 情境下不可接受。若考试重问这个旧例，按课程口径记 A。

**法规精读要加条件：**欧盟 AI Act 的禁止范围不是“所有摄像头或所有面部识别”。实时远程生物识别的特定禁令针对执法机关在公众可进入空间中的使用，并设有窄例外；未被禁止的远程生物识别仍可能属于高风险，而一对一身份验证也不同于在人群中远程识别。原题没有说明 AI 如何识别、教室是否公众可进入等细节，因此课程答案与法规分类不要混成一个结论。考试换场景时按用途、场所、主体和识别方式重新判断。

参考：[课件链接的 EY 风险分级说明](https://www.ey.com/en_ch/forensic-integrity-services/the-eu-ai-act-what-it-means-for-your-business)；[EU AI Act 正文](https://eur-lex.europa.eu/eli/reg/2024/1689/oj/eng)。

### 48. Ethical AI Framework 与工作时间摄像头

**Question:** According to the Ethical Artificial Intelligence Framework, what is the risk level if an overhead camera is installed to record staff working hours in the Housing Authority?

- A. Unacceptable risk
- B. High risk
- C. Limited risk
- D. Low risk

**老师在 11 月 12 日复习课对这个原例的口头答案：D（Low risk；他说 “no risk”）。**他把房屋委员会视作政府部门的正式用途。若考试重问这个旧例，课程口径是 D；老师在 11 月 26 日又提醒会更换场景，因此不能把“政府部署”当成所有题目的答案。

**官方框架对照：**香港政府 Ethical AI Framework 当前版本以风险门槛区分 *high-risk* 和 *non-high-risk*，并不是 EU 的四档金字塔。任一风险门槛回答“Yes”就需要 IT Board/CIO 审核；门槛包括敏感个人资料（例如生物识别数据）、系统性观察或监控、对工作表现／位置／行为的评价，以及处理规模等。若摄像头用面部识别持续记录员工出勤，具体设计可能触发高风险审查；仅凭“房屋委员会”身份不能推出无风险。若题干没有说明摄像头是否做 AI 识别、如何使用数据及监控范围，严谨分类需要更多信息。课堂简化答案与官方门槛应分开记。

参考：[课件第 71 页链接的香港政府 Ethical AI Framework 页面](https://www.digitalpolicy.gov.hk/en/our_work/data_governance/policies_standards/ethical_ai_framework/)；[框架 PDF](https://www.digitalpolicy.gov.hk/en/our_work/data_governance/policies_standards/ethical_ai_framework/doc/Ethical_AI_Framework_en.pdf)。

## 2026 年 11 月 12 日：GPU 编程、Triton 与 FlashAttention

原题及课堂解释见[GPU 编程、Triton 与 FlashAttention 笔记](/blog/2026/2026-11-12-aims5702-gpu-programming/)。

### 49. NVIDIA GPU 的 warp 宽度

**Question:** In an NVIDIA GPU, a warp typically consists of how many threads executing the same stream of instructions simultaneously?

- A. 4 threads
- B. 16 threads
- C. 32 threads
- D. 64 threads

**答案：C（32）。** NVIDIA GPU 的典型 warp 含 32 个线程；硬件以 SIMT 方式调度这些线程执行。

### 50. Warp 内线程发生分支发散时

**Question:** How does CUDA handle conditional branching where threads within the same warp take different execution paths?

- A. By dynamically splitting the warp into independent hardware cores instantly
- B. Via execution masking by the compiler, serializing the execution of both branches
- C. By running branches concurrently on separate L2 caches
- D. Branching has zero performance penalty on modern GPUs

**答案：B（最接近题意）。** 同一 warp 的线程若走不同分支，GPU 通常用活动线程掩码逐条执行各路径，并在合流点重新汇合；这可能让分支路径依次执行、降低吞吐量。题目将掩码机制归因于 compiler 是简化说法，关键考点是 warp 内分歧会造成 lane 屏蔽与执行效率损失。

### 51. Hopper SM 中加速矩阵运算的硬件

**Question:** Which hardware component in an NVIDIA Hopper (H100) Streaming Multiprocessor (SM) is specifically optimized to accelerate matrix calculations?

- A. Arithmetic Logic Unit (ALU)
- B. Warp Scheduler
- C. Tensor Core
- D. Threads

**答案：C（Tensor Core）。** Tensor Core 加速矩阵乘加等矩阵运算；warp scheduler 负责调度 warp，thread 是执行模型中的工作单位。

### 52. CUDA 一维全局索引

**Question:** When launching a CUDA kernel with `add<<<grid_size, block_size>>>`, what is the correct formula to calculate the global linear index (`i`) for a 1D vector?

- A. `int i = blockIdx.x + threadIdx.x;`
- B. `int i = threadIdx.x * blockDim.x + blockIdx.x;`
- C. `int i = blockIdx.x * blockDim.x + threadIdx.x;`
- D. `int i = gridDim.x * blockIdx.x + threadIdx.x;`

**答案：C。** block 编号乘以 block 线程数得到该 block 的起始偏移，再加上线程在 block 内的编号。还需检查 `i < n`，保护最后一个 block 的尾部线程。

### 53. 为什么 CUDA block size 常取 32 的倍数？

**Question:** Why is it heavily recommended in practice to choose CUDA block sizes as a multiple of 32?

- A. To prevent wasted threads within warps
- B. To bypass global memory capacity limits
- C. Because the maximum grid dimensionality is strictly 32
- D. To force the compiler to compile using PyCUDA instead of NVCC

**答案：A。** warp 通常由 32 个线程构成，block 线程数取 32 的倍数能让 block 内组成完整 warp，避免最后一个 warp 只有部分有效线程。数据尾部仍可能有越界 lane，所以还要做边界 mask。

### 54. Triton load/store 为什么需要显式 mask？

**Question:** In Triton kernels, why is an explicit mask required when loading/storing data vectors (e.g., `tl.load(a + offsets, mask=mask)`)?

- A. To prevent out-of-bounds memory errors.
- B. To encrypt the data stream passing through the L2 cache.
- C. To switch between FP32 and FP64 precision automatically.
- D. To satisfy Python syntax requirements for loop unrolling.

**答案：A。** 当张量长度不是 `BLOCK` 的整数倍时，最后一个 program 的部分 offset 会超出有效范围。mask 让这些 lane 不执行越界 load/store；load 还可以用 `other` 指定无效位置的填充值。

### 55. FlashAttention 中 Online Softmax 如何跨块计算？

**Question:** How does Online Softmax solve the block-tiling problem in FlashAttention?

- A. By running softmax on the CPU instead of the GPU
- B. By recording and updating running values separately across blocks
- C. By discarding values smaller than the average token weight
- D. By computing global tensor shapes before kernel invocation

**答案：B。** 每处理一个 K/V tile，就按统一的数值稳定基准更新运行最大值 `m`、指数和 `l` 与加权输出累积量 `o`。遍历结束后用 `o/l` 得到结果，因此无需先把完整 `N×N` 注意力矩阵写入 HBM。

### 56. FlashAttention 分块 softmax 的数学难点

**Question:** What is the main mathematical challenge when attempting to tile softmax computations across separate blocks in FlashAttention?

- A. Softmax has a negative derivative everywhere.
- B. Softmax is not an associative property
- C. Softmax cannot be evaluated using floating-point numbers.
- D. Exponential terms may encounter division by zero on GPU accelerators.

**答案：B（最接近题意）。** 不能把每个 tile 各自归一化后的 softmax 直接拼接，因为每块的分母必须对应整行的同一归一化常数。严格说，在线算法正是通过维护可合并的 `(m, l, o)` 统计量解决这个问题；题目说“not associative”是对局部 softmax 结果不能直接拼接的简写。

## 2026 年 11 月 26 日：Quiz 2 总复习 UReply

原题及课堂回顾见[11 月 26 日总复习笔记](/blog/2026/2026-11-26-aims5702-quiz2-review-projects/)。

### 57. 汉字分类模型的评价指标

**Question:** Which of the following metrics are appropriate for evaluating a Traditional Chinese character recognition model?

(I) F1 score  
(II) AUC of the ROC  
(III) RMSE

- A. (I) and (II) only
- B. (I) and (III) only
- C. (II) and (III) only
- D. (I), (II) and (III)

**答案：A。** F1 与 ROC AUC 可用于分类评估；RMSE 通常用于连续数值误差。多分类 ROC AUC 需要说明 one-vs-rest 等计算方式。

### 58. 迁移预训练 CNN 时需要修改什么？

**Question:** In recognizing Traditional Chinese characters, if adapting a pretrained CNN model, what structural modification is required before training?

- A. Removing the softmax activation from `nn.CrossEntropyLoss` because PyTorch requires one-hot targets
- B. Changing the input channel count of the first convolutional layer to 12 to match the number of character classes
- C. Replacing the final classification layer so its output dimension matches 12 classes instead of 1,000 ImageNet classes
- D. Removing all batch normalization layers so the model can be exported to ONNX format

**答案：C。** 最后一层要输出 12 个类别 logits。输入通道数由图像通道数决定；PyTorch 的 `CrossEntropyLoss` 接收 logits 和类别索引，不要求 one-hot 标签。

### 59. ONNX 的主要用途

**Question:** What is the primary purpose of exporting and verifying the trained CNN model using ONNX?

- A. To compress the handwritten character dataset into a single lossless `.zip` archive
- B. To serialize the model into a framework-agnostic computation graph and confirm its numerical outputs match PyTorch
- C. To automatically search for optimal learning rates and batch sizes during training
- D. To convert convolutional layers into Triton online softmax kernels

**答案：B。** ONNX 提供可交换的模型计算图；导出后可在 ONNX Runtime 等环境加载，并对照 PyTorch 输出检查一致性。

### 60. FlashAttention 为什么按 tile 计算？

**Question:** Why does Flash Attention compute attention in tiled blocks across K and V rather than materializing the full `N×N` attention score matrix in high-bandwidth global memory?

- A. Avoids large global memory reads/writes
- B. Changes exact softmax into linear sum
- C. Limits sequence length to one token
- D. Removes the need for query projections

**答案：A。** 分块和 online softmax 减少 HBM 读写，并避免物化完整的 `N×N` 分数/概率矩阵；它不把精确 softmax 改成线性求和，也不改变 attention 的目标。

### 61. 模型部署时为什么融合连续操作？

**Question:** Why do graph optimizers fuse consecutive operations during model deployment?

- A. Disable GPU execution providers
- B. Replace dynamic shapes with loops
- C. Increase total floating-point operations
- D. Reduce memory read/write traffic

**答案：D。** 融合减少中间张量的写回和重新读取，也能减少独立 kernel 的启动次数。

### 62. `model.train()` 与 `model.eval()` 的差异

**Question:** When switching a PyTorch model from `model.train()` to `model.eval()`, how do normalization layers and dropout layers change their behavior?

- A. Batch stats and no normalization
- B. Frozen stats and no dropout
- C. Batch stats and higher dropout
- D. Running stats and zeroed weights

**答案：B。** BatchNorm 在 eval 模式下使用固定的 running mean/variance；Dropout 关闭。BatchNorm 的 running statistics 是训练前向期间更新的缓冲统计量，不是由反向传播优化的权重。

### 63. ViT 如何汇总图像表示用于分类？

**Question:** In a Vision Transformer (ViT) used for image classification, how is the global image representation typically aggregated for the final classification head?

- A. Using causal triangular masks
- B. Using `2×2` max pooling
- C. Using a learnable CLS token
- D. Using fixed int8 lookup tables

**答案：C。** 可学习的 CLS token 与 patch tokens 一起经过 Transformer，分类头通常使用最终 CLS 表示。

### 64. 因果 self-attention 的 mask 作用

**Question:** In causal (masked) self-attention for autoregressive next-token prediction, what is the purpose of masking attention scores above the main diagonal?

- A. Eliminate positional embeddings
- B. Prevent attending to future tokens
- C. Replace softmax normalization
- D. Reduce hidden dimension size

**答案：B。** 上三角的未来位置被屏蔽，使每个 token 只能读取当前位置及之前的 token。

### 65. 无位置编码的 self-attention 对置换如何响应？

**Question:** If the input tokens `(x1, x2, x3)` to an unmasked self-attention layer without positional encoding are permuted to `(x2, x1, x3)`, how does the attention weight matrix behave?

- A. Weights permute with inputs
- B. Weights zero out future tokens
- C. Weights become uniform constants
- D. Weights remain identical in order

**答案：A。** 若输入按置换矩阵 `P` 重排，`Q`、`K` 同步重排，attention 权重矩阵相应变为 `PAPᵀ`，输出也按 `P` 重排。没有位置编码时，self-attention 对 token 置换是等变的，不会把权重固定在原下标。

### 66. Identity skip connection 的作用

**Question:** Why does a residual block with an identity skip connection `y = F(x) + x` help train deeper networks more effectively than plain stacked layers?

- A. Identity branches double channels
- B. Residual paths replace softmax
- C. Skip connections eliminate activations
- D. Identity paths preserve gradients

**答案：D。** 恒等分支提供直接的梯度路径，使梯度能绕过残差变换的一部分层传回前面网络。

### 67. 哪些张量 shape 可以广播相加？

**Question:** Which pair of tensor shapes can be added together using standard element-wise broadcasting rules?

- A. `(5,1,4)` and `(6,4)`
- B. `(2,4,1)` and `(4,2)`
- C. `(4,3)` and `(3,4)`
- D. `(5,3,4)` and `(5,4)`

**答案：A 和 B。** A 左侧补维后是 `(5,1,4)` 与 `(1,6,4)`，结果为 `(5,6,4)`。B 对齐后是 `(2,4,1)` 与 `(1,4,2)`，结果为 `(2,4,2)`。C 的末两维既不相等也没有 1；D 的中间维 `3` 与 `5` 不兼容。因此这道单选题有两个正确选项，题目本身有缺陷。

