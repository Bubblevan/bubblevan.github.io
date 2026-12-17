---
title: "第三章｜Map"
weight: 3
description: "传统 Map、Swiss Table、遍历、并发安全与扩容"
---

> 来源说明：合并 Map 第一讲与第二讲的连续记录；重复测验题保留一份，另保留我的作答与逐题批改。

{{< go-chapter-hero number="03" title="Map" subtitle="从哈希查找、Swiss Table 到传统实现的扩容迁移，建立两代 Map 结构的完整心智模型。" topics="哈希与冲突|Swiss Table|传统 Map 扩容" >}}

### 三、第三章 Map 专项学习规划

Map 这一章比 Slice 更复杂。你的《小林 Coding》教材中一共有 11 道题，主要基于传统 Go Map 的底层实现。  

但是 Go 1.24 已经将内置 Map 的默认实现替换为基于 Swiss Table 的哈希表。这一点我已经通过 Go 官方技术博客和 Runtime 源码核实。  
The Go Programming Language  
+1  

因此，我将这一章拆为两讲，同时保留传统八股和现代实现两条知识线。  

教材章节  

知识点  

学习安排  

3.1  

Map 底层实现  

本讲  

3.2  

Map 遍历顺序  

本讲  

3.3  

为什么设计成无序  

本讲  

3.4  

如何实现顺序遍历  

本讲  

3.5  

Map 并发安全  

本讲  

3.6  

Map Key 可比较性  

本讲  

3.7  

Map 扩容时机  

第二讲  

3.8  

Map 扩容过程  

第二讲  

3.9  

Map 元素取地址  

第二讲  

3.10  

删除 Key 与内存释放  

第二讲  

3.11  

边遍历边删除  

第二讲  

Golang 八股整体学习进度  

第 3 章 / 11 章  

基础  

Slice  

Map  

Channel  

Sync  

Context  

Interface  

反射  

GMP  

内存管理  

GC  

### 四、第三章第一讲：Map 底层结构与基本操作
#### 3.0 前置知识：什么是哈希表？

虽然你之前已经在 MySQL、Redis 等学习中接触过哈希相关概念，但我们还是从 Go 语言本身出发。  

假设 StablePay 需要维护一个商品 ID 与商品库存的对应关系。  

**Go code**
stock := make(map[string]int)  

stock["apple"] = 100  
stock["banana"] = 200  
stock["orange"] = 50  

这里的类型：  

**Go code**
map[string]int  

表示 Key 是 string，Value 是 int。  

如果想查询苹果库存：  

**Go code**
fmt.Println(stock["apple"]) // 100  

Map 不需要从第一件商品开始逐个遍历，而是通过哈希函数（Hash Function），根据 Key 计算应该去哪里查找。  

{{< go-map-collision >}}

理想情况下，哈希表的查询、插入、删除操作具有平均 O(1) 的时间复杂度。  

不过这里存在一个重要问题。  

什么是哈希冲突（Hash Collision）？  

不同的 Key 可能被映射到同一个存储位置，甚至可能具有相同的哈希值。  

例如，假设哈希表只有 8 个位置：  

**Output**
hash("apple")  = 13  
hash("banana") = 21  

13 % 8 = 5  
21 % 8 = 5  

两个 Key 都被映射到位置 5。  

那么如何存储它们呢？  

哈希表主要存在两类解决冲突的思路，而它们恰好对应 Go 新旧 Map 实现的重要区别。  

链式处理冲突  

通过额外的链式结构容纳冲突元素。  

传统 Go 使用的是桶与溢出桶，而非简单的单元素链表。  

开放寻址法  

发生冲突时，按照探测规则寻找其他可用位置。  

Swiss Table 属于开放寻址哈希表。  

这两种方法都可以解决冲突，但底层的内存布局、查询方式和扩容策略不同。  

#### 3.1 Go Map 的底层实现原理

这一题我们分别学习传统版和现代版。  

#### 3.1.1 传统 Go Map：hmap + bmap

版本范围：Go 1.23 及以前的传统实现。  

你的教材第 22～24 页介绍了 hmap、bmap、tophash 和溢出桶，这是过去许多年 Go 面试的经典考点。  
Golang面试题 _ 小林coding.pdf  

先看 hmap 的核心字段，暂时省略部分不重要的实现细节。  

**Go code**
type hmap struct {  
    count      int  
    flags      uint8  
    B          uint8  
    noverflow  uint16  
    hash0      uint32  

    buckets    unsafe.Pointer  
    oldbuckets unsafe.Pointer  
    nevacuate  uintptr  

    extra      *mapextra  
}  

经过前面指针与 Slice 的学习，这个结构体你应该已经能够大致读懂。  

字段  

作用  

count  

当前键值对数量，也就是 len(m)  

flags  

Map 的运行状态标志  

B  

桶数量的指数，桶数量为  
2  
𝐵  
2  
B  

noverflow  

溢出桶数量的近似记录  

hash0  

哈希种子  

buckets  

当前主桶数组的指针  

oldbuckets  

扩容期间旧桶数组的指针  

nevacuate  

记录旧桶的数据迁移进度  

extra  

与溢出桶等有关的额外信息  

你现在最需要理解的是 B、buckets、count 和 hash0。  

假设：  

**Output**
B = 2  

那么主桶数组具有：  

2  
2  
=  
4  
2  
2  
=4  

个桶（Bucket）。  

每个桶可以保存最多 8 个键值对。  

传统 Map 整体内存结构  

注意：hmap 是管理整张哈希表的结构，而 bmap 是单个桶。  

这两个东西不能混为一谈。  

#### 3.1.2 bmap 内部保存什么？

传统版本的一个 Bucket，逻辑上可以划分为四部分：  

bmap 逻辑内存布局  

传统 Go 将所有 Key 连续排列，再排列所有 Value，而不是按照 Key、Value、Key、Value 的形式交替存储。  

这样设计的目的之一是减少某些类型组合造成的内存对齐浪费。  

这里的 tophash 是什么？  

假设我们得到某个 Key 的 64 位哈希值。  

哈希值的两部分用途  

传统 Map 查询时，先使用哈希值的低 B 位定位桶，再利用哈希值的高 8 位生成 tophash（部分值还需要调整，因为运行时保留了特殊状态值）。  

这样做有什么好处？  

假设 Key 是一个很长的字符串。我们不必对桶中的 8 个字符串逐个进行完整比较，而是先检查短小的 tophash。  

只有 tophash 匹配的候选项，才需要进一步比较完整 Key。  

但注意：tophash 相同不代表 Key 相同。  

#### 3.1.3 传统 Map 的查询过程

以：  

**Go code**
price := products["apple"]  

为例。  

使用 Key 和 Map 的哈希种子计算哈希值。  
取哈希值的低 B 位，定位对应的主桶。  
在桶内检查 tophash，排除不可能匹配的槽位。  
对候选槽位进行完整 Key 比较。  
如果找到相等的 Key，返回对应 Value；如果尚未找到且需要继续搜索，则检查溢出桶。  
如果最终不存在，返回 Value 类型的零值。  

传统 Go Map 的八股，主要就是围绕这套结构继续追问。  

#### 3.1.4 现代 Go Map：Swiss Table

版本范围：Go 1.24 起的默认新实现。  

这是本讲新增的重点，也是你的 PDF 没有覆盖的知识。  

Go 官方在文章 Faster Go maps with Swiss Tables 中详细介绍了这次重构。  

现代实现不再采用传统的 hmap + bmap + overflow bucket 作为核心组织结构，而是引入 Map、Directory、Table、Group 与 Slot 等层级。


先不要背源码，先看清哈希值如何经 Directory 选择 Table，再在 Group 中查找 Slot。非常小的 Map 可以直接使用一个 Group，省去 Directory 与 Table 的额外开销。

{{< go-map-architecture >}}

| 层级 | 作用 |
| --- | --- |
| Map | 管理整张 Map |
| Directory | 根据哈希值选择对应 Table |
| Table | 一张相对独立的 Swiss 哈希表 |
| Group | 管理一组 Slot 及其控制字节元数据 |
| Slot | 保存一个键值对 |


Go 官方 Runtime 将这套新实现放在 internal/runtime/maps 中。  
go.dev  
+1  

#### 3.1.5 Group 与 Control Word

现代 Map 每个 Group 同样具有 8 个槽位。  

但和旧版本不同的是，每个 Group 有一个 64 位的 Control Word，相当于 8 个 Control Byte，分别对应 8 个 Slot。  

每个控制字节可以表示三类状态：  

状态  

含义  

Empty  

槽位为空  

Deleted  

原来的元素已删除  

Occupied  

槽位存有键值对，同时记录 7 位哈希指纹  

对于一个 64 位哈希值，Swiss Table 将其分为：  

𝐻  
𝑎  
𝑠  
ℎ  
=  
𝐻  
1  
⏟  
57  

𝑏  
𝑖  
𝑡  
𝑠  
+  
𝐻  
2  
⏟  
7  

𝑏  
𝑖  
𝑡  
𝑠  
Hash=  
57 bits  
H1  
	​  

	​  

+  
7 bits  
H2  
	​  

	​  

这里的加号表示组成关系，而不是数学加法。  

H1 用于参与定位和探测 Group，H2 则用于快速筛选槽位。  

Swiss Table 最有价值的优化之一，是能够对一个 Group 内的多个短哈希指纹进行批量匹配，而不是先逐个比较完整 Key。  

具体实现可以利用机器字上的位运算，以及适用架构上的 SIMD 指令进行优化。  
go.dev  



{{< go-swiss-group >}}

你可以看到，banana 和 grape 的 H2 都是 42，但它们依然是不同的 Key。  

因此 H2 只是一个过滤器，不能替代最终的 Key 相等性检查。  

这个思路和你之前接触过的检索系统其实有相似性：先低成本缩小候选范围，再执行更精确的判断。  

#### 3.1.6 如果当前 Group 没有找到 Key，怎么办？

现代 Map 采用开放寻址法。  

当当前 Group 没有匹配的 Key，也没有能证明查找可以结束的空槽位时，就按照探测序列继续检查其他 Group。  

Go 的 Swiss Table 使用二次探测（Quadratic Probing）组织 Group 之间的查找路径。  

现阶段不要求你背诵具体的探测公式，只需要理解：  

传统 Map 沿着溢出桶继续寻找，现代 Map 则按照探测序列检查其他 Group。  

在删除元素时，现代 Map 还可能保留 Deleted 标记（Tombstone），避免后续查询过早停止。其具体原理留到下一讲。  
go.dev  

#### 3.1.7 新旧 Map 实现总结

比较维度  

传统 Go Map  

现代 Go Map  

版本  

Go 1.23 及以前的传统实现  

Go 1.24 起默认  

管理结构  

hmap  

Map、Directory、Table  

基本存储单元  

bmap / Bucket  

Group  

每组槽位数量  

8  

8  

哈希过滤  

tophash  

H2 指纹  

冲突处理  

主桶与溢出桶  

### 开放寻址、Group 探测

扩容单位  

桶迁移  

独立 Table 增长或拆分  

查询优化  

桶内哈希过滤  

批量匹配 Control Byte  

语言层面用法  

不变  

不变  

面试官如果问你 Go Map 的底层实现，建议你先说明版本，再给出答案。  

Go Map 底层是一种哈希表。传统版本采用 hmap 和 bmap 管理桶数组，利用 tophash 进行候选过滤，通过溢出桶解决部分哈希冲突。从 Go 1.24 开始，默认实现改为 Swiss Table，使用 Directory、Table 和 Group 组织数据，每个 Group 包含 8 个槽位和一个 Control Word，通过 H2 指纹批量过滤候选 Key，并使用开放寻址处理冲突。  

这个版本的答案足以体现你既了解传统八股，也知道现代 Go 的实现变化。  

#### 3.2 Map 的遍历是有序还是无序的？

答案：Go 不保证 Map 的遍历顺序。  

例如：  

**Go code**
m := map[string]int{  
    "apple":  100,  
    "banana": 200,  
    "orange": 50,  
}  

for k, v := range m {  
    fmt.Println(k, v)  
}  

即使 Map 内容没有发生任何改变，两次遍历的结果也可能不同。  

Map 遍历模拟  

第 1 次遍历  

apple  

100  

banana  

200  

orange  

50  

再遍历一次  
模拟若干可能的遍历顺序。实际 Go 运行时也可能连续多次产生相同顺序。  

这里有两个不同的表述：  

表述  

是否正确  

Map 遍历顺序没有保证  

正确  

Map 每一次遍历的顺序都不同  

错误  

Map 按照插入顺序遍历  

错误  

Map 按照 Key 大小遍历  

错误  

教材将 Map 遍历描述为完全随机，这种表述略显绝对。Go 语言规范真正保证的是遍历顺序不确定，且不同遍历之间不保证顺序相同。  
Golang面试题 _ 小林coding.pdf  

The Go Programming Language  

#### 3.3 为什么 Map 要设计成无序？

你可能会觉得，为什么 Go 不直接规定按照内存中的存储顺序来遍历？  

主要有三个原因。  

第一，哈希表原本就不以排序为目标。  

Key 的位置由哈希值、冲突处理方式等因素决定，而不是插入顺序或 Key 本身的大小。  

第二，扩容会改变内部布局。  

例如传统 Map 在扩容时，原本属于同一个桶的 Key，可能被分配到不同的桶。  

如果开发者依赖物理存储顺序，那么只要发生扩容，就可能导致业务逻辑出错。  

第三，避免开发者依赖实现细节。  

Go 团队有意让程序不能依赖某个特定的 Map 遍历顺序，这样运行时就可以在不改变语言语义的前提下优化内部实现。  

从传统 Map 更换到 Swiss Table，正好体现了这个设计的价值。  

StablePay 业务场景  

假设我们有一张商品报价表：  

**Go code**
quotes := map[string]int{  
    "merchant_A": 110,  
    "merchant_B": 90,  
    "merchant_C": 100,  
}  

如果你编写：  

**Go code**
for merchant := range quotes {  
    return merchant  
}  

这不是在选择最便宜的商家，也不是在选择最早插入的商家。  

它只是在选择某个不确定的遍历结果。  

如果你的 Agent 需要生成稳定的采购方案、可复现的评测结果或者一致的业务排序，就不能依赖 Map 的原始遍历顺序。  

#### 3.4 Map 如何实现顺序读取？

虽然 Map 本身没有遍历顺序保证，但我们可以借助 Slice 实现有序读取。  

这正好复用你上一章的知识。  

**Go code**
m := map[int]string{  
    3: "C",  
    1: "A",  
    2: "B",  
}  

首先创建一个 Slice，存放所有 Key。  

**Go code**
keys := make([]int, 0, len(m))  

for k := range m {  
    keys = append(keys, k)  
}  

这里使用：  

**Go code**
make([]int, 0, len(m))  

你现在应该能够立即解释为什么这样设计。  

初始长度为 0，因为暂时没有元素；容量预设为 len(m)，因为我们已经知道最多需要放多少个 Key，可以避免收集 Key 时不必要的扩容。  

接下来排序：  

**Go code**
sort.Ints(keys)  

最后按照排序后的 Key 访问 Map：  

**Go code**
for _, k := range keys {  
    fmt.Println(k, m[k])  
}  

输出：  

**Output**
1 A  
2 B  
3 C  

整体复杂度：  

操作  

时间复杂度  

提取 Key  

O(n)  

Key 排序  

O(n log n)  

按 Key 查询 Map  

平均 O(n)  

总体  

O(n log n)  

额外空间  

O(n)  

这就是教材 3.4 所介绍的标准实现方案。  
Golang面试题 _ 小林coding.pdf  

#### 3.5 Map 是否是并发安全的？

这道题非常重要，在后面 Sync 和 GMP 章节也会再次出现。  

Go 内置 Map 不支持未经同步的并发读写或并发写入。  

但这里需要精确区分几种情况。  

并发场景  

是否安全  

多个 Goroutine 同时读取，且没有写入  

安全，前提是正确初始化并发布  

一个 Goroutine 读取，另一个写入  

不安全  

多个 Goroutine 同时写入  

不安全  

多个 Goroutine 写入不同 Key  

仍然不安全  

所有读写操作受到正确的锁保护  

安全  

#### 3.5.1 为什么修改不同的 Key 也可能不安全？

假设：  

**Go code**
m := make(map[string]int)  

go func() {  
    m["apple"] = 100  
}()  

go func() {  
    m["banana"] = 200  
}()  

你可能会认为，两者修改不同的商品，因此不会出现竞争。  

但底层 Map 不只是由两个独立的键值对组成。  

两个写入操作还可能同时修改：  

Map 的元素数量。  

桶或 Group 的内部状态。  

槽位的元数据。  

扩容相关的数据结构。  

所以不同 Key 并不意味着所有底层内存操作都相互独立。  

#### 3.5.2 Go Runtime 如何发现并发写入？

传统实现会使用 hmap.flags 中的写入标记。  

你的 PDF 第 26 页中给出了类似下面的源码逻辑：  

**Go code**
if h.flags&hashWriting != 0 {  
    throw("concurrent map writes")  
}  

当运行时发现不允许的并发访问时，可能直接产生：  

**Output**
fatal error: concurrent map writes  

或者：  

**Output**
fatal error: concurrent map read and map write  

现代 Swiss Table 实现也具有相应的并发访问检测机制，但已经不再是传统的 hmap.flags 实现，而是在新的 Map 结构中维护写入状态。  
Golang面试题 _ 小林coding.pdf  

go.dev  

需要特别注意三个知识边界：  

运行时检测不是锁。  

它只能帮助发现部分非法并发访问，并不能让 Map 变得并发安全。  

没有报错不代表没有数据竞争。  

程序可能存在竞争，只是在某次执行过程中恰好没有触发运行时检测。  

这种 fatal error 不是普通的 panic。  

不能指望使用 recover() 就解决并发 Map 写入问题。  

#### 3.5.3 如何使 Map 支持并发访问？

现在先介绍最简单的方式：使用 sync.Mutex。  

你之前学习操作系统时已经接触过临界区和互斥锁，这里是它们在 Go 代码中的应用。  

**Go code**
type Inventory struct {  
    mu    sync.Mutex  
    stock map[string]int  
}  

写操作：  

**Go code**
func (i *Inventory) Set(key string, value int) {  
    i.mu.Lock()  
    defer i.mu.Unlock()  

    i.stock[key] = value  
}  

读操作：  

**Go code**
func (i *Inventory) Get(key string) int {  
    i.mu.Lock()  
    defer i.mu.Unlock()  

    return i.stock[key]  
}  

初始化：  

**Go code**
inv := &Inventory{  
    stock: make(map[string]int),  
}  

只要所有相关读写都使用同一把锁保护，就可以避免未经同步的并发读写。  

这里你应该还能认出前面学习的 defer：  

**Go code**
defer i.mu.Unlock()  

其作用是在函数退出时释放锁。  

后续 Sync 专章我们会继续介绍：  

方案  

基本用途  

sync.Mutex + Map  

通用互斥保护  

sync.RWMutex + Map  

允许多个读操作同时持有读锁  

sync.Map  

针对特定并发访问模式设计的容器  

分片 Map  

将不同数据划分到不同锁保护的区域  

本讲不要求你解释这些锁的底层机制。  

#### 3.6 为什么 Map 的 Key 必须是可比较类型？

你在第一章学习 Interface 时已经接触过这个知识点。  

Map 需要通过哈希函数缩小查找范围，但最终仍需要比较 Key 是否相等。  

假设：  

**Output**
hash(key1) == hash(key2)  

这并不能保证：  

**Output**
key1 == key2  

因此，在定位候选槽位之后，还必须执行完整的相等性判断。  

不论传统 Map 的 tophash，还是现代 Map 的 H2，本质上都是候选过滤机制。  

#### 3.6.1 哪些类型可以作为 Map 的 Key？

类型  

能否作为 Key  

int  

可以  

string  

可以  

bool  

可以  

float64  

可以，但需注意浮点特殊值  

普通指针  

可以  

Channel  

可以  

Array  

元素类型可比较时可以  

Struct  

所有字段类型可比较时可以  

Slice  

不可以  

Map  

不可以  

Function  

不可以  

Interface  

可以作为声明类型，但动态值必须可比较  

这与 Go 语言规范中的类型可比较性规则一致。  
The Go Programming Language  

#### 3.6.2 为什么数组可以，而 Slice 不可以？
**Go code**
m := make(map[[3]int]string)  

m[[3]int{1, 2, 3}] = "hello"  

合法。  

因为 [3]int 是一个固定长度的数组，可以根据各个元素是否相等进行比较。  

但下面的代码：  

**Go code**
m := make(map[[]int]string)  

会直接产生编译错误。  

因为 Slice 类型不支持两个 Slice 之间使用 == 比较。  

注意，不要把原因简单背成“因为 Slice 的内容可以改变”。  

Array 变量同样可以被修改，但仍然可以作为 Key。关键区别在于 Go 语言定义的类型可比较性，而不是变量是否允许修改。  

#### 3.6.3 Struct 作为复合 Key

这是后端项目中很实用的一个知识点。  

例如 StablePay 中，一个商品的库存记录可以由商家 ID 和商品 ID 共同确定。  

**Go code**
type StockKey struct {  
    MerchantID int  
    ProductID  int  
}  

stock := make(map[StockKey]int)  

插入数据：  

**Go code**
key := StockKey{  
    MerchantID: 1,  
    ProductID:  1001,  
}  

stock[key] = 50  

再创建一个字段值完全相同的结构体：  

**Go code**
key2 := StockKey{  
    MerchantID: 1,  
    ProductID:  1001,  
}  

fmt.Println(stock[key2]) // 50  

两个结构体虽然是分别创建的，但所有字段相等，因此可以定位到相同的 Map Key。  

你可以把这个场景与 MySQL 的联合主键联系起来理解：两个字段共同确定某条记录。不过 Map 是进程内数据结构，不具备数据库事务等语义。  

#### 3.6.4 Interface 作为 Map Key 的陷阱

这里直接复习第一章的 Interface 比较规则。  

**Go code**
m := make(map[any]string)  

m[123] = "integer"  
m["123"] = "string"  

fmt.Println(len(m)) // 2  

虽然它们看起来都是 123，但动态类型不同，因此是两个不同的 Key。  

接下来：  

**Go code**
m[[]int{1, 2, 3}] = "slice"  

这行代码能够通过编译，但执行时会发生运行时 panic。  

为什么？  

因为声明的 Key 类型是 any，编译器允许具体的 Slice 值被装入接口。  

但是在真正执行 Map 插入时，底层发现这个接口的动态类型为 []int，它不可比较，不能作为有效的哈希表 Key。  

合法 Key  

T = int  

V = 123  

 可进行哈希和比较  

非法 Key  

T = []int  

V = [1 2 3]  

 运行时 panic  

所以面试时必须区分两个层次：  

**Go code**
map[[]int]string // 编译错误  
**Go code**
m := make(map[any]string)  
m[[]int{1, 2}] = "x" // 运行时 panic  

这就是第一章 Interface 的知识在 Map 专项中的直接应用。  

### 五、本讲面试速记

考点  

必须掌握的关键词  

哈希表  

### 哈希定位、冲突处理、完整 Key 比较

传统 Map  

hmap、bmap、8 个槽位、tophash、溢出桶  

现代 Map  

Swiss Table、Directory、Table、Group、H1/H2  

Swiss Table 优化  

Control Word、批量过滤、开放寻址  

遍历顺序  

无顺序保证，不是每次必然不同  

顺序遍历  

提取 Key、Slice 排序、按 Key 查询  

并发安全  

并发只读可以，未经同步的并发读写不安全  

并发检测  

检测机制不是锁，未报错不代表安全  

Key 类型  

必须可比较，Interface 注意动态类型  

本讲的学习深度，我认为不需要进一步深入 Swiss Table 的位运算实现。你不是专门准备 Go Runtime 或数据库内核岗位，所以现阶段应该优先掌握数据结构、运行流程和工程使用边界。  

### 六、第三章第一讲费曼考核

这次依然满分 100 分。  

相比 Slice，本次增加了底层机制解释题，但仍保留代码判断和真实业务场景题。  

考试分值分布  

Q1 传统 Map 底层原理  

20 分  

Q2 现代 Swiss Table  

25 分  

Q3 遍历与排序  

15 分  

Q4 并发安全  

20 分  

Q5 Key 可比较性  

20 分  

Map 第一讲 · 费曼考核  

5 / 5  

1  

2  

3  

4  

5  

#### Q5 · Map Key 可比较性
20 分  

// A  
m1 := make(map[[2]int]string)  
m1[[2]int{1, 2}] = "A"  

// B  
m2 := make(map[[]int]string)  

// C  
m3 := make(map[any]string)  
m3[100] = "integer"  
m3["100"] = "string"  
fmt.Println(len(m3))  
m3[[]int{1, 2}] = "slice"  

① 分别判断 A、B、C 三段独立代码是否合法，C 会输出什么？哪里发生错误？属于编译错误还是运行时 panic？  
② 为什么 Map 的 Key 必须可比较？哈希值相同是否足以判断 Key 相等？  
③ 如果一个结构体有两个 int 字段，能否作为 Map Key？如果再加入一个 []int 字段呢？  

未回答题目将按零分计，请提交前检查。  

下一讲预告：Map 扩容与内存管理。  

下一讲是 Map 专项最难的一部分。我们会重点比较传统 Map 的装载因子 6.5、等量扩容、双倍扩容、渐进式迁移，以及现代 Swiss Table 的独立 Table 扩容、拆分机制和 Tombstone。  

等这两讲结束，你就能够比较系统地回答 Map 的底层原理，而不是只记住 hmap 和 bmap 两个结构体的名字。  

## Map first-lesson answers and grading

#### Q1 · 传统 Go Map 底层原理（20分）
我的回答：在传统 Go Map 中，hmap 是管理整张哈希表的总控结构，记录了元素数量、哈希种子和桶指数 B 等信息；bmap 则是真正存数据的单个桶，当 B=3 时表示共有  
2  
3  
=  
8  
2  
3  
 =8  
 个主桶。每个 bmap 最多只能存 8 个键值对，内部还有一个长度为 8 的 tophash 数组，用来存放每个 Key 哈希值的高 8 位，作用是在比对完整 Key 之前先做一次低成本的“快速安检过滤”。当查询 m["apple"] 时，运行时会先算出 "apple" 的 64 位哈希值，先用低 B 位定位到对应的主桶，再用高 8 位去跟桶里的 8 个 tophash 逐个比对；只有 tophash 匹配上了，才会继续核对完整的 Key 是否真的是 "apple"，确认相等后返回对应的 Value（找不到则返回零值）。如果主桶的 8 个位置已经被占满，传统 Map 会在 bmap 末尾通过 overflow 指针挂接额外的溢出桶（结构也是 bmap），后续冲突的元素就顺着这条溢出桶链表往后放、往后找。  

#### Q2 · 现代 Go Map 与 Swiss Table（25分）
我的回答：① 版本：Go 从 Go 1.24 开始，将内置 Map 的默认实现替换为 Swiss Table。  
② 五层结构关系：Map 是整张哈希表的管理头部（记录元素数、哈希种子和目录指针）；Directory 是路由目录，根据哈希定位到对应的 Table；Table 是由一组连续内存的 Group 组成的独立子哈希表；Group 是最小查找单位，内部固定包含 8 个 Slot 和 1 个 Control Word；Slot 则具体存放单个键值对。（超小 Map 可省略目录和 Table，直接使用单个 Group）。  
③ H1、H2 与 Control Word：64 位哈希值分为两部分——H1（57 位）用于定位 Table、Group 以及探测路径；H2（7 位）作为短指纹用于槽位过滤。Control Word 是 Group 内 8 个槽位的控制字节拼成的 64 位元数据（每个字节记录对应槽位是 Empty、Deleted 还是 Occupied + H2），运行时可通过批量位运算/SIMD 指令同时对 8 个槽位的 H2 进行并行筛选。  
④ 例题分析（[12, 42, 83, 42, 19, 99, 空, 空]，目标 H2=42）：需要进一步比较完整 Key 的是第 2 个和第 4 个槽位（下标 1 和 3）。不能直接认为已经找到两个相同的 Key，因为 H2 只有 7 位（仅 128 种可能），不同 Key 碰撞出相同 H2 是常见现象；H2 只是一道低成本过滤器，必须对候选槽位执行完整的 Key 相等性比较才能确认是否真正命中。  
⑤ 新旧 Map 冲突处理区别：传统 Map（Go 1.23 及以前）采用拉链思想，主桶 8 槽满后在堆上分配并挂载 overflow 溢出桶链表；现代 Swiss Table 采用开放寻址法，当前 Group 没命中且未遇到空槽结束信号时，在当前 Table 内部按二次探测序列继续检查其他连续内存的 Group，全程没有溢出桶指针跳跃，缓存局部性更好。  

#### Q3 · Map 遍历与顺序读取（15分）
我的回答：都不能保证。 不会按 Key 大小（1, 2, 3）输出，也不会按插入顺序（3, 1, 2）输出，因为位置是哈希决定的且遍历起点随机。 也不能保证“每次遍历都不同”！因为虽然起点随机，但一共就 3 个元素，两次随机起点撞到同一套顺序的概率非常大，完全可能连续两次打印出一模一样的结果。Go 保证的是**“顺序不确定”**，而不是“每次必不同”。  
哈希表天性如此：Key 在内存里的位置由哈希值决定，本来就不按大小或插入顺序存。  
扩容会改变位置：Map 一旦扩容，原本在同一个桶里的 Key 可能会被拆散到不同的新桶里，物理顺序必然变动。  
防止开发者依赖底层细节：Go 官方故意把起点随机化，就是为了“逼”你不要偷懒依赖当前版本的内存顺序——这样将来 Go 升级底层实现（比如从传统 Map 换成 Go 1.24 的 Swiss Table）时，你的业务代码才不会突然崩掉  
“把 Key 倒进 Slice → 给 Slice 排序 → 按排好序的 Key 去 Map 里查”。  
**Go code**
// 1. 利用 Slice 预分配：len=0, cap=len(m)  
keys := make([]int, 0, len(m))  
for k := range m {  
    keys = append(keys, k)  
}  

// 2. 对 Key 排序（Go 1.21+ 也可以用 slices.Sort(keys)）  
sort.Ints(keys)  

// 3. 按排序后的 Key 顺序读取 Map  
for _, k := range keys {  
    fmt.Println(k, m[k])  
}  
提取 Key 是 O ( n ) O(n) ，排序是 O ( n log ⁡ n ) O(nlogn) ，按序查 Map 平均是 O ( n ) O(n) 。所以总时间复杂度是 O ( n log ⁡ n ) O(nlogn) ，额外空间复杂度是 O ( n ) O(n) （用于存放 keys 切片）  

#### Q4 · Map 并发安全（20分）
我的回答：虽然两个协程写的是 "apple" 和 "banana" 两个不同的 Key，但它们操作的是同一份底层共享数据结构。任何一次写入都不只是往槽位里放值，还必须顺带修改整张 Map 的公共元数据（比如记录总元素数量的 count/used 计数器、内部状态标志位等）；如果两个 Key 恰好被哈希到了同一个桶或同一个 Group，它们还会同时争抢空槽、改写 tophash 或 Control Word，甚至在触发扩容时一起改动桶数组或 Table 结构，因此不同 Key 的并发写入依然会造成内存状态破坏和数据竞争  

多个 Goroutine 同时只读（且全程没有任何写入）是安全的，前提是这张 Map 已经完成了初始化并正确发布给各协程；一个读取、另一个同时写入是不安全的；多个 Goroutine 同时写入也是不安全的  
不代表没有数据竞争，很多时候只是那次执行时两个协程恰好错开了时间点、没撞上检测条件而已。运行时的写入检测机制和 sync.Mutex 本质上是两回事：Mutex 是事前预防的互斥锁，强迫多个协程排队进出临界区，保证同一时刻只有一个人在改 Map，从而真正消除竞争；而运行时的检测只是通过标志位做的事后报警器，一旦抓到非法并发就直接抛出无法被 recover() 捕获的 fatal error 让进程崩溃，它既不能阻止竞争，也无法让 Map 变安全  
最通用稳妥的做法是用一个结构体把 map 和 sync.Mutex 封装在一起，确保无论是写入还是读取，都必须先用同一把锁加锁，并在函数结束时用 defer 解锁，从而把所有对 Map 的并发访问变成安全的串行操作（如果业务是典型的读多写少，后续还可以把 Mutex 换成允许并发读的 sync.RWMutex）  
type SafeMap struct {  
    mu sync.Mutex  
    m  map[string]int  
}  

func (s *SafeMap) Set(k string, v int) {  
    s.mu.Lock()  
    defer s.mu.Unlock()  
    s.m[k] = v  
}  

func (s *SafeMap) Get(k string) int {  
    s.mu.Lock() // 注意：有并发写时，读也必须加同一把锁！  
    defer s.mu.Unlock()  
    return s.m[k]  
}  

#### Q5 · Map Key 可比较性（20分）
我的回答：代码 A 完全合法，因为 [2]int 是定长数组且元素类型 int 可比较，所以整个数组类型可比较，能正常作 Key；代码 B 不合法，直接报编译错误，因为 []int 是切片（Slice），Go 规定切片不支持 == 比较，编译器在编译阶段就会拒绝 map[[]int]string；代码 C 能够通过编译，执行时先输出 2，随后在最后一行 m3[[]int{1, 2}] = "slice" 处触发运行时 panic——因为 m3 声明的 Key 类型是接口 any，接口类型允许编译放行，前两次插入的 100（动态类型 int）和 "100"（动态类型 string）都可比较且动态类型不同，算作 2 个不同的 Key 所以 len(m3) 为 2，但最后一行在运行时往 Map 里插入动态类型为 []int 的接口值时，底层发现该动态类型不可比较、无法执行哈希和判等，只能抛出运行时 panic。  

哈希值相同绝对不足以判断两个 Key 相等，因为不同的 Key 发生哈希碰撞算出相同的哈希值（或者相同的 tophash / H2 指纹）是完全正常的情况。哈希值和指纹的作用只是**“粗筛”**，帮 Map 快速定位到目标桶或少数几个候选槽位；在最终确认到底有没有命中时，运行时必须把候选槽位里的完整 Key 拿出来，和传入的 Key 做一次精确的相等性判断（==）。如果一个类型连“两个值是否相等”都无法比较（例如 Slice、Map、Function），Map 就无法区分到底是命中了目标还是碰上了哈希碰撞，因此 Go 从语言规范上强制要求 Map 的 Key 必须是可比较类型（注意：根本原因在于类型本身是否可比较，而不是“内容能不能修改”，比如数组变量的值也能修改但依然可以作 Key）。  
如果一个结构体只有两个 int 字段，它可以作为 Map 的 Key，因为 Go 中结构体是否可比较遵循“木桶效应”——只要它的所有字段类型都可比较，整个结构体就可比较（按各字段依次判等，工程上常用来做类似“商家 ID + 商品 ID”的联合主键）；但如果再往这个结构体里加入一个 []int 字段，由于包含了不可比较的切片类型，整个结构体就会立刻变成不可比较类型，此时再拿它作为 Map 的 Key 会在编译阶段直接报错。  
思考了 3m 17s  
**ChatGPT:**

这一轮 Map 专项第一讲，我给你 96/100 分，正式通过。  

相比上一章 Slice 的 74 分（其中有一道题未作答），这次不仅所有题目都完成了，而且在底层机制、代码判断和工程应用三个方面都表现得比较扎实。  

尤其是 Swiss Table，你已经能够解释它与传统 Map 在数据组织、哈希过滤、冲突处理和缓存局部性上的区别，而不是仅仅记住 Go 1.24 更换了 Map 实现。  

本轮没有严重的概念错误，扣分主要来自源码细节的严谨性以及少量工程遗漏。按照约定，不补考，直接进入 Map 专项最后一讲。  

### 一、Map 第一讲逐题批改
## 第三章 · Map 第一讲
96 / 100  

目前 Go 专项学习中的最高得分率  

通过  

Q1 传统 Map  

19/20  

Q2 Swiss Table  

25/25  

Q3 遍历与排序  

14/15  

Q4 并发安全  

18/20  

Q5 Key 可比较性  

20/20  

#### Q1 · 传统 Go Map 底层原理：19/20

你的回答完整覆盖了所有四个问题。  

考核内容  

得分  

hmap、bmap、桶数量  

5/5  

桶容量与 tophash  

4/5  

完整查询过程  

6/6  

溢出桶与冲突处理  

4/4  

唯一需要修正的是 tophash 的表述。  

你说它直接保存哈希值的高 8 位。整体理解正确，但实际 Runtime 会保留部分特殊值表示空槽、迁移状态等，所以高 8 位如果落入保留值范围，还会经过调整。  

传统实现的逻辑大致如下：  

**Go code**
top := uint8(hash >> (位宽 - 8))  

if top < minTopHash {  
    top += minTopHash  
}  

另外，64 位哈希值是以常见的 64 位架构为前提，并不是所有平台都使用 64 位。  

这些都是实现细节，不影响你对查询原理的理解。  

扣分分类： 表达与源码细节不够严谨，扣 1 分。  

#### Q2 · 现代 Go Map 与 Swiss Table：25/25

满分。  

你准确掌握了以下全部知识：  

Go 1.24 起默认采用 Swiss Table。  

Map、Directory、Table、Group、Slot 的层级关系。  

小型 Map 可以直接使用单个 Group。  

H1 和 H2 的分工。  

Control Word 的槽位状态与批量筛选。  

H2 碰撞后仍然需要进行完整 Key 比较。  

开放寻址与二次探测。  

新旧实现的缓存局部性差异。  

其中第四问，你明确说出了下标 1 和 3，而不是仅仅说“两个槽位”，也解释了为什么 7 位哈希指纹不足以确认相等。  

这是标准答案。  

现阶段不需要进一步研究 SIMD 指令或者 Control Word 的位运算技巧。对于 AI 应用开发、Go 后端岗位而言，你目前的回答深度已经足够。  

#### Q3 · Map 遍历与顺序读取：14/15

### 代码、复杂度和预分配方式全部正确。

**Go code**
keys := make([]int, 0, len(m))  

你已经能够主动复用上一章 Slice 的知识，而不是机械地创建空 Slice。  

扣 1 分主要来自两处过于绝对的表述：  

你的表述  

更严谨的表述  

不会按照 Key 大小或插入顺序输出  

不保证按照这些顺序输出，但偶然可能一致  

扩容后物理顺序必然变动  

扩容可能改变内部布局及遍历顺序  

Go 的规范强调的是不保证顺序，并不是禁止某种顺序出现。  

复杂度分析正确：总时间复杂度 O(n log n)，额外空间复杂度 O(n)。  

#### Q4 · Map 并发安全：18/20

这一题的核心原理全部正确，包括：  

不同 Key 也可能共享 Map 的内部状态。  

正确初始化并发布后的 Map 可以被并发只读。  

### 未经同步的并发读写、并发写入都不安全。

Runtime 检测不等同于 Mutex。  

没有触发 fatal error 不代表不存在数据竞争。  

所有相关读写必须使用同一把锁保护。  

有两个小问题。  

第一，并不是每次写入都必然修改元素数量。  

**Go code**
m["apple"] = 100 // 插入新 Key  
m["apple"] = 200 // 更新已有 Key  

第一次会增加元素数量，第二次不会。  

但这不改变并发写入不安全的结论。  

第二，你的 SafeMap 没有展示初始化方式。  

如果直接使用：  

**Go code**
var s SafeMap  
s.Set("apple", 100)  

即使正确加锁，仍然会因为向 nil Map 写入而发生 panic。  

可以增加一个构造函数：  

**Go code**
func NewSafeMap() *SafeMap {  
    return &SafeMap{  
        m: make(map[string]int),  
    }  
}  

然后：  

**Go code**
s := NewSafeMap()  
s.Set("apple", 100)  

Mutex 的零值可以直接使用，但 Map 的零值不能直接写入。这正好复习了第一章的 make/new 和 nil Map 知识。  

扣分分类： 表达问题扣 1 分，工程初始化遗漏扣 1 分。  

#### Q5 · Map Key 可比较性：20/20

满分。  

三段代码判断全部正确：  

代码  

结果  

map[[2]int]string  

合法  

map[[]int]string  

编译错误  

map[any]string 插入 int、string  

合法，输出 2  

map[any]string 插入 Slice  

运行时 panic  

结构体作为联合 Key 的解释也完全正确。  

尤其是你明确指出：  

根本原因在于类型本身是否可比较，而不是内容能不能修改。  

这一点很多 Go 初学者都会混淆。  

至此，第一章的 Interface、动态类型、Slice 和 Struct 知识已经在 Map 中形成了比较完整的联系。  

### 二、第三章第二讲：Map 扩容与内存管理

Go 第三章 · Map 专项  

3.7～3.11 / 最终讲  

3.1～3.6 底层结构与基本操作  

96 分通过  

#### 3.7 Map 扩容时机

本讲  

#### 3.8 Map 扩容过程

本讲  

#### 3.9 Map 元素取地址

本讲  

#### 3.10 删除 Key 与内存释放

本讲  

#### 3.11 边遍历边删除

本讲  

本讲最大的难点是扩容。如果你回忆上一章 Slice，会发现 Slice 扩容的逻辑其实非常简单：申请一块更大的数组，把数据复制过去。  

但 Map 扩容还需要考虑一个额外的问题：容量发生变化之后，原来 Key 的存储位置可能不再符合哈希定位规则，因此不仅要复制数据，还需要重新组织数据。  

我核对了 Go 1.23.0、Go 1.24.0 的 Runtime 源码以及官方当前展示的 Swiss Table 源码。下面以教材的传统实现为主线，补充现代实现；涉及阈值和内部字段的内容均属于具体版本的实现细节，而非语言规范的永久保证。  

#### 3.7 Go Map 的扩容时机
#### 3.7.1 传统 Map：什么是装载因子？

先回忆传统 hmap 中的两个字段：  

**Go code**
type hmap struct {  
    count int  
    B     uint8  

    // 其他字段省略  
}  

count 表示当前键值对数量，B 决定主桶数量：  

主桶数量  
=  
2  
𝐵  
主桶数量=2  
B  

传统 Go Map 的装载因子（Load Factor）通常按照下面的方式表示：  

𝛼  
=  
𝑐  
𝑜  
𝑢  
𝑛  
𝑡  
2  
𝐵  
α=  
2  
B  
count  
	​  

也就是平均每个主桶对应多少个键值对。  

注意，这里并没有除以每桶的 8 个槽位。因此传统 Go Map 所说的装载因子 6.5，并不是 650% 的槽位占用率，而是平均每个主桶对应 6.5 个元素。  

如果换算成相对于主桶槽位总数的比例：  

6.5  
8  
=  
81.25  
%  
8  
6.5  
	​  

=81.25%  
理解传统 Map 的装载因子  
示例中的元素数量和桶分布用于说明装载因子的计算方式。  

为什么不能等所有桶都填满再扩容？  

因为哈希分布不一定均匀。在整体空间尚未用完的时候，部分桶可能已经很拥挤，甚至挂接了多个溢出桶。  

如果继续插入数据：  

查询时需要扫描更多槽位。  

哈希冲突处理成本增加。  

溢出桶链条可能变长。  

内存访问的局部性下降。  

所以 Runtime 需要提前进行扩容。  

#### 3.7.2 第一种触发条件：装载因子过大

教材给出的经典阈值是 6.5。  
Golang面试题 _ 小林coding.pdf  

传统 Go Map 在插入新 Key 时，如果预计插入后的元素数量超过装载因子阈值，并满足小 Map 的额外条件，就会触发双倍扩容（Doubling Grow）。  

例如：  

**Output**
B = 3  
主桶数量 = 8  
当前元素数量 = 52  

此时：  

52  
/  
8  
=  
6.5  
52/8=6.5  

如果再插入一个新的 Key：  

53  
/  
8  
=  
6.625  
53/8=6.625  

就会超过阈值。  

于是：  

**Output**
原 B = 3，8 个主桶  
新 B = 4，16 个主桶  

注意，修改已经存在的 Key 与插入新 Key 不一样。  

**Go code**
m["apple"] = 100 // 假设是新 Key  
m["apple"] = 200 // 更新已有 Key  

第二次赋值不会增加元素数量，因此不能简单地认为每次赋值都会重新触发装载因子检查。不过，更新操作可以参与推进已经开始的扩容迁移。  

#### 3.7.3 第二种触发条件：溢出桶过多

这个问题比装载因子更值得理解。  

假设 StablePay 的商品报价缓存不断经历以下过程：  

**Output**
插入大量商品 → 删除大部分商品 → 插入新商品  

经过许多轮操作之后，即使当前 Map 元素数量并不多，底层仍然可能留下许多利用率很低的溢出桶。  

{{< go-map-overflow >}}

这种情况下，继续增加主桶数量反而可能浪费内存。  

真正需要的是重新整理已有元素，把稀疏的桶重新填充得更加紧凑。  

这就是 等量扩容（Same-size Grow）。  

传统实现中的溢出桶阈值为：  

𝑛  
𝑜  
𝑣  
𝑒  
𝑟  
𝑓  
𝑙  
𝑜  
𝑤  
≥  
2  
min  
⁡  
(  
𝐵  
,  
15  
)  
noverflow≥2  
min(B,15)  

例如：  

B  

主桶数量  

溢出桶数量阈值  

3  

8  

8  

5  

32  

32  

10  

1,024  

1,024  

15  

32,768  

32,768  

16  

65,536  

32,768  

这里需要修正教材的一处细节：Go 1.23.0 源码中的判断是大于或等于阈值，而不是严格大于；对于较大的 Map，noverflow 本身还是近似计数。  
GitHub  

#### 3.7.4 双倍扩容与等量扩容的区别
双倍扩容  
有效元素太多  

B 增加 1，主桶数量翻倍，降低装载因子。  

等量扩容  
溢出桶太多  

B 保持不变，重新组织元素，减少稀疏溢出桶。  


{{< go-map-growth >}}

按照传统 Go Map 的扩容判断进行简化模拟，假设当前未处于扩容状态，且插入的是不存在的新 Key。  
#### 3.8 Go Map 的扩容过程
#### 3.8.1 为什么双倍扩容后需要重新分配 Key？

假设原来：  

**Output**
B = 2  
主桶数量 = 4  

现在两个 Key 的哈希值分别为：  

**Output**
Key A：0010（二进制）  
Key B：0110（二进制）  

原先取哈希值的低 2 位，两者都是 10，因此都进入 Bucket 2。  

扩容后：  

**Output**
B = 3  
主桶数量 = 8  

此时需要取低 3 位：  

**Output**
Key A：010 = 2  
Key B：110 = 6  

原先处于同一个桶中的两个 Key，现在被拆分到了不同的桶。  

双倍扩容后的桶拆分  

因此，对于普通整数、字符串等 Key，在传统双倍扩容过程中，一个原桶的元素会根据新增的那一位哈希值，被分配到两个目标桶之一：  

𝑖  
或  
𝑖  
+  
2  
𝐵  
old  
i或i+2  
B  
old  
	​  

这也是为什么传统 Map 扩容不等同于 Slice 扩容。  

#### 3.8.2 什么是渐进式扩容？

假设你的后端服务有一个百万级商品缓存。  

如果某次 HTTP 请求恰好触发 Map 扩容，并且必须等待一百万条数据全部迁移完毕，才可以完成一次插入操作，那么该请求的延迟就可能明显升高。  

传统 Go 为了分摊这种开销，采用渐进式迁移（Incremental Evacuation）。  

回忆上一讲的 hmap：  

**Go code**
type hmap struct {  
    // ...  

    buckets    unsafe.Pointer  
    oldbuckets unsafe.Pointer  
    nevacuate  uintptr  
}  

这三个字段现在就有意义了。  

字段  

扩容期间的作用  

buckets  

指向新桶数组  

oldbuckets  

指向尚在迁移过程中的旧桶数组  

nevacuate  


扩容发生时，Runtime 先分配新桶数组，并记录旧数组的位置。随后在写入、更新和删除操作中逐步完成迁移。  


扩容迁移会由后续写入及相关 Map 操作逐步推进。

{{< go-map-evacuation >}}

具体到传统 Runtime 的 growWork()，一般会尝试完成两项工作：  

优先迁移当前操作所涉及的旧桶。  

如果迁移尚未完成，再推进一个尚未迁移的旧桶。  

这样既保证当前写入可以正确进行，又让整体迁移不断推进。  
GitHub  

#### 3.8.3 迁移过程中，查询去旧桶还是新桶？

这个问题是面试官很喜欢追问的地方。  

假设：  

**Go code**
value := m["apple"]  

Map 还处于扩容期间。  

如果 "apple" 对应的旧桶已经完成迁移，那么去新桶查找；如果尚未迁移，就仍然去旧桶查找。  

传统 Map 处于扩容状态时的简化读取逻辑。  

你可以把 oldbuckets 和 buckets 的共存，与之前学习数据库时接触过的数据迁移机制联系起来理解：新旧结构可以暂时同时存在，但需要明确判断一条数据当前应该从哪里读取。  

不过这里有三个重要边界：  

普通 Map 读取不会主动推进这套渐进式迁移。  

渐进式迁移不是由独立的后台 Goroutine 自动完成的。  

渐进式迁移不是并发安全机制，仍然需要应用层正确同步并发读写。  

教材中将一次性搬迁与 STW 联系起来，这个术语不够严谨。Map 扩容造成单次操作阻塞，并不等于 GC 意义上的全局 Stop the World。  

#### 3.8.4 现代 Map：Swiss Table 的扩容时机

现在进入 Go 1.24 起的现代实现。  

传统 Map 的装载因子 6.5、溢出桶数量、等量扩容等知识，不能原封不动地套用到 Swiss Table 上。  

回忆上一讲的结构：  

**Output**
Map  
 └── Directory  
      ├── Table A  
      │    ├── Group 0  
      │    └── Group 1  
      └── Table B  
           ├── Group 0  
           └── Group 1  

每个 Group 包含 8 个 Slot。  

每个 Table 独立管理自己的容量和装载状态。  

简化后的 Table 结构：  

**Go code**
type table struct {  
    used       uint16  
    capacity   uint16  
    growthLeft uint16  
    localDepth uint8  

    // 其他字段省略  
}  

字段  

含义  

used  

当前有效键值对数量  

capacity  

Table 的总槽位数量  

growthLeft  

在需要重新组织 Table 之前，还可消耗的空槽额度  

localDepth  

当前 Table 使用多少位哈希前缀进行目录划分  

对于普通的多 Group Table，其平均装载上限为每组 7 个元素，也就是：  

7  
8  
=  
87.5  
%  
8  
7  
	​  

=87.5%  

但这里存在一个重要问题：Swiss Table 不能仅仅根据有效元素数量判断是否需要扩容，因为删除操作可能留下 Tombstone（墓碑标记）。  

#### 3.8.5 Tombstone 究竟是什么？

我们上一讲介绍过 Control Byte 的三种状态。  

现在详细解释为什么需要这三种状态。  

假设某个 Group 已经完全占满，新来的 Key X 无法插入，只能按照探测规则到后续 Group 中寻找空间。  

此时查询 X 的过程是：  

**Output**
Group 0：未找到 X，也没有 Empty → 继续探测  
Group 1：找到 X → 返回  

如果我们删除 Group 0 中的一个元素，直接把对应槽位设置为 Empty，会发生什么？  

查询 X 时，运行时可能认为探测序列已经结束，提前返回“Key 不存在”。  

但实际上 X 仍然保存在 Group 1。  

这就是为什么需要 Tombstone。  

Tombstone 为什么不能直接替换成 Empty？  
未删除  
错误地标记 Empty  
正确标记 Deleted  
Deleted 表示该槽位不再存放有效元素，但不能据此判断探测结束。因此后续查询仍然会继续寻找 X。  

因此三个状态的真正含义是：  

槽位状态  

查询时的行为  

Occupied  

检查 H2，必要时比较完整 Key  

Deleted  

当前没有有效元素，但继续探测  

Empty  

检查完当前 Group 的候选 Key 后，可以结束探测  

并不是每次删除都会产生 Tombstone。  

如果当前 Group 本来就有 Empty，说明查询路径原本就可以在这里结束，那么删除元素时可以直接将对应槽位设置为 Empty。  

如果当前 Group 没有 Empty，通常需要使用 Deleted 来保持探测路径的正确性。单 Group 的小型 Map 是可以直接处理的特殊情况。  
**Go code**

#### 3.8.6 为什么 Tombstone 也会影响扩容？

假设一个普通 Table 有 128 个 Slot。  

其装载额度为：  

128  
×  
7  
8  
=  
112  
128×  
8  
7  
	​  

=112  

现在：  

**Output**
有效元素：90  
Tombstone：22  
Empty：16  

虽然 len 对应的有效元素只有 90 个，但从扩容预算角度看，90 个有效元素加上 22 个 Tombstone，已经消耗了全部 112 个额度。  

𝑔  
𝑟  
𝑜  
𝑤  
𝑡  
ℎ  
𝐿  
𝑒  
𝑓  
𝑡  
=  
112  
−  
90  
−  
22  
=  
0  
growthLeft=112−90−22=0  

如果接下来插入的元素无法复用探测路径上的 Tombstone，就可能需要重新组织或扩大 Table。  

Swiss Table 装载额度计算器  
固定 Table 容量为 128，装载额度为 112。  
有效元素 used  
90  
Tombstone 数量  
22  
有效元素 90  
Deleted 22  
Empty 16  
有效元素占用率  
70.3%  
growthLeft  
0  

装载额度耗尽。 如果新 Key 无法复用墓碑，且没有其他方式释放额度，就可能触发 Table 增长或拆分。  

简化计算模型，不模拟具体 Key 的探测路径。  

还需要区分两个版本细节：  

Go 1.24.0 的源码中，Table 的重新组织主要通过增长或拆分实现；我本次核对的官方现行源码还包含 pruneTombstones()，会尝试清除不再需要的墓碑标记，以减少不必要的增长。  

所以，不能直接背成 growthLeft == 0 就必然扩容。首先可能复用 Tombstone，较新的实现还可能尝试清理 Tombstone。  
GitHub  
+2  

#### 3.8.7 Swiss Table 的两种增长方式

现代 Go Map 的重要设计在于：每个 Table 可以独立增长。  

在 Go 1.24.0 的实现中，单个 Table 的容量上限是 1024 个 Slot。  

注意是 1024 个槽位，不是保证能放满 1024 个有效键值对。  

普通 Table 在没有 Tombstone 的情况下，其装载额度为：  

1024  
×  
7  
8  
=  
896  
1024×  
8  
7  
	​  

=896  

当需要增长时，主要有两种情况。  

情况一：Table 还没有达到容量上限。  

例如当前 Table 的容量为 256，则可以分配一个容量为 512 的新 Table，并重新插入原有的有效键值对。  

情况二：Table 已经达到容量上限。  

例如当前 Table 的容量为 1024，就不再继续增长为容量 2048 的单个 Table，而是将其拆分为两个 Table。两个新 Table 分别负责不同的哈希前缀范围。  
GitHub  
+1  

现代 Map：Table 增长与拆分  
#### 3.8.8 Directory 是如何配合 Table 拆分的？

这里补充两个 Extendible Hashing（可扩展哈希）的概念。  

Global Depth（全局深度）：整个 Directory 使用多少位哈希前缀进行寻址。  

Local Depth（局部深度）：某个 Table 当前使用多少位哈希前缀区分自己的数据范围。  

假设最初只有两个 Table：  

**Output**
Directory  
0 → Table A  
1 → Table B  

Global Depth 为 1，两个 Table 的 Local Depth 也为 1。  

现在 Table A 需要拆分，但 Table B 还有足够的空间。  

我们可以让 Directory 增加一位哈希前缀：  

**Output**
Directory  
00 → Table A0  
01 → Table A1  
10 → Table B  
11 → Table B  
Directory 中的多个入口可以指向同一个 Table，因此目录大小不等于独立 Table 的数量。  

关键是：Table B 的数据完全没有必要重新搬迁。  

当待拆分 Table 的 Local Depth 等于 Global Depth 时，需要扩大 Directory；如果 Local Depth 小于 Global Depth，则可能利用现有的目录空间完成拆分。  
**Go code**

这和传统 Map 的全局桶数组扩容形成了鲜明对比。  

#### 3.8.9 新旧 Map 扩容机制总结

比较维度  

传统 Map  

现代 Swiss Table  

装载判断  

平均每主桶约 6.5 个元素  

普通 Table 为 7/8 槽位额度  

额外触发因素  

溢出桶过多  

Tombstone 消耗装载额度  

主要增长方式  

### 双倍扩容、等量扩容

Table 增长、Table 拆分  

数据组织  

### 主桶、溢出桶

Directory、Table、Group  

迁移方式  

旧桶逐步迁移  

单个 Table 内集中重新组织  

延迟控制  

将搬迁工作分散到后续操作  

限制单次重建的数据范围  

全局扩容状态  

oldbuckets、nevacuate  

不采用传统的全局旧桶迁移机制  

这里尤其注意最后两行。  

不能说现代 Map 完全放弃了渐进增长的思想。它仍然通过多个独立 Table 实现整张 Map 的局部增长，只是不再像传统版本那样，把一个全局桶数组的迁移分散到后续多次写操作中。  

Go 官方引入这种设计的主要目的之一，就是避免大型 Map 一次性重建全部键值对所产生的高延迟。  
The Go Programming Language  

#### 3.9 为什么不能对 Map 的元素取地址？

这一题相对简单，但在实际业务开发中非常容易遇到。  

首先回忆普通变量与 Slice：  

**Go code**
x := 100  
p := &x // 合法  
**Go code**
s := []int{10, 20, 30}  
p := &s[0] // 合法  

但是：  

**Go code**
m := map[string]int{  
    "apple": 100,  
}  

p := &m["apple"] // 编译错误  

Go 语言不允许直接对 Map 的索引表达式取地址。  

根本规则：Map 元素不可寻址（Not Addressable）。  

其设计原因之一，是 Map 在扩容、重组或者其他内部操作中，元素的存储位置可能发生变化。  

{{< go-map-movement >}}

Go 直接通过语言规范禁止这种操作，而不是让开发者自行维护 Map 元素地址的有效性。  

#### 3.9.1 为什么 Map 中的 Struct 不能直接修改字段？

这个问题在实际项目中更有价值。  

假设 StablePay 需要维护商品信息：  

**Go code**
type Product struct {  
    Price int  
    Stock int  
}  

products := map[string]Product{  
    "apple": {Price: 10, Stock: 100},  
}  

如果直接写：  

**Go code**
products["apple"].Stock = 99  

会出现编译错误。  

因为 products["apple"] 不是可寻址的结构体变量。  

但我们可以直接赋值整个 Map 元素：  

**Go code**
products["apple"] = Product{  
    Price: 10,  
    Stock: 99,  
}  

Map 索引表达式虽然不可寻址，却被语言规范允许作为赋值的目标。这两件事并不矛盾。  

#### 3.9.2 解决方案一：取出副本，修改后写回
**Go code**
p := products["apple"]  

p.Stock--  

products["apple"] = p  

这里的执行过程是：  

Map 中读取 Product 值 → 复制给局部变量 p → 修改 p → 将新值写回 Map。  

这跟你之前理解的 Go 值复制机制是相通的。  

#### 3.9.3 解决方案二：使用指针类型作为 Value
**Go code**
products := map[string]*Product{  
    "apple": &Product{  
        Price: 10,  
        Stock: 100,  
    },  
}  

products["apple"].Stock--  

fmt.Println(products["apple"].Stock)  
// 99  

为什么这次可以？  

因为 Map 中保存的不再是 Product 结构体本身，而是指向 Product 对象的指针。  

即使 Map 扩容导致指针值在 Map 内部被搬迁，只要原 Product 对象仍然有效，复制出来的指针就仍然可以正常访问该对象。  

但请注意：  

**Go code**
p := products["apple"]  // 合法，取得指针值  
q := &products["apple"] // 仍然不合法  

这两种操作不一样。  

另外，map[string]*Product 只是解决了对象访问问题，并不会自动解决并发安全问题。多个 Goroutine 同时修改同一个 Product，依然需要同步机制。  

#### 3.10 Map 删除 Key 后，内存会释放吗？

这道题与第一章的 GC、指针和引用关系直接相关。  

教材中的经典答案是：  

delete 不会立即缩小 Map 的底层桶数组。  

但如果面试官问“删除之后到底有没有释放内存”，你只回答“不会”，其实不够准确。  

需要把内存分成两部分。  

#### 3.10.1 第一部分：Map 自身的存储结构

包括：  

传统 Map 的 Bucket、Overflow Bucket 等。  

现代 Map 的 Directory、Table、Group 等。  

假设一张 Map 曾经存储了一百万个元素。  

**Go code**
for k := range m {  
    delete(m, k)  
}  

执行之后：  

**Go code**
fmt.Println(len(m)) // 0  

但是 len(m) == 0 并不意味着底层结构的内存占用立即变成零。  

目前这些实现不会因为普通 delete 就自动按剩余元素数量缩小整张 Map。  

#### 3.10.2 第二部分：Key 或 Value 引用的其他对象

假设：  

**Go code**
cache := make(map[string][]byte)  

cache["document"] = make([]byte, 10<<20)  

这里 10<<20 表示 10 MiB 对应的字节数量。  

Map 的槽位中保存的是 Slice Header，它引用一个很大的底层字节数组。  

执行：  

**Go code**
delete(cache, "document")  

如果这个底层数组没有任何其他活跃引用，那么它就可能变得不可达，随后被 GC 回收。  

删除 Map 元素与对象可达性  

这就解释了为什么下面两句话可以同时成立：  

Map 的内部容量没有缩小，但删除元素仍然可能使大量关联对象被 GC 回收。  

现代 Swiss Table 在删除时也会处理相关的 Key、Value 引用，然后更新槽位状态。Tombstone 是为了保持探测路径，并不意味着被删除的业务对象必须永远保留在内存中。  
**Go code**

#### 3.10.3 如何真正降低长期占用的 Map 内存？

假设一个长时间运行的商品缓存，曾经存储一百万个商品，现在只剩下一百个。  

我们可以考虑三种处理方式。  

操作  

删除元素  

是否重新建立底层结构  

delete(m, k)  

删除指定元素  

通常不缩小  

clear(m)  

删除全部元素  

通常保留原有容量  

m = nil  

当前变量不再引用 Map  

原 Map 无其他引用时可被回收  

创建新 Map 并复制有效元素  

保留需要的数据  

是  

clear() 是 Go 1.21 引入的内建函数，可以方便地清空 Map。  
The Go Programming Language  

如果需要保留剩余元素，并且希望减少曾经大量增长的底层存储，可以主动重建 Map：  

**Go code**
newMap := make(map[string]int, len(oldMap))  

for k, v := range oldMap {  
    newMap[k] = v  
}  

oldMap = newMap  

不过重建过程本身有代价：需要遍历有效元素并分配新的空间，期间新旧 Map 可能同时占用内存。  

对于高并发后端系统，还需要确保整个替换过程受到适当的同步保护。  

#### 3.10.4 Map 赋值与共享引用

下面是一个结合前面全部知识的例子。  

**Go code**
a := map[string]int{  
    "apple": 100,  
}  

b := a  

a = nil  

fmt.Println(len(a))     // 0  
fmt.Println(b["apple"]) // 100  

为什么 a = nil 后，b 仍然可以正常读取？  

因为 b := a 复制的是 Map 值，它们原先引用同一个底层 Map。  

将 a 置为 nil，只是移除了这一条引用，不会影响 b 保存的引用。  

这和 Slice Header 复制后重新赋值的知识有相似之处。  

但如果改成：  

**Go code**
clear(a)  

那么 b 也会看到空 Map，因为 clear 修改的是两者共享的底层数据结构，而不是仅仅给 a 重新赋值。  

还有最后一个性能边界：即使 GC 已经回收了不可达对象的堆内存，进程的 RSS 也不一定立刻下降。运行时可能将内存保留用于后续分配，而不是立即归还给操作系统。  

这个问题将在内存管理和 GC 专章继续学习。  

#### 3.11 Map 可以边遍历边删除吗？

答案是：  

在没有未经同步的并发访问的情况下，可以在遍历 Map 的同时删除元素。  

这不是 Runtime 碰巧允许的行为，而是 Go 语言规范明确支持的操作。  

例如：  

**Go code**
m := map[string]int{  
    "apple":  100,  
    "banana": 0,  
    "orange": 50,  
}  

for k, v := range m {  
    if v == 0 {  
        delete(m, k)  
    }  
}  

最终：  

**Output**
apple:100  
orange:50  

这在后端开发中非常实用，例如删除过期报价、无库存商品或者失效的会话记录。  

#### 3.11.1 删除当前正在遍历的 Key
**Go code**
for k := range m {  
    delete(m, k)  
}  

这是合法的，最终可以删除全部元素。  

#### 3.11.2 删除尚未遍历到的 Key

来看下面这段代码：  

**Go code**
m := map[int]string{  
    1: "A",  
    2: "B",  
    3: "C",  
}  

for k := range m {  
    fmt.Println(k)  

    if k == 1 {  
        delete(m, 2)  
    }  
}  

这里能否保证打印出 2？  

不能。  

模拟边遍历边删除  
选择原本可能出现的遍历次序，观察删除 Key 2 对输出的影响。  
1 → 2 → 3  
删除 Key 2  
跳过  
正常输出  
实际打印结果  

1  
3  

如果 Key 2 在被访问前已经删除，就不会被本轮遍历产生；如果已经打印过，则无法撤销之前的输出。  

Go 规范关于遍历期间修改 Map 的规则可以概括如下：  

操作  

遍历行为  

删除当前元素  

合法  

删除尚未访问的元素  

该元素不会再被本轮遍历访问  

删除已经访问的元素  

不影响先前已经产生的结果  

插入新元素  

本轮可能访问，也可能跳过  

更新尚未访问的已有元素  

到达时可读取更新后的值  

这些规则并没有因为 Go 1.24 更换 Map 实现而改变。  
The Go Programming Language  
+1  

#### 3.11.3 并发遍历与删除

下面这种写法则不安全：  

**Go code**
go func() {  
    for k, v := range m {  
        fmt.Println(k, v)  
    }  
}()  

go func() {  
    delete(m, "apple")  
}()  

因为这是两个 Goroutine 未经同步地访问同一个 Map，其中存在写入操作。  

在某些情况下会触发：  

**Output**
fatal error: concurrent map iteration and map write  

正确的方案之一是给遍历与删除操作使用同一把锁。  

**Go code**
mu.Lock()  

for k, v := range m {  
    if v == 0 {  
        delete(m, k)  
    }  
}  

mu.Unlock()  

如果使用 sync.RWMutex，这里必须获取写锁，而不是读锁，因为循环内部包含删除操作。  

这就是上一讲并发安全知识的直接应用。  

### 三、Map 专项业务综合案例

结合你的 StablePay 项目，可以把本章知识串联成一个进程内商品报价缓存。  

假设我们需要缓存商品报价，并定期删除过期报价，同时保证多个 HTTP 请求能够安全地访问它。  

**Go code**
type QuoteKey struct {  
    MerchantID int  
    ProductID  int  
}  

type Quote struct {  
    Price     int64  
    ExpiresAt time.Time  
}  

type QuoteCache struct {  
    mu   sync.RWMutex  
    data map[QuoteKey]Quote  
}  

初始化时使用容量提示：  

**Go code**
func NewQuoteCache() *QuoteCache {  
    return &QuoteCache{  
        data: make(map[QuoteKey]Quote, 1000),  
    }  
}  

Map 的 make 第二个参数只是初始容量提示（Capacity Hint），不等同于 Slice 可直接获取的 cap，Map 也不支持 cap(m)。  

写入：  

**Go code**
func (c *QuoteCache) Set(k QuoteKey, q Quote) {  
    c.mu.Lock()  
    defer c.mu.Unlock()  

    c.data[k] = q  
}  

读取：  

**Go code**
func (c *QuoteCache) Get(k QuoteKey) (Quote, bool) {  
    c.mu.RLock()  
    defer c.mu.RUnlock()  

    q, ok := c.data[k]  
    return q, ok  
}  

删除过期报价：  

**Go code**
func (c *QuoteCache) Cleanup(now time.Time) {  
    c.mu.Lock()  
    defer c.mu.Unlock()  

    for k, q := range c.data {  
        if !q.ExpiresAt.After(now) {  
            delete(c.data, k)  
        }  
    }  
}  

必要时重建底层 Map：  

**Go code**
func (c *QuoteCache) Compact() {  
    c.mu.Lock()  
    defer c.mu.Unlock()  

    next := make(map[QuoteKey]Quote, len(c.data))  

    for k, q := range c.data {  
        next[k] = q  
    }  

    c.data = next  
}  

这几十行代码实际上已经覆盖了我们这两讲中非常多的知识。  

代码设计  

对应的八股知识  

QuoteKey  

Struct 可比较性、联合 Key  

make(map, 1000)  

Map 初始化、减少不必要的增长  

sync.RWMutex  

Map 并发安全  

defer Unlock()  

资源释放  

q, ok := c.data[k]  

零值与 Key 存在性判断  

range + delete  

遍历期间删除元素  

Compact()  

### 删除不自动缩容、主动重建 Map

这是为了教学而编写的业务示例，并不代表 StablePay 仓库当前已经采用该实现。实际工程中，重建大型 Map 还需要考虑锁持有时间、峰值内存和请求延迟。  

### 四、Map 全章节面试速记

至此，《小林 Coding》第三章 3.1～3.11 全部讲解完成。  

面试考点  

核心记忆  

传统 Map 结构  

hmap、bmap、8 槽、tophash  

现代 Map 结构  

Directory、Table、Group、H2、Control Word  

传统扩容条件  

装载因子 6.5、溢出桶过多  

传统扩容过程  

### 双倍或等量增长、渐进式迁移

现代扩容条件  

7/8 装载额度、Tombstone  

现代扩容过程  

Table 增长、1024 槽位上限、Table 拆分  

Tombstone  

删除元素但保留探测路径  

遍历顺序  

不保证顺序，需要自行排序  

并发安全  

只读可以，并发读写需要同步  

Key 类型  

必须可比较，接口需检查动态类型  

元素取地址  

不可寻址，可以复制值或保存指针  

删除与内存  

关联对象可被 GC，Map 通常不会自动缩容  

边遍历边删除  

合法，但不代表并发安全  

对于你的求职方向，我认为 Map 学到这里已经足够，不需要再花时间研究 Control Word 的具体机器指令、完整探测公式或者逐行阅读 Runtime 源码。  

接下来应该把更多精力投入 Channel、Sync、Context 和 GMP，它们对后端并发编程的帮助更直接。  

### 五、Map 第二讲费曼考核

本次满分 100 分，共六道题。完成后正式结束 Map 专项，不进行补考。  

这次的重点是区分传统和现代实现，以及正确推演删除、取地址和引用共享的实际代码行为。  

## 第三章 · Map 最终考核

6 / 6  

1  

2  

3  

4  

5  

6  

#### Q6 · 遍历期间删除
10 分  

m := map[int]string{  
    1: "A",  
    2: "B",  
    3: "C",  
}  

for k := range m {  
    fmt.Println(k)  
    if k == 1 {  
        delete(m, 2)  
    }  
}  
fmt.Println(len(m))  

① 这段代码是否合法？能否保证打印 Key 2？如果尚未访问 Key 2 时就删除它，会发生什么？  
② 最后一行 len(m) 输出什么？  
③ 如果改成遍历期间插入新的 Key，本轮一定会访问它吗？  
④ 如果另一个 Goroutine 在当前 Goroutine 遍历时删除 Map 元素，是否安全？应该如何保护？  

未作答题目计零分，请提交前检查。  
### 六、当前 Go 八股学习进度
专项成绩记录  
0%  
25%  
50%  
75%  
100%  
Go 基础  
Slice  
Map 第一讲  
Go 基础: 得分率 84.5%  
Slice: 得分率 74%  
Map 第一讲: 得分率 96%  
基础章采用五讲首次考试总分 186/220 换算；Slice 有一道 20 分题未作答。  

第一章 基础面试题  

84.5 分  

第二章 Slice  

74 分  

第三章 Map  

第一讲 96 分，最终考核待完成  

第四章 Channel  

下一章  

第五章 Sync  

待学习  

第六章 Context  

待学习  

第七章 Interface  

待学习  

第八章 反射  

待学习  

第九章 GMP  

待学习  

第十章 内存管理  

待学习  

第十一章 GC  

待学习  

下一章 Channel 是整个 Go 学习过程中的一个重要转折点。  

### 此前基础、Slice 和 Map 主要研究数据如何存储、复制和访问；从 Channel 开始，我们将正式研究多个 Goroutine 如何通信、阻塞、唤醒、协调执行顺序以及避免资源泄漏。

### 这部分也能够与之前学过的操作系统、消息队列和后端并发知识结合起来。我们仍然保持先讲后考、无论成绩如何直接推进的学习方式。
