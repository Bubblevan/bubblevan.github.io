# Elasticsearch 学习笔记：从倒排索引到分布式搜索

## 学习路线

你已经学过 MySQL、Redis、Kafka 和 RocketMQ，不需要把 ES 当作一门完全陌生的分布式系统从头背起。我们会先借熟悉的概念搭脚手架，再把搜索引擎真正不同的部分讲清楚。

| 讲次 | 主题 | 对应 PDF | 讲解 / 考核 | 这一讲结束时能回答 |
|---|---|---:|---:|---|
| 1 | 倒排索引与 Lucene 底层原理 | 1–8 页 | 25–35 / 15–20 分钟 | 为什么 ES 能按词项快速找到文档？Term Index、Posting List、Doc Values 和 Segment 分别解决什么问题？ |
| 2 | ES 分布式架构 | 9–13 页 | 20–25 / 10–15 分钟 | 一个 Lucene 搜索库怎样变成可扩展、有副本、能故障转移的集群？ |
| 3 | 读写流程与业务应用 | 13–15 页及补充 | 30–35 / 15–20 分钟 | 写入成功为什么可能暂时搜不到？Query/Fetch、BM25、RRF 和 MySQL 同步怎样串起来？ |

三讲合计约 2–2.5 小时，含轻量费曼考核。这里的目标是尽快建立可复述的概念框架，能应对 Agent 开发和 AI 应用方向的技术选型追问；不是训练搜索引擎基础设施开发。每讲都从一个实际问题出发，讲清基础概念和设计原因，再用商品搜索或 Agent Memory 走一遍，最后用 4–5 道综合题检查理解。不补考，答完批改后直接进入下一讲；第三讲最后一轮会顺带复习全章。

我们会把内容串成一条故事线：StablePay 先要搜索商品，于是需要倒排索引；商品越来越多，单个搜索库需要分片和副本；用户开始写入、搜索后，又会遇到 Refresh 和排序；最后要让 MySQL 的价格变更可靠地追到 ES。EviEpoch 的 Memory 会在 BM25 和混合检索部分接上这条线。

下面的交互演示按知识点放置。它们只在浏览器本地更新，不连接 ES 集群；自测答案和自评分不会上传。复习时可以先读完一讲，合上答案用自己的话讲一遍，再做本讲末尾的费曼题。每轮参考分数和薄弱点是原分享对话中的实际复盘；网页里的答题框则用于以后复习时重新自测。

## 第一讲：倒排索引与 Lucene 底层原理

学习目标：从最朴素的文本搜索出发，理解 ES 为什么能快速找出相关文档，以及 Lucene 如何组织、取回和维护这些数据。本讲先讲单个搜索库内部怎样工作，暂时不考分片和集群故障。

### 1. 为什么需要 Elasticsearch？

Elasticsearch（简称 ES）是基于 Apache Lucene 构建的分布式搜索与分析引擎，适合全文检索、相关性排序、过滤和聚合。Lucene 负责单个分片内部的检索结构；ES 在其上提供集群、分片、副本、HTTP API 和请求协调。

先想象你在 StablePay 买东西：你输入“苹果耳机”，期待系统马上找出相关商品，并把更符合意思的排在前面。MySQL 很适合保存商品、价格和库存这些业务事实；但如果查询要求从一段文本中间找任意子串，普通 B+ 树索引通常不能像查主键那样直接定位。

```sql
SELECT * FROM products WHERE name LIKE '%耳机%';
```

可以把普通 B+ 树想成按完整键值排好序的电话簿：查姓氏开头是“耳机”的条目比较容易，查任意位置含有“耳机”的字符串则很难沿着排序方向跳到目标范围。数据量、相关性排序和文本查询要求增长后，逐条检查文本会越来越贵。

ES 换了一个思路：在商品进入搜索库时先分析文本，提前整理好“词项 → 文档”的查找路线。查询时就能先按词找候选，再决定谁更相关。它用额外的索引空间换取文本查找能力，和 MySQL 分工合作，而不是取代 MySQL 的事务能力。

| 维度 | MySQL | Elasticsearch |
|---|---|---|
| 主要职责 | 关系数据、事务和业务事实 | 全文检索、相关性排序与搜索分析 |
| 常用索引方式 | B+ 树等 | 倒排索引；数值、日期、向量等字段还会使用各自的数据结构 |
| 擅长场景 | 主键/条件查询、事务更新、关系约束 | 分词检索、相关性排序、大量条件组合与聚合 |
| 数据定位 | 常作为业务事实源 | 常作为可重建的查询侧索引 |

这不是“ES 一定比 MySQL 快”的比较。MySQL 也有 FULLTEXT 等全文能力；具体选择要看分词、相关性、多字段筛选、聚合和运维需求。一个常见架构是 MySQL 保存订单、价格、库存等权威数据，ES 保存适合检索的投影。搜索结果可以短暂滞后，支付和结算仍应回查权威数据源。

### 先看一眼全貌，再逐层拆开

先不用背名词。下面这张图只回答一个问题：ES 管理集群和分片，Lucene 在每个分片副本里做搜索，Segment 是 Lucene 内部的索引块。第一讲我们先放大看单个搜索库；第二讲再讲 Cluster、Node 和副本怎样把它们组织起来。

```mermaid
flowchart TB
    C[Elasticsearch Cluster] --> I[ES Index：逻辑文档集合]
    I --> P[Primary Shard：文档归属的主分片]
    I --> R[Replica Shard：主分片的副本]
    P --> L[Lucene Index：一个分片副本内部的搜索库]
    R --> L2[独立的 Lucene Index 副本]
    L --> S[多个不可变 Segment]
    S --> X[倒排索引、Stored Fields、Doc Values 等]
```

最容易混淆的是两个 “Index”：Elasticsearch 的 **Index** 是一组文档的逻辑容器；Lucene 的 **Index** 是一个分片副本内部由多个 Segment 组成的搜索库。一个 ES Index 会被分成若干 shard，每个 shard copy 都是一个独立的 Lucene Index。

| 概念 | 可以这样理解 | 注意边界 |
|---|---|---|
| Cluster | 一组协作的 ES 节点 | 单节点实例也是一个 cluster |
| Node | 运行 ES 的进程/服务节点 | 节点可同时承担多个角色 |
| Index | 文档集合与映射、设置的逻辑单元 | 不等同于一台 Lucene 库 |
| Document | 以 JSON 表示的一条记录 | 由 mapping 解释字段类型 |
| Shard | Index 的一个数据分片 | shard copy 底层是 Lucene Index |
| Segment | Lucene 内部的不可变索引段 | 新文档经 refresh 后形成可搜索结构；后续由 merge 合并 |

### 2. 倒排索引：从词项找到文档

平常我们看到的是“每篇商品描述里有哪些词”，这叫正向看文档。搜索时更想反过来问：“包含‘耳机’这个词的是哪些商品？”倒排索引提前把答案整理出来。先用一个很小的商品清单看清这个方向。

假设有四条商品文档：

| 文档 ID | 文本 |
|---:|---|
| 1 | 苹果 无线 耳机 |
| 2 | 小米 无线 耳机 |
| 3 | 苹果 手机 |
| 4 | 索尼 有线 耳机 |

正向存储可看作 `文档 → 词项`。倒排索引反过来记录 `词项 → 包含该词的文档`：

| Term | Posting List（简化为文档 ID） |
|---|---|
| 苹果 | 1, 3 |
| 小米 | 2 |
| 索尼 | 4 |
| 无线 | 1, 2 |
| 有线 | 4 |
| 耳机 | 1, 2, 4 |
| 手机 | 3 |

搜索“苹果 AND 耳机”时，系统可取两个 Posting List 的交集：`{1, 3} ∩ {1, 2, 4} = {1}`；使用 OR 时则取并集。实际搜索还会根据查询类型、字段和相关性评分执行更复杂的匹配与排序。

#### 2.1 Analyzer、Term 与 Posting List

文本字段通常会经过 analysis：可包含字符过滤、tokenizer 和 token filter。产出的 token 规范化后成为用于索引的 term。一个 term 不一定等于日常语言中的完整单词；中文检索效果尤其依赖适合语料和查询的 analyzer。索引时和查询时的分析配置需要一致或有意识地配对。

倒排列表不只含文档 ID。按字段和查询能力，Lucene 还可能保存词频、词项位置和偏移量等信息，以支持评分、短语查询和高亮。PDF 的小例子为了易读，把这些信息省略了。

{{< elasticsearch-lab component="index" >}}

### 3. 倒排索引的三大组成结构

现在我们已经有了“词项 → 文档”的方向。接下来的问题是：词项只有几个时很好查，如果有数百万个词项，系统怎样快速找到我们要的那一个？可以把查找过程想成先导航到目录，再确认关键词，最后拿到页码。

#### 3.1 Term Dictionary（词项字典）

词项字典按一定顺序组织 term；Posting List 保存每个 term 对应的匹配信息。可以先把字典想成书末的关键词目录，但真实 Lucene 的结构比普通数组和二分查找更紧凑。

#### 3.2 Posting List（倒排列表）

Posting List 是每个 term 对应的文档列表。除了文档 ID，按字段和索引选项，它还可能包含词频、词项位置和字符偏移量，以支持评分、短语查询和高亮。

#### 3.3 Term Index（词项索引）

当词项字典很大时，如果每次查词都从磁盘读很多词项，成本会很高；因此还需要一个更紧凑的结构，帮助定位字典中可能包含目标词项的区域。

可以把资料里的 `follow` / `forward` 共享 `fo` 前缀图，当作“前缀可以复用、索引可以压缩”的直觉。

这张图不是 Lucene 内部数据格式的完整结构，也不能据此理解为整份词项字典会常驻内存并简单二分查找。Lucene 会用压缩过的词项字典与索引结构定位词项，磁盘、内存和缓存共同参与查询。

#### 3.4 把三个结构串起来

可以先记住这个查找顺序：**Term Index 定位词典区域 → Term Dictionary 找到精确词项 → Posting List 返回文档 ID**。类比查厚书时，Term Index 像精简的目录导航，Dictionary 像完整词典目录，Posting List 像每个关键词对应的页码。

### 4. 找到文档后怎样排序并取回内容？

倒排索引先告诉我们“哪些商品可能匹配”，但它只解决了找候选的问题。接下来还有两件事：按价格等字段排序时从哪里读值？挑出前 10 件后，怎样取回名称、图片和价格给用户看？

一个 Lucene Segment 是一个不可变的索引片段。为了理解检索、取回和排序，可以先把它拆成下面几类结构：

| 结构 | 访问方向 | 常见用途 | 易错点 |
|---|---|---|---|
| Inverted Index | Term → 文档 | 全文检索、词项匹配和评分 | 字段类型、analyzer 和索引选项决定可用能力 |
| Term Dictionary / Term Index | Term → 词典中的位置 | 定位 term 及其倒排信息 | 简化的前缀图不是 Lucene 文件结构的原样截图 |
| Stored Fields / `_source` | 文档 ID → 字段内容 | 搜索命中后取回文档 | ES 常从 `_source` 返回原 JSON；它与 Lucene Stored Fields 有联系，但不能简单划等号 |
| Doc Values | 字段值 → 按文档组织的列式访问 | 排序、聚合、脚本访问 | keyword、数值、日期等常用；`text` 通常不适合排序和聚合 |

倒排索引回答“哪些文档含有这个词”；Doc Values 适合“按字段值排序或聚合”；`_source` 则保留可供返回的原始 JSON 文档。这是查询时不同的访问路径，不是同一份数据重复做同一件事。

{{< elasticsearch-lab component="storage-model" >}}

### 5. Segment（段）：让搜索和写入都能并行

现在有了倒排索引，新的商品还会不断进来。Lucene 是否要每次都停下搜索、原地改写整份索引？如果读请求正在使用这份索引，并发维护就会变复杂。Lucene 的办法是把搜索库切成多个不可变的 Segment：旧段继续供搜索使用，新内容另行写入，之后再在后台整理。

如果每次新增或修改文档都要原地重写一堆索引结构，并发读写会更复杂。Lucene 采用不可变 Segment：新写入先进入缓冲，随后形成新的 Segment；旧 Segment 可继续服务搜索。后台再把多个较小 Segment 合并，回收已删除或更新文档的旧版本并控制段数量。

因此，Segment 合并不是分片扩容；它是单个 Lucene 索引内部的维护过程。段过多会增加搜索和文件管理成本，但合并本身也消耗 I/O 与 CPU。

{{< elasticsearch-lab component="segment" >}}

### 6. Lucene 到底是什么？

可以把 Lucene 当成“搜索引擎的底层工具箱”：它负责建立和查询搜索索引。一个 Lucene Index 由多个 Segment 组成；每个 Segment 中有倒排索引等结构。Elasticsearch 在这些 Lucene 搜索库之上增加分片、复制、集群协调和 HTTP 接口，让它可以作为分布式服务使用。

第一讲先把这条关系放在脑中：**ES 提供分布式搜索服务，Lucene 执行单个 shard copy 内的搜索，Segment 是 Lucene Index 的组成部分。** 现在不用背集群细节；下一讲我们再把单个 Lucene 搜索库放进 Shard 和 Node 组成的集群里。

### 7. 迁移到 Agent Memory：倒排索引有什么用？

如果 EviEpoch 里保存了一条“支付平台返回 `SIGN_VERIFY_FAILED`”的记忆，后来用户又搜索这个精确错误码，倒排索引能直接定位包含该词项的记忆。词项匹配不需要先调用 Embedding 模型，因此对错误码、类名、专有名词很有帮助。

如果用户换成“之前支付的身份验证问题”，词面不同，语义检索可能更有用。第三讲会把这两种检索方式合起来讲。

### 8. 第一讲知识体系总结

我们从“全文扫描太慢”开始，逐步得到一条搜索路线。先别急着背英文缩写，只要能说清每一步在回答什么问题：

```mermaid
flowchart LR
    Q[用户输入查询] --> A[Analyzer 分析文本]
    A --> T[Term 词项]
    T --> TI[Term Index 导航]
    TI --> TD[Term Dictionary 找到词项]
    TD --> PL[Posting List 找候选文档]
    PL --> BM[BM25 按文本相关性排序]
    PL --> DV[Doc Values 读取字段值并排序]
    BM --> S[选出 Top N]
    DV --> S
    S --> SRC[Stored Fields / _source 返回内容]
```

再用自己的话复述一次：查询先变成 Term，索引结构找到候选，系统给候选排序，最后只取回需要展示的文档。Segment Merge 负责在后台维护段；FST 的构造算法暂时不用深挖，先知道它帮助压缩和定位词项即可。

### 9. 第一讲费曼考核

{{< elasticsearch-lab component="quiz" round="first" >}}

分享页记录的第一轮成绩是 **87/100**（Q1 13/15、Q2 20/25、Q3 12/15、Q4 18/20、Q5 24/25），整体已经能从设计动机解释主要结构。复盘时有几处很值得记住：

- B+ 树不是“一个文档一个文档点开看”；`LIKE '%耳机%'` 的前导通配符让普通 B+ 树很难定位索引范围。
- 倒排索引题必须使用题目给的三篇文档，不要把之前例子里的 Doc 4 也带进来。
- Term Index 是紧凑的定位辅助，不是给每个 term 单独建一条完整索引。
- 排序时 Doc Values 提供价格列；排序结果最后由 Stored Fields / `_source` 取回。只排序时不需要把“聚合”也说进去。
- Segment 更新和删除都要提旧版本标记删除；Merge 会清理这些旧版本，但会消耗 CPU 和 I/O。

不补考，直接进入第二讲：我们已经看懂一个 Lucene 搜索库，现在看它如何放进集群。

## 第二讲：Elasticsearch 分布式架构

第一讲主要看单个搜索库内部。现在把镜头拉远，先不用学新算法，只解决四个工程问题：单个 Lucene 存的数据太多怎么办？一台机器的计算资源不够怎么办？某台机器突然宕机怎么办？谁来管理整个集群？这些问题和你在 Kafka、Redis、MySQL 里见过的水平扩展、复制和节点分工很像。

### 1. ES、Shard 与 Lucene 的层级

先把上一讲的搜索库放回集群里看。ES Index 是逻辑上的商品集合；Shard 是切分后的一部分数据；每个主分片或副本内部都各有一个 Lucene Index；Lucene Index 再由多个 Segment 组成。倒排索引位于 Segment 内部。你可以把它想成书店先把一套书分给多个书架管理，每个书架自己有目录；这里“分书架”是 Shard，“书架里的目录和书页结构”由 Lucene 管理。

```mermaid
flowchart LR
    I[ES Index：商品逻辑集合] --> P[Shard 0：Primary]
    I --> R[Shard 0：Replica]
    P --> N1[Node A]
    R --> N2[Node B]
    N1 --> L1[各自的 Lucene Index]
    N2 --> L2[各自的 Lucene Index]
    L1 --> S1[Segment 与倒排索引]
    L2 --> S2[Segment 与倒排索引]
```

图里最重要的是：主分片和副本是两份独立的 shard copy，各自在某个 Node 上保存自己的 Lucene 搜索库。因此后面谈副本时，我们讨论的是数据冗余；谈 Lucene 时，讨论的是单个分片副本内部怎么搜索。

这张图里相似的词有三个：Elasticsearch **Index**、Lucene **Index** 和上一讲的 **Term Index**。它们名字相似，但层级和职责完全不同。

### 2. 分片、副本与节点角色

ES 把一个 Index 拆成 shard，分散到多个节点上，让索引和查询能并行执行。一个文档属于某个主分片；副本分片保存该主分片的数据副本，可在故障时参与提升，也能承接搜索读取。

| 组件 | 主要作用 | 扩容方式/限制 |
|---|---|---|
| Primary shard | 接受该分片组的索引操作 | 主分片数通常在创建 Index 时确定；不要把“加 Node”理解为自动重新切分主分片 |
| Replica shard | 冗余数据、故障恢复、分担读取 | 副本数可动态调整；同一 shard 的副本不能放在同一节点上 |
| Data node | 保存 shard 数据并执行检索、聚合 | 数据容量或查询压力不足时增加数据节点并由集群重新分配分片 |
| Master-eligible node | 参与选主；当选 master 后管理集群状态和分片分配 | 生产集群要为选主与集群状态更新留足资源 |
| Ingest node | 执行摄取 pipeline | 摄取转换压力明显时可独立规划 |
| Coordinating node | 接收请求、路由并归并结果 | 每个节点都可协调请求；只有显式配置空角色列表时才是专用协调节点 |

#### 2.1 节点分工与选主

可以先借用熟悉的分布式系统概念：Shard 有点像 Kafka 的 partition，Node 有点像运行 broker 的机器，Replica 又能让数据在节点故障时有可用副本。这个类比只帮助理解“分片、分布和冗余”；ES 的分片底层是 Lucene Index，查询评分、集群协调等细节不能直接照搬 Kafka。

小集群中一个节点可以兼任多个角色；规模和负载增长后，可以把主节点、数据节点、摄取节点等职责拆开独立扩展。Master 是控制面角色，不是“存放全部数据的中心节点”；数据实际保存在各 shard copy 上。

集群协调依靠 master-eligible 节点的投票配置和多数派规则来选主、提交集群状态。把这段简单说成“节点之间用 Raft 同步所有数据”会误导：集群元数据协调、分片数据复制和搜索请求分发是不同机制。多数派主要保护集群状态决策，文档副本则由 shard replication 负责。

#### 2.2 主分片和副本怎样保持可用

写入请求路由到主分片；主分片把操作复制到当前 in-sync 副本集合。副本可用于搜索和读取；主分片失效时，集群在符合条件的副本中提升新的主分片。副本提高冗余与读容量，但不会让“同一主分片”自动获得无限并行写能力，也不等于备份：误删、逻辑错误和集群级损坏仍需要快照等备份方案。

分片设计要根据数据量、并发、恢复时间和集群节点数规划。过少会限制并行与容量；过多会增加集群状态、文件句柄和查询协调开销。扩节点可以移动已有分片，不能随意把已创建 Index 的主分片数原地改成另一个值。

{{< elasticsearch-lab component="shards" >}}

### 3. 第二讲费曼考核

本轮共 4 题、100 分。前一轮我们只看一座 Lucene“书架”如何搜索；现在检查你是否能把它放进 Index、Shard、Node 和 Cluster 组成的分布式系统。先答题，再按参考要点给自己评分。

{{< elasticsearch-lab component="quiz" round="second" >}}

原分享对话中的第二轮成绩是 **78/100**（Q1 16/25、Q2 29/30、Q3 21/25、Q4 12/20）。你已经理解分片为什么能扩展容量，也能迁移 Kafka 和 Redis 的副本概念；主要需要修正的是 ES 自己的层级，以及故障后的恢复顺序：

- ES Index 是逻辑文档集合，Lucene Index 是每个 shard copy 内部的搜索库，Term Index 是词典的定位辅助结构；三个 Index 不是同一层。
- 同一个 shard 的主分片和副本不能放在同一个 Node，否则一次节点故障会同时带走两份数据。
- Master-eligible 节点也可以同时是 Data Node；只有专用 master 才不保存 shard 数据。Master 管集群状态，Primary Shard 管某个数据分片组，两者处于不同层次。
- 故障后应尽快提升仍然可用的合格副本。所有主分片都在但副本缺失时是 Yellow；任意一个主分片没有可用副本时是 Red。
- 在题目给定的摆放中，A 宕机后应把 Node B 上的 Replica 0 提升为 Primary 0；主分片仍齐全但缺少副本时是 Yellow。若 Node B 随后也宕机，Shard 1 没有任何可用副本，集群会变为 Red。单节点无法让同一个 Shard 的主副本同时分配在自己身上，因此会是 Yellow。
- 原分享的两节点故障题需要说明一个前提：数据节点 A/B 失效切换时，集群仍须有有效的 master 选举多数派。若 A、B 是仅有的两个投票节点，A 宕机后剩余一票本身不足以保证集群继续做协调决策。

不补考，进入最后一讲。此时静态架构和底层索引结构已经讲完，接下来只要沿着一条商品请求，走一遍写入、可搜索、召回和结算。

## 第三讲：ES 完整读写流程与业务应用

本讲沿着商品从“商家改价”到“用户搜索并下单”的过程，把静态概念串成流水线。先看写入为什么不等于马上能搜，再看分片怎样执行查询、BM25 怎样排序，最后处理 ES 和 MySQL 之间的数据同步。EviEpoch 的 Agent Memory 会在 BM25 和混合检索部分作为另一个例子。

本讲对应 PDF 第 13–15 页及补充内容，预计讲解 30–35 分钟、最后综合考核 15–20 分钟。

### 1. 写入与搜索的完整路径

#### 写入：协调、路由、主分片、副本

假设商家把一件新耳机放进商品目录。客户端不需要自己知道哪个 Node 存着这件商品：请求先到一个协调节点，ES 根据文档 ID 或 routing 找到主分片，再由主分片执行操作并复制给符合条件的副本。

```mermaid
sequenceDiagram
    participant C as Client
    participant N as Coordinating Node
    participant P as Primary Shard
    participant R as In-sync Replica
    C->>N: Index / Update / Delete
    N->>N: 按文档 ID（或自定义 routing）定位 shard
    N->>P: 转发到当前主分片
    P->>P: 校验并在本地执行索引操作
    P->>R: 复制操作到 in-sync 副本
    R-->>P: 副本操作完成
    P-->>N: 主分片阶段完成
    N-->>C: 返回写入响应
```

写入响应表示本次索引操作按当前复制模型完成，并不代表新文档已经对普通搜索可见。副本失败时，ES 还要协调更新 in-sync 集合，不能把“所有配置的副本永远都成功”当成统一时序。复制确认与持久化、refresh 可见性也要分开理解。

{{< elasticsearch-lab component="write-lifecycle" >}}

#### 搜索：Query Phase 与 Fetch Phase

用户随后搜索“无线耳机”。搜索不是把所有商品全文搬到协调节点再筛选，而是让相关分片先各自找候选、给候选打分，然后由协调节点选出全局前几名，最后才取回这些商品需要展示的字段。

```mermaid
flowchart LR
    C[客户端查询] --> N[协调节点]
    N --> S[相关分片的一个可用副本]
    S --> Q[Query Phase：倒排索引查候选并评分]
    Q --> M[协调节点归并各分片候选]
    M --> F[Fetch Phase：只取最终命中文档]
    F --> R[返回结果]
```

1. 客户端请求到达协调节点。集群状态帮助它找到目标 Index 的分片位置；routing 等设置可以缩小需要访问的分片范围。
2. 每个相关分片在本地执行查询，从 Segment 的索引结构中找候选、评分或计算排序值，再把候选信息返回协调节点。
3. 协调节点归并多个分片的 top hits，决定最终返回哪些文档。
4. Fetch 阶段只针对选中的文档读取 `_source` 或请求字段并组装响应，避免第一步就把所有候选文档全文传回来。

`Doc Values` 常用于排序与聚合；`_source` 常用于返回命中文档。两者分别服务不同的访问模式。

{{< elasticsearch-lab component="query-fetch" >}}

### 2. Refresh、Translog 与近实时搜索

这里容易让初学者觉得矛盾：客户端收到“写入成功”，为什么马上搜索却没有这件商品？因为写入响应和搜索可见不是同一个时点。Elasticsearch 是 **近实时（Near Real-Time, NRT）** 系统：操作经过 refresh 后，新 Segment 被打开供搜索，文档才对搜索可见。近实时表示通常很快可见，不表示每次写入都同步立刻可搜。

| 操作/结构 | 主要作用 | 不要混淆成 |
|---|---|---|
| Indexing Buffer | 暂存新索引操作 | 已可搜索的 Segment |
| Refresh | 形成/打开新的可搜索 Segment，提升搜索可见性 | `fsync` 或完整磁盘提交 |
| Translog | 记录操作，用于故障恢复 | 面向用户查询的倒排索引 |
| Flush | 执行 Lucene commit 并滚动 Translog，形成更完整的提交点 | refresh 的同义词 |
| Segment Merge | 后台合并段并清理旧版本 | 主分片的重新划分 |

默认 refresh 行为会周期性让变更对搜索可见；具体间隔和触发条件可配置。`refresh=true` 会立即触发 refresh，代价由索引和搜索共同承担；`refresh=wait_for` 等待正常 refresh 让本次改动可见，通常适合需要“写后查”的请求，避免每次强制创建小段。应先确认业务真的需要同步搜索可见，再决定是否使用。

Translog durability、refresh、flush 是不同层次。不要把“写入响应成功”“已可搜索”“Lucene commit 已完成”和“底层介质持久化”说成同一个时点；实际恢复保证还受版本、Translog durability 配置、文件系统和硬件影响。

### 3. Mapping：把字段建模成适合查询的形状

搜索效果有一部分在写入前就决定了：ES 会根据 Mapping 解释每个字段，决定要怎样分析、索引和排序。字符串并不总该用同一种 field type：

用一件商品想一遍：商品名“无线耳机”适合拆词后做全文匹配；商品分类“Audio”通常要整个值精确过滤；价格 899 元要能做范围查询和升序排序。看起来都是 JSON 里的值，搜索库却需要按用途分别处理它们。

- `text` 用于分析后的全文检索，适合正文、商品描述等自然语言。
- `keyword` 保留完整值，常用于精确过滤、排序和聚合，例如状态码、标签、邮箱或分类。
- 同一个字符串有时同时需要全文搜索和精确筛选，可用 multi-field 同时建为 `text` 与 `keyword`。
- 数值和日期字段应按比较、范围过滤、排序和聚合需求选择合适类型。

```json
PUT products-v1
{
  "mappings": {
    "properties": {
      "name": {
        "type": "text",
        "fields": { "keyword": { "type": "keyword" } }
      },
      "category": { "type": "keyword" },
      "price": { "type": "scaled_float", "scaling_factor": 100 },
      "updated_at": { "type": "date" }
    }
  }
}
```

`name` 可以用 `match` 做全文检索，也可以用 `name.keyword` 做精确排序或聚合。不要把 `term` 查询和 `match` 查询当成可互换写法：前者面向精确 term，后者通常会先分析查询文本。动态 mapping 很方便，但生产索引最好评估字段类型、analyzer、字段数量和版本迁移方式。

一个最小查询示例：

```json
GET products-v1/_search
{
  "query": {
    "bool": {
      "must": [{ "match": { "name": "无线耳机" } }],
      "filter": [{ "range": { "price": { "lte": 1000 } } }]
    }
  },
  "sort": [{ "price": "asc" }]
}
```

### 4. BM25 与 Agent Memory 的混合检索

上一节说了怎样找出含有目标词项的文档；现在再问：匹配的文档不止一篇时，谁应该排在前面？**BM25** 是常见的文本相关性评分方法，会考虑词项出现频率、词项在语料中的稀有程度和文档长度。倒排索引负责组织候选，BM25 负责给文本匹配打分，不要把二者当成同一种东西。

{{< elasticsearch-lab component="bm25" >}}

Agent Memory 的检索可能同时遇到两类问题：

| 查询 | 更有帮助的召回方式 |
|---|---|
| “SIGN_VERIFY_FAILED 怎么处理？” | BM25 擅长匹配罕见错误码、专有名词和精确词项 |
| “之前支付身份验证没通过怎么排查？” | 向量检索可以召回措辞不同但语义相近的记忆 |

可以并行取两路候选，再用 RRF（Reciprocal Rank Fusion）按名次融合，而不是不加校准地把 BM25 分数和向量相似度直接相加。RRF 对文档在各路结果中的排名做平滑加权；之后仍可以重排、做元数据过滤和证据选择。混合召回提升候选覆盖，不会自动解决记忆过期、冲突或证据质量问题。

一个直觉类比：两位评审分别按不同标准给结果打分，分数本身不能直接比较；但“各自排在第几名”可以拿来合并。RRF 就借助排名，而不是强行假定两路原始分数的尺度一致。

{{< elasticsearch-lab component="rrf" >}}

在技术选型上，若业务已经由 PostgreSQL 承担主存储和事务，先评估全文索引、pgvector 与独立 ES 的规模、相关性要求及运维成本。ES 适合成为搜索层，但不是所有 Agent Memory 都需要多部署一套搜索集群。

### 5. MySQL 与 Elasticsearch 的数据一致性

最后回到 StablePay：商品价格从 899 改成 799，MySQL 和 ES 是两个独立系统。MySQL 的本地事务无法同时原子提交 ES 写入，所以应用直接双写可能出现“MySQL 已成功、ES 失败”的部分成功；交换顺序也只是把故障窗口移到另一边。

```mermaid
flowchart LR
    A[商品服务] --> T[MySQL 本地事务]
    T --> D[更新商品事实]
    T --> O[写入 Outbox 事件]
    O --> R[Relay / CDC]
    R --> M[MQ 可选]
    M --> C[索引消费者：重试、幂等、版本校验]
    C --> E[Elasticsearch 搜索索引]
```

**Outbox** 把业务更新和待发送事件写在同一个 MySQL 事务中，再由 relay 重试投递；**Binlog + CDC** 则从数据库变更日志捕获增量并同步到 ES。两者都要设计初始全量导入、断点续传、重复事件处理、失败重试、删除传播、数据对账和索引重建。通常目标是最终一致，而不是两个系统时刻同步。

### 乱序更新与版本保护

若 v2（¥799）先到 ES，v1（¥899）随后到达，无保护的普通覆盖可能把新值回滚成旧值。消费者可以用单调递增版本号做条件更新；Elasticsearch 的外部版本控制可以拒绝较旧版本，或由应用侧脚本/幂等键执行条件写入。需要把删除也纳入版本与墓碑策略，避免很晚到达的旧更新重新创建已删除文档。

{{< elasticsearch-lab component="version-order" >}}

搜索页展示候选商品后，进入结算仍应向权威业务库确认当前价格、库存和报价有效期。ES 是搜索投影，不是支付账本。

### 6. 常见性能与设计边界

- **不要无条件追求更多 shard。** 分片数量在创建时规划；过多会增加集群管理、资源和查询归并成本，过少则限制并行容量。
- **谨慎对待深分页。** `from + size` 越深，协调节点需要收集和排序的候选越多；大规模遍历通常使用 `search_after` 并配合稳定排序，必要时使用 Point in Time。
- **避免每次写都强制 refresh。** 这会制造更小的 Segment，增加索引和搜索成本。
- **避免把宽泛模糊查询当免费操作。** 通配符前缀、正则、脚本和超大聚合都需要结合数据规模压测和限流。
- **Mapping 要有边界。** 用户输入动态生成大量字段可能带来 mapping explosion；字段命名和可聚合能力要提前设计。
- **副本不是备份。** 副本跟随同一逻辑删除和错误更新；重要数据仍需快照、恢复演练和索引重建方案。
- **从业务侧保护一致性。** ES 搜索结果可能短暂过时，价格、库存、支付状态等关键事实要在写入或结算前重新校验。

### 7. 三讲知识总结：把一条搜索请求讲完整

回头看 StablePay 的一次商品搜索：商品先经过 Mapping 和 Analyzer，写入被路由到某个 Shard，由 Lucene 把它组织进 Segment；Refresh 之后它才对搜索可见。用户检索时，倒排索引召回候选，BM25 评估文本相关性，Doc Values 可用于排序，协调节点合并各分片结果，再从 `_source` 取回最终商品。价格更新则由 MySQL 事务和 Outbox/CDC 等机制传到 ES，结算前仍回查业务库。

复习时先试着不看下面的清单，把这条因果链从头讲一遍。卡住时再用清单补缺口：

1. 倒排索引的方向是 `Term → Posting List → 文档`；Analyzer 决定文本如何被切分和规范化。
2. Term Dictionary/Index 帮助定位词项；Doc Values 适合排序聚合；`_source` 常用于返回原始 JSON。
3. Segment 是 Lucene 内部不可变结构；refresh 让新操作可搜索，merge 合并段，flush 提交 Lucene 数据并滚动 Translog。
4. ES Index 拆成 shards；每个 shard copy 是独立 Lucene Index；副本用于冗余和读服务，主分片数需要提前规划。
5. 搜索通常先 Query Phase 分片召回与归并，再 Fetch Phase 取回最终命中文档。
6. Cluster coordination 的投票选主、分片复制与客户端请求协调是不同机制；不要都概括成“Raft”。
7. MySQL 做事实源、ES 做搜索投影时，应通过 Outbox/CDC 等处理最终一致、重复、乱序、失败重试和回补。
8. BM25 与向量检索可以互补；RRF 按排名融合；交易前仍回查权威数据源。

### 8. 最后一轮综合费曼考核

这最后一轮共 6 题、100 分，前半检查底层结构和读写过程，后半把 Agent Memory、数据一致性和故障状态放在同一个应用场景里。原分享把它作为前三讲的综合复习；答完后不再安排第四讲。

{{< elasticsearch-lab component="quiz" round="final" >}}

## 参考资料

- [附件：16 页 Elasticsearch 学习资料的原文来源（小林 coding）](https://xiaolincoding.com/)
- [ES 学习分享对话](https://chatgpt.com/share/6b0993bc-8238-83ea-a7ab-c4dd7f7c15b0)
- Elastic 官方文档：[集群、节点与分片](https://www.elastic.co/docs/deploy-manage/distributed-architecture/clusters-nodes-shards)、[节点角色](https://www.elastic.co/docs/deploy-manage/distributed-architecture/clusters-nodes-shards/node-roles)、[读写文档](https://www.elastic.co/docs/deploy-manage/distributed-architecture/reading-and-writing-documents)、[近实时搜索](https://www.elastic.co/docs/manage-data/data-store/near-real-time-search)
- Elastic 官方文档：[字段类型](https://www.elastic.co/docs/reference/elasticsearch/mapping-reference/field-data-types)、[text](https://www.elastic.co/docs/reference/elasticsearch/mapping-reference/text)、[keyword](https://www.elastic.co/docs/reference/elasticsearch/mapping-reference/keyword)、[Doc Values](https://www.elastic.co/docs/reference/elasticsearch/mapping-reference/doc-values)、[索引与搜索分析](https://www.elastic.co/docs/manage-data/data-store/text-analysis/index-search-analysis)
- Elastic 官方文档：[BM25 Similarity](https://www.elastic.co/docs/reference/elasticsearch/index-settings/similarity)、[Explain API 中的评分组成](https://www.elastic.co/docs/api/doc/elasticsearch/operation/operation-explain)
- Elastic 官方文档：[投票配置与多数派](https://www.elastic.co/docs/deploy-manage/distributed-architecture/discovery-cluster-formation/modules-discovery-voting)、[Refresh 参数](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/refresh-parameter)、[分页与搜索](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/paginate-search-results)

{{< study-aside "延伸阅读 · 索引更新与主库同步" >}}

**MySQL 和 ES 数据一致性怎么保证？**

常见方案有三种。

第一，同步双写。
业务写 MySQL 后，同步写 ES。简单，但强耦合，ES 慢会拖慢主链路，失败处理复杂。

第二，MQ 异步同步。
业务写 MySQL 后发消息，消费者异步更新 ES。主链路快，但有最终一致延迟，必须处理消息可靠性和幂等。

第三，binlog / CDC 同步。
监听 MySQL binlog，把数据变更同步到 ES。侵入业务小，但链路复杂，需要处理乱序、延迟、回放、字段转换。

工程里更推荐把 MySQL 当主存储，ES 当查询索引。
主链路只保证 MySQL 正确，ES 通过 MQ、Outbox 或 CDC 最终同步。

面试里可以说：

> 我不会把 ES 当主库。MySQL 是事实源，ES 是搜索索引。数据同步一般通过 MQ、Outbox 或 binlog CDC 做最终一致。查询结果允许短暂延迟，异常时通过重试、补偿和重建索引修复。

{{< /study-aside >}}
