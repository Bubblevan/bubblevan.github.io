<!--
HTML source: preview/aims5710-quiz2-cheat-paper.html
For future updates, treat the content and equations in this Markdown as authoritative and regenerate the HTML from it. Preserve all substantive material. Keep the print layout at 2 A4 portrait pages, 7.5 pt body text, 1 mm page margins, and two columns per page. Verify real print pagination and clipping after changes; report any overflow instead of silently dropping content.
The HTML also uses a load-time height-aware reflow to move intact headings, paragraphs, and list items in reading order across the four columns. Preserve this behavior and its fit checker when regenerating the HTML.
-->


# AIMS5710 QUIZ 2 — VAE, DDPM & DDIM
## Mathematical Derivations / English Answers / Worked Examples

## 1. VAE

### 1.1 AE vs VAE

AE: deterministic encoder z=gφ(x), decoder xhat=fθ(z).
Minimize reconstruction loss ||x-fθ(gφ(x))||².
AE learns compressed features but does not explicitly regularize latent variables to a known prior.

VAE: probabilistic encoder q_φ(z|x), probabilistic decoder p_θ(x|z), prior p(z)=N(0,I).
Instead of a fixed code, the encoder predicts a distribution over latent codes.
Training: x→(μ,σ)→sample z→decoder→reconstruction.
Generation: z~N(0,I)→decoder→new x.

**Why variational inference?**
p_θ(x)=∫p_θ(x|z)p(z)dz is generally intractable.
True posterior p_θ(z|x)=p_θ(x|z)p(z)/p_θ(x) is also intractable.
Introduce tractable q_φ(z|x) to approximate p_θ(z|x).

### 1.2 ELBO — Bound & Objective

目标：maximize log p_θ(x)；q=q_φ(z|x) 近似真实后验。记 N(μ,Σ) 为均值 μ、协方差 Σ 的高斯，I 为单位阵，E 为期望，σ/σ²为标准差/方差，⊙为逐元素乘。p(z) 是先验，p(x|z) 是似然，p(z|x) 是后验；证据 p(x)=∫p(x|z)p(z)dz，贝叶斯公式 p(z|x)=p(x|z)p(z)/p(x)。

**ELBO=E_q[log p_θ(x|z)]-Dₖₗ(q_φ(z|x)||p(z)) ≤ log p_θ(x).**
KL(q||p)=E_q[log(q/p)]≥0，KL 非对称、不是距离；q||真实后验衡量变分近似误差，q||先验正则潜变量。Forward KL 倾向覆盖 p 的各模式；近似族受限时，Reverse KL 更集中于 p 的高密度模式。

训练最小化 NEGATIVE ELBO：
**LVAE=-ELBO=-E_q[log p_θ(x|z)]+Dₖₗ(q||p(z))
=Lrecon+LKL.**

重建项保留输入信息；KL 项使潜变量接近先验 N(0,I)。

### 1.3 ELBO — Jensen 短证

log 为凹函数，Jensen：log E[X]≥E[log X]。

log p_θ(x)=log E_q[p_θ(x,z)/q_φ(z|x)]
≥E_q[log(p_θ(x,z)/q_φ(z|x))]
=E_q[log p_θ(x|z)]-Dₖₗ(q_φ(z|x)||p(z))=ELBO.
恒等式：**log p_θ(x)=ELBO+Dₖₗ(q_φ(z|x)||p_θ(z|x))**；q 等于真实后验时 gap=0。采样估计期望，Gaussian KL 可解析计算。

### 1.4 Reparameterization Trick

Encoder predicts μφ(x), σφ(x).
q_φ(z|x)=N(μφ(x),diag(σφ²(x))).

Direct parameter-dependent random sampling makes ordinary pathwise backpropagation difficult. Introduce independent noise:

**ε~N(0,I);
z=μφ(x)+σφ(x)⊙ε.**

For fixed sampled ε, z is a differentiable function of encoder parameters.
dz/dμ=1; dz/dσ=ε (elementwise).
Thus gradients can propagate to μ, σ, φ.

Implementation predicts log variance ℓ=log σ²:
σ=exp(ℓ/2);
z=μ+exp(ℓ/2)⊙ε.
dz/dℓ=½ exp(ℓ/2)⊙ε.

Example: μ=2, σ=3, ε=-1 ⇒ z=-1.
Mean and variance: E[z]=μ, Var(z)=σ².

**English:** "Reparameterization separates randomness from trainable parameters. Sampling independent standard Gaussian noise and applying a differentiable transformation allows gradients to flow through the encoder."

### 1.5 Reconstruction Term — Why MSE?

假设 decoder 服从高斯：
p_θ(x|z)=N(x|fθ(z),σ_dec²I)。
采样：x=fθ(z)+σ_dec ε；σ_dec 固定。

对 d 维 x：
p_θ(x|z)=(2πσ_dec²)^(-d/2)
 exp(-||x-fθ(z)||²/(2σ_dec²)).

取负对数：
-log p_θ(x|z)
=||x-fθ(z)||²/(2σ_dec²)
 +(d/2)log(2πσ_dec²).

σ_dec 固定时第二项为常数，因此最小化高斯负对数似然等价于最小化缩放后的平方重建误差。

**Lrecon=E_q[||x-fθ(z)||²/(2σ_dec²)]+const.**

蒙特卡洛估计：抽样 εₘ~N(0,I)，
zₘ=μ+σ⊙εₘ.
Lrecon≈(1/M)Σₘ||x-fθ(zₘ)||²/(2σ_dec²).

Bernoulli decoder 的负对数似然为 binary cross-entropy：
Lrecon=-Σⱼ[xⱼlog xhatⱼ+(1-xⱼ)log(1-xhatⱼ)].

### 1.6 Prior Matching — Gaussian KL

两高斯 q=N(μ_q,σ_q²), p=N(μₚ,σₚ²)：
**Dₖₗ(q||p)=log(σₚ/σ_q)+(σ_q²+(μ_q-μₚ)²)/(2σₚ²)-½.**
先验 p=N(0,1)：**Dₖₗ=½(μ²+σ²-1-log σ²)**；对角 latent：**LKL=½Σⱼ(μⱼ²+σⱼ²-1-log σⱼ²)=½Σⱼ(μⱼ²+exp(ℓⱼ)-1-ℓⱼ)**，ℓ=log σ²。
梯度（逐维）：**∂L/∂μ=μ；∂L/∂σ=σ-1/σ；∂L/∂ℓ=½(exp(ℓ)-1).**
校验：μ=1,σ=2→KL=½(1+4-1-log4)=2-½log4。

### 1.7 Complete VAE Objective & Training

Gaussian reconstruction + analytic KL:
LVAE≈(1/M)Σₘ||x-fθ(zₘ)||²/(2σ_dec²)
 +½Σⱼ[μⱼ²+exp(ℓⱼ)-1-ℓⱼ]+const.

1. Encode x to μ,ℓ.
2. Sample ε~N(0,I); z=μ+exp(ℓ/2)⊙ε.
3. Decode z to xhat.
4. Compute reconstruction loss + KL loss.
5. Backpropagate through encoder and decoder.

Inference/generation: sample z from the PRIOR, not from q(z|x), then decode.

**Why KL regularization?** It encourages encoded distributions to remain compatible with a known prior, allowing latent samples drawn from the prior to produce meaningful outputs. Reconstruction alone does not ensure an organized latent space.

**Why reconstruction AND KL?** Reconstruction retains data-specific information; KL regularizes the latent representation. Excessive KL pressure may discard useful information.

---

## 2. DDPM

Forward (fixed, no trainable encoder):
q(x₁:T|x₀)=Π(t=1..T)q(xₜ|xₜ₋₁).
Reverse (learned):
p_θ(x₀:T)=p(xT)Π(t=1..T)p_θ(xₜ₋₁|xₜ).

Forward transition:
**q(xₜ|xₜ₋₁)=N(√αₜ xₜ₋₁,βₜ I).**

Sampling:
**xₜ=√αₜ xₜ₋₁+√βₜ εₜ,
εₜ~N(0,I), independent across steps.**

### 2.2 Why √α and √(1-α)?

设系数恒定：
xₜ=a xₜ₋₁+b εₜ, |a|<1.
递推展开：
xₜ=a^t x₀+b[εₜ+a ε(t-1)+...+a^(t-1) ε₁].

条件均值：E[xₜ|x₀]=a^t x₀→0。独立噪声方差：
Cov(xₜ|x₀)=b²Σ(k=0..t-1)a^(2k) I
=b²(1-a^(2t))/(1-a²) I.

当 t→∞，协方差→b²/(1-a²)I。要求稳态协方差为 I：
b²/(1-a²)=1 ⇒ b²=1-a².
故设 a=√α，b=√(1-α).

因此输入方差为 1 时，前向转移保持单位方差；反复扩散后趋近标准高斯噪声。

### 2.3 Closed-Form Forward Marginal
线性高斯规则：若 x~N(μ,Σ)，y=Ax+b+ε，且 ε~N(0,R) 与 x 独立，则 y~N(Aμ+b,AΣAᵀ+R)；独立高斯噪声的协方差相加。
两步代入：
x₁=√α₁ x₀+√β₁ ε₁.
x₂=√α₂ x₁+√β₂ ε₂
=√(α₁α₂)x₀+√(α₂β₁)ε₁+√β₂ ε₂.

均值：√(α₁α₂)x₀。噪声协方差：
[α₂β₁+β₂]I
=(1-α₁α₂)I.

归纳：设 xₜ₋₁=√ᾱₜ₋₁x₀
 +√(1-ᾱₜ₋₁) ε' in distribution.

代入：
xₜ=√(αₜ ᾱₜ₋₁)x₀
 +√[αₜ(1-ᾱₜ₋₁)]ε'
 +√(1-αₜ)εₜ.

独立噪声协方差：
αₜ(1-ᾱₜ₋₁)+(1-αₜ)
=1-αₜ ᾱₜ₋₁=1-ᾱₜ.

所以：
**q(xₜ|x₀)=N(√ᾱₜ x₀,(1-ᾱₜ)I).**

**xₜ=√ᾱₜ x₀+√(1-ᾱₜ)ε,
ε~N(0,I).**

合成 ε 是各步噪声的加权合并，不等于某一步的 εₜ；可直接抽随机 t 训练，不必逐步执行此前的前向过程。

---

## 3. DDPM ELBO DERIVATION

令 x₁:T 为 latent，q=q(x₁:T|x₀)。Jensen 给出 ELBO。Bayes 条件于 x₀，对齐反向后验：
**q(xₜ|xₜ₋₁)=q(xₜ₋₁|xₜ,x₀)·q(xₜ|x₀)/q(xₜ₋₁|x₀).**
沿 t 连乘时，边缘比值望远镜消项，得到 `q(x₁:T|x₀)=q(xT|x₀)Π(t=2..T)q(xₜ₋₁|xₜ,x₀)`。

**ELBO =
 E_q(x₁|x₀)[log p_θ(x₀|x₁)]
 -Dₖₗ(q(xT|x₀)||p(xT))
 -Σ(t=2..T)E_q(xₜ|x₀)
 [Dₖₗ(q(xₜ₋₁|xₜ,x₀)||p_θ(xₜ₋₁|xₜ))].**

物理意义：重建 x₀；终点分布匹配 N(0,I)；学习反向转移逼近给定 x₀ 的解析后验。最大化 ELBO 等价于最小化 −ELBO。
---

## 4. DDPM — REVERSE POSTERIOR GAUSSIAN

### 4.1 Derive q(xₜ₋₁|xₜ,x₀)

Bayes 将后验写成三个已知高斯的乘积；指数中的二次项配方后，得到线性组合形式的均值与方差。

**q(xₜ₋₁|xₜ,x₀)=N(μ_q,β̃ₜ I).**

**μ_q=
 [√αₜ(1-ᾱₜ₋₁)/(1-ᾱₜ)]xₜ
 +[√ᾱₜ₋₁βₜ/(1-ᾱₜ)]x₀.**

**β̃ₜ=
 βₜ(1-ᾱₜ₋₁)/(1-ᾱₜ).**

β̃ₜ 是后验方差，不是 βₜ；标准差为 √β̃ₜ。t=1 时给定 x₀ 的后验退化，单独处理重建端点。

### 4.2 Learn the Reverse Process

推理时 x₀ 未知，设：
p_θ(xₜ₋₁|xₜ)=N(μ_θ(xₜ,t),σₜ²I).

常用设定：t≥2 时 σₜ²=β̃ₜ。协方差相同则：
Dₖₗ(q||p_θ)=||μ_q-μ_θ||²/(2σₜ²).

故学习反向分布可化为加权回归。

三种等价均值参数化：
(1) Directly predict μ_θ.
(2) Predict clean sample x̂₀.
(3) Predict cumulative noise ε_θ.

### 4.3 Predict x₀

定义
At=√αₜ(1-ᾱₜ₋₁)/(1-ᾱₜ),
Bt=√ᾱₜ₋₁βₜ/(1-ᾱₜ).

μ_q=At xₜ+Bt x₀；令 μ_θ=At xₜ+Bt x̂_θ(xₜ,t)。

于是：
μ_q-μ_θ=Bt(x₀-x̂_θ).
KL=Bt²/(2σₜ²)||x₀-x̂_θ||².

加权 x₀ 预测损失：
L=E[w_t||x₀-x̂_θ||²],
w_t=βₜ² ᾱₜ₋₁/
 [2σₜ²(1-ᾱₜ)²].
简化训练可省略随时间步变化的权重。

---

## 5. DDPM — NOISE PREDICTION

### 5.1 Convert μ_q to Noise Form

前向反解：**x₀=(xₜ-√(1-ᾱₜ)ε)/√ᾱₜ.**
关键化简：`ᾱₜ=αₜᾱₜ₋₁ ⇒ √ᾱₜ₋₁/√ᾱₜ=1/√αₜ`。
代入 μ_q 并合并 xₜ 项：
**μ_q=(1/√αₜ)
 [xₜ-βₜ ε/√(1-ᾱₜ)].**
将真实 ε 换成 ε_θ：
**μ_θ=(1/√αₜ)
 [xₜ-βₜ ε_θ(xₜ,t)/√(1-ᾱₜ)].**

### 5.2 Derive Noise-Prediction MSE

同协方差高斯 KL：
Dₖₗ(q||p_θ)=||μ_q-μ_θ||²/(2σₜ²).

均值差：
μ_q-μ_θ=βₜ(ε_θ-ε)/
 [√αₜ √(1-ᾱₜ)].

因此：
**Dₖₗ(q||p_θ)=
 βₜ²/[2σₜ² αₜ(1-ᾱₜ)]
 ×||ε-ε_θ(xₜ,t)||².**

ELBO 一致性项即加权噪声预测 MSE。

简化 DDPM 目标去掉随时间步变化的权重：
**Lsimple=E_(x₀,t,ε)[||ε-ε_θ(xₜ,t)||²].**

其中：
x₀~pdata; t~Uniform{1,...,T};
ε~N(0,I);
xₜ=√ᾱₜ x₀+√(1-ᾱₜ)ε.

### 5.3 Training Algorithm

Repeat until convergence:
1. Sample clean x₀ from dataset.
2. Sample timestep t uniformly.
3. Sample standard Gaussian noise ε.
4. Construct xₜ directly via closed-form forward equation.
5. Predict ε_θ(xₜ,t).
6. Minimize ||ε-ε_θ(xₜ,t)||² using gradient descent.

Only ONE shared network is trained for different noise levels.
Condition on t because noise level and signal-to-noise ratio depend on timestep.
The sampled forward noise is known during training, providing the target.

### 5.4 DDPM Inference / Sampling Algorithm

Start xT~N(0,I).
For t=T,T-1,...,1:
1. Predict ε̂=ε_θ(xₜ,t).
2. Compute μ_θ from predicted noise.
3. Sample fresh z~N(0,I) for t>1.
4. Update:

**xₜ₋₁=
 (1/√αₜ)[xₜ-βₜ ε̂/√(1-ᾱₜ)]
 +σₜ z.**

Usually set z=0 in final step t=1.
σₜ is sampling standard deviation, not variance.
One variance choice: σₜ²=β̃ₜ.

Equivalent clean-image form:
x̂₀=(xₜ-√(1-ᾱₜ)ε̂)/√ᾱₜ.
xₜ₋₁=At xₜ+Bt x̂₀+σₜ z.

Training predicts noise in a directly generated xₜ. Inference starts from pure noise and repeatedly denoises. DDPM is generally stochastic and needs many reverse steps.

---

## 6. DDIM

DDPM requires many sequential denoising steps.
DDIM constructs an alternative, generally non-Markovian forward joint distribution with the SAME one-timestep marginals:
q(xₜ|x₀)=N(√ᾱₜ x₀,(1-ᾱₜ)I).

Same marginals allow reuse of the DDPM noise-prediction network. DDIM permits deterministic sampling and skipping timesteps.

### 6.1 Derive Deterministic DDIM

当前步 t：
xₜ=√ᾱₜ x₀+√(1-ᾱₜ)ε.

早先步 s<t 使用同一 ε：
xs=√ᾱₛ x₀+√(1-ᾱₛ)ε.

反解：
ε=(xₜ-√ᾱₜ x₀)/√(1-ᾱₜ).

代入：
xs=√ᾱₛ x₀
 +√(1-ᾱₛ)
  [(xₜ-√ᾱₜ x₀)/√(1-ᾱₜ)].

推理时 x₀、ε 未知；预测 ε̂=ε_θ(xₜ,t)，反推干净样本：
**x̂₀=(xₜ-√(1-ᾱₜ)ε̂)/√ᾱₜ.**

确定性 DDIM 更新：
**xs=√ᾱₛ x̂₀+√(1-ᾱₛ)ε̂.**

相邻步取 s=t-1；加速采样取 s<t-1.

### 6.2 General DDIM Transition & Marginal Proof

加入独立噪声 z~N(0,I)：
xs=√ᾱₛ x₀
 +√(1-ᾱₛ-σ²)ε+σz,
其中
ε=(xₜ-√ᾱₜ x₀)/√(1-ᾱₜ).

给定 xₜ,x₀，ε 已知：
qσ(xs|xₜ,x₀)=N(
 √ᾱₛ x₀+
 √(1-ᾱₛ-σ²)
 ×(xₜ-√ᾱₜ x₀)/√(1-ᾱₜ),
 σ²I).

约束：0≤σ²≤1-ᾱₛ。

仅给定 x₀ 时，ε,z 独立且均服从 N(0,I)。

E[xs|x₀]=√ᾱₛ x₀.
Cov(xs|x₀)=(1-ᾱₛ-σ²)I+σ²I
=(1-ᾱₛ)I.

独立高斯相加仍为高斯：
**qσ(xs|x₀)=N(√ᾱₛ x₀,(1-ᾱₛ)I).**

改变条件转移后，目标边缘分布 q(xₛ|x₀) 保持不变。

### 6.3 General DDIM Inference Formula

用网络估计代替真实 ε、x₀。
**xs=√ᾱₛ x̂₀
 +√(1-ᾱₛ-σ²)ε_θ(xₜ,t)+σz.**

三项：预测干净信号；预测噪声方向；新采样噪声。

σ=0 表示确定性 DDIM（ε_θ 仍非零）；固定 xT 和确定网络时，输出固定。

常用随机性设定：
σ²=η_DDIM² × [(1-ᾱₛ)/(1-ᾱₜ)]
             × [1-ᾱₜ/ᾱₛ].
η_DDIM=0：确定性；η_DDIM=1 且相邻步：按 DDPM 后验方差采样。

### 6.4 DDPM vs DDIM

DDPM learns to reverse a fixed Markov noising process using stochastic Gaussian transitions. DDIM preserves the same forward marginal distributions but changes the joint/transition structure, allowing deterministic or stochastic reverse sampling and larger timestep jumps. Both can use the same trained noise-prediction network. DDIM can reduce the number of network evaluations by using a shorter sampling trajectory.

---

## 7. EXERCISE 4

Given:
q(xₜ|xₜ₋₁)=N(√αₜ xₜ₋₁,βₜ I),
αₜ=1-βₜ; ᾱₜ=Π(s=1..t)αₛ.

### (a)
By substituting the forward updates, derive the mean and covariance of q(x₂|x₀), assuming independent standard Gaussian noise at steps 1 and 2.

**Answer｜代入：**
x₁=√α₁x₀+√β₁ε₁；x₂=√α₂x₁+√β₂ε₂。
x₂=√(α₁α₂)x₀+√(α₂β₁)ε₁+√β₂ε₂.
均值：E[x₂|x₀]=√(α₁α₂)x₀=√ᾱ₂x₀；方差：Cov(x₂|x₀)=α₂β₁I+β₂I=[α₂(1-α₁)+(1-α₂)]I=(1-ᾱ₂)I（独立高斯相加）。
**q(x₂|x₀)=N(√ᾱ₂ x₀,(1-ᾱ₂)I).**

### (b)
一维例：
ᾱₜ=0.36, ᾱₜ₋₁=0.64,
xₜ=1.2, predicted noise ε_θ(xₜ,t)=0.5.
求 x̂₀ 及采样噪声为零时的 DDIM 更新 x̂ₜ₋₁。

**Answer｜①反推 x̂₀：** `x̂₀=(1.2-0.8×0.5)/0.6=4/3`；**②代入 DDIM（σₜ=0）：** `x̂ₜ₋₁=0.8×4/3+0.6×0.5=16/15+3/10=41/30≈1.3667`。
物理意义：σₜ=0 去掉新采样项 σₜz，保留预测噪声 ε_θ。

### (c)
Write standard noise-prediction MSE training objective, including sampled timestep. Explain why diffusion model is conditioned on t.

**Answer:**
Sample x₀~pdata,
t~Uniform{1,...,T}, ε~N(0,I).
xₜ=√ᾱₜ x₀+√(1-ᾱₜ)ε.

**Lsimple(θ)=E_(x₀,t,ε)
[||ε-ε_θ(√ᾱₜ x₀+√(1-ᾱₜ)ε,t)||²].**

The timestep determines the amount of added noise and the signal-to-noise ratio. Different noise levels require different denoising behavior. Conditioning on t allows one shared network to predict noise across all timesteps.

---

## 8. ADDITIONAL SHORT ANSWERS

**Latent Diffusion:** Instead of diffusing image pixels, use encoder E to compress x into z=E(x), apply diffusion/denoising in latent space, then reconstruct xhat=D(z). Reduces computational cost. Cross-attention allows conditioning on text or other inputs.

**VAE vs DDPM:** VAE uses a learned approximate posterior and a probabilistic decoder, generating samples through a latent code. DDPM defines a fixed gradual noising process and learns multiple reverse denoising transitions. Both use variational objectives.

**VQ-VAE:** A discrete codebook {e₁,...,eK}. Encoder output E(x) is quantized to nearest code:
k=argminᵢ ||E(x)-ei||², zq=ek.
Decoder reconstructs D(ek).
Loss:
L=||x-D(ek)||²
 +||sg[E(x)]-ek||²
 +β||E(x)-sg[ek]||².
sg=stop-gradient.
Reconstruction trains decoder/encoder via straight-through estimator.
Codebook loss moves embeddings toward encoder outputs.
Commitment loss encourages encoder outputs to stay close to chosen codes.
Straight-through estimator copies decoder-side gradients through the non-differentiable quantization operation.

**Why condition on timestep?**
Noise magnitude and signal-to-noise ratio change with time. SNR_t=ᾱₜ/(1-ᾱₜ).

**Why predict noise instead of x₀?**
The clean-sample estimate and noise estimate can be converted into each other using the forward equation. Noise prediction provides a simple supervised MSE target.

**Why is the reverse process learned?**
During inference the original clean sample x₀ is unavailable. Although q(xₜ₋₁|xₜ,x₀) is analytic, the unconditional-on-x₀ reverse transition must be approximated.

**Why Gaussian?**
Independent Gaussian noises combine analytically, allowing closed-form forward marginals, posterior distributions and KL calculations.

**Why ELBO?**
Direct marginal likelihood computation integrates over latent variables and is generally intractable. ELBO provides a tractable lower bound for optimization.

---

## 9. SCALAR DYNAMIC TANH (PRACTICE EXERCISE 3)

y=γ tanh(αx)+β; J=½(y-1)².
Let u=αx, h=tanh(u), g=y-1.

dJ/dy=g; dh/du=1-h².
dJ/dx=g γ(1-h²)α.
dJ/dα=g γ(1-h²)x.
dJ/dβ=g.
dJ/dγ=g h.

Given x=0, α=1, γ=2, β=0:
u=0,h=0,y=0,J=½,g=-1.
dJ/dx=-2; dJ/dα=0; dJ/dβ=-1.
dJ/dα=0 because du/dα=x=0, while du/dx=α=1.

## 10. LLM BASICS & TOKENIZATION (BERT / T5 / GPT)

### 10.1 Subword Tokenization（练习 1e：大词表与 rare words / OOV）

**为何用 Subword？** Word-level 词表膨胀且生僻词可能变 `[UNK]`；Char-level 序列过长；Subword 将生僻词拆分，同时保留高频词。

**同一语料**（`hug:10, pug:5, pun:12, bun:4, hugs:5`）：
- **BPE（GPT / RoBERTa / BART）**：每轮合并语料中相邻 pair 的加权总频次最高者。`(u,g)` 出现 `10+5+5=20` 次，先合成 `ug`；更新计数后 `(u,n)` 为 16 次，再合并 `un`；随后 `h+ug→hug`。Pre-tokenization 用 `Ġ` 表示空格；推理按训练得到的 merge rules 顺序合并。
- **WordPiece（BERT）**：词内 continuation token 加 `##`；按似然分数而非绝对频次选 pair：`score=freq(pair)/(freq(first)×freq(second))`。虽然 `(##u,##g)` 出现 20 次，但 `##u` 频次高、分母大，故先合 `##g+##s→##gs`，再合 `h+##u→hu`。推理用最长 subword 匹配，如 `bugs→[b, ##u, ##gs]`；若任一片段无法匹配，整词输出 `[UNK]`，如 `bums→[UNK]`。

### 10.2 三大架构与代表模型

**BERT｜Encoder-only；双向 Autoencoding；Pretrain-Finetune。** 输入为 `Token + Segment(E_A/E_B) + Position` 相加；`[CLS]` 放开头做分类，`[SEP]` 分句；词表 30k，max length 512。Base：`L=12,H=768,A=12`（110M）；Large：`24,1024,16`（340M）；`FFN=4H`。**MLM** 抽 15% token：80% 替 `[MASK]`、10% 换随机词、10% 保持原样（实际随机替换 1.5%，缓解预训练有 `[MASK]`、微调时没有的差异）。**NSP**：50% IsNext / 50% NotNext，用 `[CLS]` 二分类（辅助 QA/NLI）。

**10.2（续）**

**T5｜Encoder-Decoder；双向编码 + Masked 解码；Text-to-Text。** 连回归（如 STS-B `[1,5]`、步长 `0.2`）也输出文本数字。消融实验中 BERT-style 目标优于 Prefix LM / Deshuffling；破损策略选 Replace spans：连续词替换为哨兵符（如 `Thank you <X> ... <Y> week.`），target 只重建 `<X> for inviting <Y> last <Z>`。**C4 清洗**：去非标点结尾、少于 5 句的页面、脏词、`Javascript` / `lorem ipsum` / `{` 代码页，并按 3-sentence span 去重。

**GPT｜Decoder-only；单向自回归（AR）；Generative。** **GPT-1**：预训练 `L₁=Σlog P(uᵢ|uᵢ₋ₖ…uᵢ₋₁)`；微调用末 token `hₗᵐ` 计算 `L₂`，联合 `L₃=L₂+λL₁`（`λ=0.5`）保留生成能力；GELU；只微调 `W_y` 和分隔符。**GPT-2**：任务条件 `p(out|in;task)` 做 zero-shot（`Q:…A:`、`TL;DR:`、`=`）；采用 Pre-LN、末端 LN、残差初始化乘 `1/√N`（N 为残差层数）；词表 50,257、context 1024、WebText（去 Wikipedia）。**GPT-3（175B）**：In-Context Learning（ICL）零/单/少样本，全程无梯度更新；跨拼接示例隐式推断共享 latent concept。**InstructGPT / ChatGPT（RLHF 三步）**：①SFT（40 位标注员：Plain / Few-shot / User-based）→②RM（人类排序多个输出，如 `D>C>A=B`，训练奖励模型）→③PPO（用 RM 分数更新策略；PPO-ptx 混入预训练以防退化）。RLHF 几乎不注入新知识（标注数据有限），主要激发已有能力并对齐偏好（礼貌、无害）。

### 10.3 LLM 知识、Scaling Laws 与推理增强

- **知识存在哪？（FFN Key-Value Memories）**：约 1/3 Transformer 参数在 MHA（建模词/知识关系），约 2/3 在 FFN。世界知识主要在中高层 FFN 权重：第 1 层 FC 作 Key、激活知识神经元；第 2 层 FC 作 Value、聚合输出。底层 FFN 偏词句模式；BERT 学语言知识约需 10M–100M 词。改知识：溯源改数据重训（慢）/构造微调集/定位后直接改权重（ROME / MEMIT）。
- **Scaling Laws 与涌现**：算力增 `10×`：OpenAI（2020）建议 Params `×5.5`、Data `×1.8`（早停减少 epochs）；DeepMind Chinchilla（2022）Params 和 Data 各 `×3.3`。Emergent ability：参数跨过阈值后，部分任务性能突然上升。
- **推理增强两路**：①训练时增加 Code 数据（`code-davinci-002` 比 GPT-3 提升 20–50%）；②Prompting：Zero-shot CoT 先加 `Let's think step by step`，再加 `Therefore, the answer (arabic numerals) is` 提取答案；Few-shot CoT；Self-Consistency（采样多条 CoT，按边缘概率/多数投票取代 Greedy decode）；Divide & Conquer（先问 `To solve X, we need to first solve:`，拆解并拼接子答案）。

## 11. TRANSFORMER & ViT

### 11.1 从 RNN Seq2Seq 到 Transformer

- **为何淘汰传统 RNN Seq2Seq？** Conventional seq2seq compresses the entire sequence into a fixed-length context vector, which **forgets early parts of long sentences**; moreover, sequential hidden-state recurrence prevents parallelization across tokens.
- **老 Attention vs Transformer QKV：** Bahdanau (2015) additive attention computes `c_t=Σ_i α_{t,i}h_i` using the **same** bi-RNN states `h_i` for both similarity and aggregation. Transformer **separates roles** via learned linear projections: `Q,K` compute pairwise similarity matching while `V` carries content to be aggregated.
- **5 种对齐打分函数：** Cosine `cos(s,h)`；Concat/Additive `W₁ tanh(W₂[s;h])`；**General `sᵀWh`**；Dot `sᵀh`；Scaled Dot `QKᵀ/√dₖ`。
- **为何除以 √dₖ？（八股）** When `dₖ` is large, dot products grow large in magnitude and push **softmax into saturation regions with extremely small gradients**; scaling by `1/√dₖ` stabilizes variance at 1.
- **为何用 MHA？** MHA projects `Q,K,V` into `h` subspaces (`d/h` each, e.g., `h=8`) using **different learned projections**, allowing the model to jointly attend to different types of relationships/subspaces in parallel before concatenating and projecting via `Wᴼ`.
- **三种 Attention：** ① **Encoder Self-Attn**（双向无掩码，`Q,K,V` 同源）；② **Decoder Masked Self-Attn**（加 **Causal Mask** 把未来位置 `Sᵢⱼ (j>i)` 置 `−∞`，因 `e^(−∞)=0`，防止偷看未来 token）；③ **Cross-Attn**（Decoder 出 `Q`，Encoder 最终输出提供 `K,V`；LDM 中图像潜变量出 `Q`，文本条件如 CLIP 出 `K,V`）。
- **Pre-LN vs Post-LN & 4 种 Norm：** 原始 Transformer 用 Post-LN `LN(x+Sub(x))` + FFN (**ReLU**)。**Pre-LN** puts LayerNorm **before** attention/FFN sublayers, keeping the residual highway clean and stabilizing gradient flow. **BatchNorm** normalizes across `(N,H,W)` per channel (depends on mini-batch size, poor for sequences); **LayerNorm** normalizes across all neurons `(C,H,W)` of a **single sample** (batch-size independent). *(InstanceNorm 仅单样本单通道 `(H,W)`；GroupNorm 单样本一组通道。)*
- **Positional Encoding (PE)：** Added (`+`, not concatenated) to input embeddings because self-attention is permutation-agnostic (*"Do you like apple"* vs *"You do like apple"*). `PE(pos,2i)=sin(pos/10000^(2i/d))`, `PE(pos,2i+1)=cos(pos/10000^(2i/d))`.

### 11.2 ViT 与视觉变体

- **结构 & 算术：** Image `(H×W×3)` → split into `P×P` (`16×16`) patches → flatten (`P²·3`, e.g., `768-d`) & linear projection + pos embedding + prepend learnable **`[cls]` token** → **Transformer Encoder only (Pre-LN)** → MLP head on `[cls]` only. **Token 总数** `=(H/P)(W/P)+1`（如 `224×224, P=16 ⇒ 14²+1=197`；`QKᵀ` 为 `197×197`）。
- **优缺点：** *Pros:* **Global receptive field** captures long-range dependencies; scales strongly with data/model size; **matrix multiplication is more hardware-friendly than CONV** (runs/trains faster than CNNs at equal FLOPs). *Cons:* Lacks CNN inductive bias (locality/translation equivariance), thus **requires massive datasets** for pretraining and is costly on high-res inputs (`O(N²)`).
- **改进家族：**
  - **DeiT:** Uses **knowledge distillation** (CNN teacher → ViT student) to train data-efficiently without huge pretraining datasets, and supports unlabeled semi-supervised training.
  - **Swin Transformer:** Introduces a **hierarchical pyramid** (window merging shrinks resolution for dense detection/seg) and **shifted window attention** (`W-MSA` local + `SW-MSA` cross-window), reducing quadratic complexity to linear.
  - **PVT:** Combines a **feature pyramid** with **sparse attention** (shrinking K/V spatial resolution) for high-res dense prediction.
  - **MLP-Mixer:** Replaces self-attention with **token-mixing MLPs** across patches (requires large-scale pretraining).
  - **SETR:** Treats semantic segmentation as seq2seq using a Transformer encoder **without downsampling** to capture global context, then upsamples to masks.
  - **CLIP:** Trains image & text encoders jointly via **contrastive learning** on web image-text pairs (maximizing diagonal similarity), achieving strong **zero-shot** visual transfer.

## 12. OBJECT DETECTION

- **指标与后处理：**`IoU = |A∩B|/|A∪B|`；**GIoU:** `GIoU = IoU − |C∖(A∪B)|/|C|`, `L_GIoU = 1−GIoU` (*Why GIoU?* Still provides gradients by shrinking the enclosing box C even when boxes do not overlap). `Precision = TP/(TP+FP)`, `Recall = TP/(TP+FN)`. Interpolated AP takes max precision to the right; COCO `AP[.5:.95]` averages over 10 IoU thresholds (0.5:0.05:0.95) & 80 classes. **NMS** (per class independently): Keeps the highest-scoring box and suppresses overlapping boxes with `IoU ≥ N_t` to remove duplicate detections; **Soft-NMS** decays scores of overlapping boxes instead of hard deletion.
- **Two-Stage 演进链（先粗筛再精修）：**
  - **R-CNN:** Uses fixed Selective Search (~2k proposals) and runs CNN independently on each cropped region (very slow ~47s/img, not end-to-end).
  - **Fast R-CNN:** Runs CNN once on the whole image and extracts features via **RoI Pooling** (+ Smooth L1 loss). *Two remaining bottlenecks:* (1) proposals still come from fixed non-learnable SS; (2) RoI Pooling **quantizes RoI coordinates**, causing misalignment/inaccurate pooled features.
  - **Faster R-CNN:** Introduces **RPN** with `k=9` anchor boxes (3 scales × 3 ratios → `2k=18` objectness scores, `4k=36` reg offsets) sharing backbone features for end-to-end proposal generation.
  - **三大补丁：**① **RoI Align** replaces RoI Pooling with **bilinear interpolation** to eliminate coordinate quantization error; ② **FPN** fuses upsampled deep semantic maps with shallow high-res maps via lateral skip connections so **small objects** (which vanish below 1 pixel at `1/32` stride) are detected on high-res levels: `k=⌊4+log₂(√(wh)/224)⌋`; ③ **Mask R-CNN** adds a parallel instance mask branch using RoI Align.
- **One-Stage 演进链（一步到位但被背景淹没）：**
  - **YOLO & SSD:** Skip proposal generation and predict boxes/classes directly on grids/multi-scale feature maps (fast; SSD uses multi-scale maps without FPN; YOLO uses `S×S` grid where the predictor with highest GT IoU is responsible). *Core bottleneck:* severe **foreground-background class imbalance**—vast numbers of **easy negatives** overwhelm training signals.
  - **OHEM & Focal Loss:** OHEM forward-passes all RoIs and selects highest-loss hard examples (with NMS deduplication). **Focal Loss** `−α(1−p)^γ log(p)` (`γ>1`) **downweights well-classified easy negatives** so training focuses on hard examples.
  - **FCOS (Anchor-free):** Eliminates anchor hyperparameters; regresses distances `(l*,t*,r*,b*)` from each inside pixel to box edges, assigns scales via max-distance bounds `m_i`, and multiplies class score by `centerness*` `=√([min(l*,r*)/max(l*,r*)]·[min(t*,b*)/max(t*,b*)])` to suppress low-quality edge predictions.
- **DETR（Transformer 终结 Anchor 与 NMS）：**Casts detection as direct **set prediction**, abandoning hand-designed anchors and **NMS** post-processing. Uses CNN + 2D PE → Transformer Encoder → Decoder, which decodes `N` learnable **object queries in parallel** (with `∅` background class), trained end-to-end via **Hungarian bipartite matching** (1-to-1 assignment) with class + GIoU + L1 box loss.
