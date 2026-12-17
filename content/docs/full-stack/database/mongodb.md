# MongoDB 学习笔记：文档模型、存储引擎与分布式架构

> 这份笔记按分享对话里的学习路线整理：先学文档模型与选型，再看单机存储原理，最后串起副本集和分片。面向 Agent 应用与通用后端知识，不以数据库内核开发为目标。

## 学习路线与范围

MongoDB 是文档数据库。理解它时，可以复用已经学过的 MySQL、Redis 和分布式系统知识，不必把它当成一套完全陌生的体系。原对话建议用约 2–3 小时完成三讲：

| 部分 | 主题 | 主要问题 |
|---|---|---|
| 第一讲 | 数据模型与数据库选型 | 什么是 BSON 文档？何时嵌套、何时引用？MongoDB 适合什么业务？ |
| 第二讲 | 单机架构与存储引擎 | Server 层、WiredTiger、索引、Cache、Journal、Checkpoint、oplog 各自做什么？ |
| 第三讲 | 分布式架构与高可用 | Replica Set 怎样复制和选举？Sharding 如何分片与路由？一致性确认怎样工作？ |

原分享使用 Agent 执行轨迹、长期记忆和支付平台作为**假设性例子**，用于说明数据模型与技术选型；这不表示相关项目已经采用 MongoDB。

## 1. 第一讲：NoSQL、文档模型与数据库选型

### 1.1 NoSQL 与 MongoDB 的定位

NoSQL 常解释为 **Not Only SQL**，指一组不以传统关系表为核心模型的数据库。它不等于“没有 SQL、没有索引、没有事务或不持久化”。

| 类型 | 代表 | 数据模型与常见用途 |
|---|---|---|
| 关系型 | MySQL、PostgreSQL | 表、行、列；订单、支付、库存等关系明确、约束较多的业务 |
| 键值型 | Redis | Key → Value 与多种数据结构；缓存、计数器、会话、限流 |
| 文档型 | MongoDB | BSON 文档；适合结构灵活、嵌套且访问模式明确的业务对象 |
| 图数据库 | Neo4j | 节点与边；知识图谱、社交网络、多跳关系查询 |
| 宽列数据库 | Cassandra、HBase | 面向特定访问模式的大规模分布式数据 |

MySQL 和 MongoDB 的差别不是“固定结构 vs 完全不需要结构”。MongoDB 的同一集合可以存放字段不同的文档，但业务仍应约定字段名称、类型和必要属性；还可以使用 Schema Validation 校验文档。灵活 schema 让数据结构易于演进，不会自动替代设计。

例如 Agent 执行记录可以按类型保存不同字段：搜索记录保存 query 和引用来源，支付记录保存金额和订单编号，记忆记录保存内容、置信度与时间戳，代码执行记录保存文件和测试结果。添加新的多模态记录时，可以增加对应字段，而不必给既有文档统一增加一排无关的空列。

### 1.2 Database、Collection、Document、Field 与 BSON

| MongoDB | MySQL 类比 | 含义 |
|---|---|---|
| Database | Database | 数据库 |
| Collection | Table | 文档集合 |
| Document | Row | 一条文档记录 |
| Field | Column | 文档字段 |
| `_id` | Primary Key | 文档唯一标识 |
| MQL | SQL | 查询语言；MongoDB 也可在聚合中使用 `$lookup` 做关联 |

文档外观类似 JSON，存储采用 BSON（Binary JSON）编码。BSON 能表示 ObjectId、Date、二进制数据及不同精度的数值等类型，便于驱动程序和数据库处理；它不保证比普通 JSON 更省空间，因为还包含类型和长度等信息。

普通集合里的每个文档都有 `_id`。插入时未指定，MongoDB 通常会自动生成 ObjectId。ObjectId 是 12 字节标识符，常见显示形式是 24 个十六进制字符；它不依赖数据库里的全局自增计数器。业务也可以自行提供 `_id`，不必总用 ObjectId。

```javascript
{
  _id: ObjectId("507f1f77bcf86cd799439011"),
  user_id: "u001",
  content: "喜欢深圳",
  confidence: 0.9,
  created_at: ISODate("2026-12-01")
}
```

### 1.3 文档建模：嵌套还是引用

MongoDB 建模时应先问：业务通常怎样读取、更新这些数据？

**嵌套（Embedding）**适合总是一起读取、数量有限、生命周期接近的数据。例如一次 Agent 会话与这次执行中的少量工具调用：

```javascript
{
  _id: 1001,
  user_id: "u001",
  messages: [{ role: "user", content: "查一下天气" }],
  tool_calls: [{ tool_name: "weather", input: { city: "深圳" } }]
}
```

读取一个会话文档就能拿到相关的有界子数据，也可利用**单文档原子性**一起更新相关字段。

**引用（Referencing）**适合会独立更新、被多个文档共享，或数量持续增长的数据。可把长期消息放在独立集合，并通过 `session_id` 与会话建立逻辑关联。把几十万条消息不断塞入一个文档会造成文档膨胀；单个 BSON 文档上限为 **16 MiB**。因此嵌套不是越多越好。

| 选择 | 嵌套 | 引用 |
|---|---|---|
| 一起读取完整对象 | 方便 | 可能需多次查询或关联 |
| 子数据独立更新、共享 | 较不方便，可能产生数据重复 | 更方便 |
| 子数据无限增长 | 不合适 | 更合适 |
| 原子更新范围 | 单文档内可原子更新 | 跨文档需事务或其他一致性设计 |

### 1.4 CRUD、查询、索引与聚合

MongoDB 的基本操作可以直接读懂并按业务修改：

```javascript
// Create：插入；集合不存在时可由写入操作创建
db.memories.insertOne({
  user_id: "u001",
  content: "喜欢深圳",
  confidence: 0.9
});

// Read：条件查询；$gt 表示大于
db.memories.find({ user_id: "u001", confidence: { $gt: 0.8 } });

// 可用点号查询嵌套字段
db.sessions.find({ "tool_calls.tool_name": "web_search" });

// Update：用 $set 改字段，避免替换整个文档
db.memories.updateOne(
  { _id: 1001 },
  { $set: { confidence: 0.95 } }
);

// Delete
db.memories.deleteOne({ _id: 1001 });
```

常见比较 / 逻辑操作符包括 `$gt`、`$gte`、`$lt`、`$lte`、`$ne`、`$in`、`$or` 和 `$and`。

经常按 `user_id` 查询大量记忆时，可建立索引并检查执行计划：

```javascript
db.memories.createIndex({ user_id: 1 });
db.memories.find({ user_id: "u001" }).explain("executionStats");
```

MongoDB 支持单字段、复合、唯一和数组字段的多键索引等。没有合适索引时仍可能发生 `COLLSCAN`（扫描集合）；常见执行阶段 `IXSCAN` 表示扫描索引，`FETCH` 表示根据内部记录标识取回完整文档。若索引已包含查询所需字段，某些查询可避免 `FETCH`，形成覆盖查询。

**聚合管道（Aggregation Pipeline）**由多个阶段串接：每阶段接收上一阶段的结果再处理。常见阶段：`$match` 筛选（类似 `WHERE`）、`$group` 分组聚合、`$sort` 排序、`$project` 选择或转换字段、`$lookup` 跨集合关联（类似 `LEFT JOIN`）。MongoDB 支持关联查询；文档建模的目标是让常见读取路径高效，而不是禁止关联。

### 1.5 单文档原子性、多文档事务与选型

MongoDB 对单个文档的写操作具有原子性，即使一次更新改了多个字段，也不会让外部读者看到只完成一半的文档状态。现代 MongoDB 也支持副本集和分片集群上的多文档 ACID 事务；但跨文档事务通常比单文档写入成本更高，不能代替恰当的数据建模。`updateMany()` 对每个被改的文档分别原子，并不意味着整批多个文档是一个原子操作。

| 业务特征 | 常见选择 | 例子 |
|---|---|---|
| 关系明确、约束与事务逻辑重要 | MySQL / PostgreSQL | 账户、支付、订单、库存 |
| 结构异构、演进频繁，读取常以文档对象为单位 | MongoDB | 工具调用轨迹、内容、画像、执行记录 |
| 低延迟缓存、计数与临时会话状态 | Redis | 商品缓存、计数器、限流 |

MongoDB 不会因为采用文档模型就天然比 MySQL 快。性能取决于数据模型、索引、查询方式、并发模式和硬件。对支付系统，不因字段灵活就迁移账户与订单；MongoDB 可作为工具参数、API 原始响应或执行轨迹的候选存储。Agent Memory 也可考虑 MongoDB，但若已有 PostgreSQL JSONB、关系查询、事务或 pgvector 等能力，也没有必要为使用 NoSQL 而强行引入另一套数据库。

## 2. 第二讲：单机架构与存储引擎

### 2.1 Server 层、WiredTiger 与索引

单机请求的概念路径是：MongoDB Driver → Server 层 → 查询优化与执行计划 → WiredTiger → 数据 / 索引页与 Cache → 返回结果。

| 层级 | 主要职责 | MySQL 类比 |
|---|---|---|
| MongoDB Server | 网络通信、权限、命令解析、查询优化与执行、复制协调 | MySQL Server 层 |
| WiredTiger | 数据组织、索引、缓存、并发控制、持久化与崩溃恢复 | InnoDB 的存储引擎角色 |

Server 层理解 `find()` 等请求并选择执行计划，再通过存储引擎接口访问数据；WiredTiger 不直接解析整个查询语言。MongoDB 默认使用 WiredTiger。

大数据集不能一次全部加载到内存，因此存储和索引以页面等单元组织、按需访问。WiredTiger 使用 **B-tree** 组织数据与索引。教学材料中的固定数据页大小或具体树实现描述只用于建立直觉，页面大小并非所有部署都固定为某个常数。

不要把 MongoDB 普通集合的 `_id` 索引直接等同于 InnoDB 聚簇主键索引：在普通非聚簇集合中，`_id` 索引与文档数据分开存储，索引可通过内部 `RecordId` 定位文档；MongoDB 也支持专门的 clustered collections。索引可缩小查找范围，却不保证数据已在内存中，也不保证一定没有磁盘读取。

### 2.2 Cache、并发控制与 MVCC

WiredTiger 会在内部 Cache 中缓存常访问的数据页和索引页，操作系统文件系统缓存也会参与。Cache 命中可减少磁盘 I/O；空间紧张时会淘汰页面。未修改的页可以释放，脏页需要按存储引擎机制写回，不能直接丢弃。不要把教学中的 LRU 直觉当作实际淘汰算法的严格说明。

WiredTiger 使用 MVCC 快照为读取提供时间点一致的数据视图，并使用乐观并发控制处理常见读写操作。操作不同文档时可以较好地并发进行；冲突写入会检测并处理，某些操作可能重试。MongoDB 不是“完全无锁”，同一文档的并发修改也可能冲突；MVCC 的存在也不意味着它与 InnoDB 的 Undo Log / Read View 实现相同。

### 2.3 Journal、Checkpoint 与 oplog：三种不同职责

这三者是最容易混淆、也最值得准备的部分：

| 机制 | 所属职责 | 解决的问题 | 粗略类比 |
|---|---|---|---|
| Journal | WiredTiger 本地存储 | 崩溃后恢复最近检查点之后已记录的修改 | MySQL Redo Log（职责类比） |
| Checkpoint | 存储引擎数据文件 | 写入一致的数据基准，避免从头重放所有历史修改 | MySQL Checkpoint |
| oplog | 副本集复制逻辑 | 让 Secondary 获得并应用 Primary 的数据变更 | MySQL Binlog（职责类比） |

Journal 是 WAL（Write-Ahead Logging，预写日志）的一部分。数据库可以延迟把每次修改后的全部数据页刷到正式数据文件；Journal 保留检查点之间需要恢复的修改。WAL 要求需要持久化的数据页修改不能先于相应的恢复日志持久化。**Journal 与数据页写盘不是同一动作，也不意味着任何配置下绝不丢写入**；写入何时被客户端视为持久可靠，还要看 Write Concern。

Checkpoint 将一个一致的数据状态保存为恢复基准。宕机后，存储引擎先从最近有效 Checkpoint 恢复，再利用 Journal 重放检查点之后需要恢复的修改。Checkpoints 避免 Journal 无限增长、重启时从最初状态重放全部操作。默认时间间隔等配置会随版本和设置变化，不必把某个数值当作固定原理。

oplog 是副本集的操作日志。Primary 写入后记录变更，Secondary 拉取并应用；它的主要职责是**节点间复制**，Journal 的职责是**单节点本地恢复**。oplog 只保留有限历史窗口，不是永久操作档案，也不能替代独立备份：误删同样可能传播到所有副本。

## 3. 第三讲：副本集、分片与一致性

### 3.1 Replica Set、oplog 复制与故障转移

Replica Set 保存同一逻辑数据的多个副本，主要提供冗余、高可用和自动故障转移，不负责拆分容量。

- **Primary**：接收副本集写入，默认也是读取节点。
- **Secondary**：异步复制 oplog 并应用修改；可按读策略提供读取，也参与选举。
- Primary 不可用时，存活的投票节点通过选举选出新 Primary。三节点的简单示例中多数派是两票；只剩一个投票节点时无法形成多数，通常不能继续接受正常写入。

由于复制通常异步，Secondary 可能落后，形成 replication lag。若旧 Primary 上一笔写入尚未复制到新 Primary 就发生故障转移，旧节点恢复后可能回滚未进入新主节点历史的修改。**Journal 持久化只保护本地崩溃恢复，无法单独保证该写入已复制到足够多节点。**

### 3.2 Sharding、Shard Key 与查询路由

| 机制 | 如何分布数据 | 主要目标 |
|---|---|---|
| Replica Set | 多节点复制相同逻辑数据 | 冗余与高可用 |
| Sharding | 把不同数据分布到不同 Shard | 容量与吞吐的水平扩展 |

两者可组合：每个 Shard 本身可由一个 Replica Set 组成，分片负责拆数据，副本集负责复制各自分片的数据。

**Shard Key（分片键）**决定文档如何分布到 Shards。常见策略：

- **Range-based**：按键值范围分布，范围查询通常较自然；单调递增的键（如 `created_at`）可能让新写入集中到最新范围并形成热点。
- **Hashed**：按键的哈希值分布，通常更均匀并能缓解递增键热点；原值顺序被打散，范围查询可能访问多个 Shard。哈希 `user_id` 也无法拆散同一个超级活跃用户的所有数据，因为同一键仍对应相同哈希结果。

选择分片键要考虑：**Cardinality**（不同值是否足够多）、**Frequency**（是否有极热键）、**Monotonicity**（是否单调递增）、**Query Pattern**（常用查询是否带分片键）。分片键不是只看数据均匀；需结合访问模式与热点判断。

分片集群中的组件：

- **mongos**：查询路由器。接收客户端请求，依据分片键和集群元数据把请求发到目标分片，必要时汇总结果；通常不保存业务文档。
- **Config Server**：维护 Shards、数据范围归属和分片集合等集群元数据；mongos 可缓存元数据。
- **Shard**：保存分布后的业务数据；生产部署通常同时采用副本集。

查询条件带上 Shard Key 时，mongos 可以定向到相关分片；没有 Shard Key 时可能广播到多个或全部分片。**Shard Key 解决跨机器定位；普通 Index 解决单个分片内部的查找。**即使给 `confidence` 建索引，按 `confidence` 查找仍可能需要扫描多个分片。

### 3.3 Write Concern、Read Preference 与 Read Concern

这三个概念回答不同问题：

| 概念 | 回答的问题 |
|---|---|
| Write Concern | 写入达到什么确认条件后，向客户端返回成功？ |
| Read Preference | 从哪个副本成员读取？ |
| Read Concern | 允许读取什么提交 / 可见状态的数据？ |

例如：

```javascript
db.memories.insertOne(
  { user_id: "u001", content: "喜欢深圳" },
  { writeConcern: { w: "majority", j: true, wtimeout: 5000 } }
);
```

`w` 规定需要哪些成员确认；`j: true` 要求等待 Journal 持久化确认；`wtimeout` 限定等待时间。`w: 1` 由 Primary 确认，`w: "majority"` 等待多数派相关确认，可降低正常故障转移中已确认写入被回滚的风险。Write Concern 超时表示没能在时限内获得所需确认，**不等于写操作一定未执行或已撤销**；业务需用唯一键、状态查询和幂等操作处理结果不确定的重试。

Read Preference 的 `primary` 默认从主节点读；`secondary` 可分担读取，但异步复制可能让结果落后。Read Concern 的 `local` 读取当前节点可见数据，不保证已多数派提交；`majority` 读取达到多数派提交条件的数据；`snapshot` 与 `linearizable` 在适用操作中提供更强的快照或实时一致性语义。

`majority` Read Concern **不等于总是读到全局最新值**。它约束可见数据的提交状态，不要求所有副本立刻同步。某个新值可能只在 Primary 可见，旧值仍已多数派提交；此时必须结合 Read Preference、Read Concern 与业务的一致性要求来理解读取结果。

### 3.4 一次分片写入的概念流程

以 `user_id` 为 Shard Key 的 Agent Memory 为例：

1. 客户端通过 Driver 把写入发到 `mongos`。
2. `mongos` 根据分片键和缓存的集群元数据定位目标 Shard；必要时刷新元数据。
3. 请求到达目标 Shard 的 Primary，Server 层检查、解析并执行命令。
4. WiredTiger 修改文档和索引，运用并发控制及 Journal 持久化机制。
5. Primary 的 oplog 变更由 Secondary 获取并应用。
6. 根据 Write Concern 等待所需确认后，`mongos` 将结果返回客户端；Checkpoint 后续把数据快照持久化到正式数据文件。

这是按职责串起的概念流程，不代表每一步在所有读写中都严格串行执行。

## 4. 随堂小测：保留原对话题目

以下保留三讲费曼考核的**原题题干和分值**，不附作答区里个人输入的答案。第一讲与第二讲总分均为 100 分、70 分通过；第三讲最终考核亦为 100 分、70 分通过。

### 4.1 第一讲：文档模型与数据库选型

第一讲不考 WiredTiger、日志、复制或分片底层机制。原考核共五题：

1. **Q1 · NoSQL 与 MongoDB（20 分）**：什么是 NoSQL？MongoDB、MySQL、Redis 在数据模型上有什么区别？为什么有了 MySQL 还需要 MongoDB？MongoDB 的灵活 Schema 是否意味着完全不需要设计数据结构？
2. **Q2 · 核心数据模型与 BSON（15 分）**：请解释 Database、Collection、Document、Field、`_id` 分别是什么，并给出与 MySQL 的对应关系。MongoDB 为什么使用 BSON 而不是普通 JSON？ObjectId 有什么作用？
3. **Q3 · 嵌套与引用（20 分）**：一个 Agent 会话包含若干工具调用记录。MongoDB 可以怎样建模？与 MySQL 拆表后使用 JOIN 相比有什么优势？如果一个长期会话产生了几十万条消息，为什么不应该全部嵌套在同一个文档里？应该如何调整？
4. **Q4 · CRUD、索引与事务（20 分）**：MongoDB 的增删改查分别使用什么方法？如果需要从一千万条记忆文档中频繁按照 `user_id` 查询，应该如何优化？MongoDB 支持 JOIN 和事务吗？单文档原子性和多文档事务有什么区别？
5. **Q5 · 真实业务选型（25 分）**：假设你正在开发 Agent 支付平台，需要存储：①用户余额和订单；②不同 Agent 的工具调用轨迹；③高频访问的商品缓存；④结构不断变化的用户画像。请分别选择 MySQL、MongoDB 或 Redis，并说明理由。是否有必要将整个系统都迁移到 MongoDB？为什么？

### 4.2 第二讲：单机架构与存储引擎

第二讲不要求背诵 Checkpoint 默认时间间隔，不考 RecordId 内部编码，也不涉及第三讲的分片路由和副本集选举细节。原考核共六题：

1. **Q1 · 单机架构与 WiredTiger（15 分）**：MongoDB 为什么要分成 Server 层和 WiredTiger 存储引擎层？两个层级分别负责什么？结合 MySQL 的 Server 层与 InnoDB 解释一次 `find()` 请求如何进入存储引擎。
2. **Q2 · 数据页、索引与 Cache（20 分）**：MongoDB 为什么要引入数据页、B-tree 索引和 Cache？三者分别解决什么问题？普通 MongoDB 集合的 `_id` 索引与 InnoDB 聚簇主键索引有什么区别？Cache 空间不足时，应该如何处理普通页面和脏页？
3. **Q3 · 并发控制（15 分）**：MongoDB 如何提高并发读写性能？请解释文档级并发控制、MVCC 和乐观并发控制。两个线程同时修改同一个文档时一定不会冲突吗？能否认为 MongoDB 完全无锁？
4. **Q4 · Journal 与 Checkpoint（25 分）**：为什么 MongoDB 不在每次写入时都立即将数据页同步刷盘，而是引入 Journal？什么是 WAL 和 Checkpoint？假设上一次 Checkpoint 后发生了三次写入，三次写入的 Journal 均已持久化，但数据尚未被新的 Checkpoint 覆盖，此时服务器宕机，应该如何恢复？如果 Journal 也没有持久化，结果有什么区别？
5. **Q5 · oplog 与两种日志的区别（15 分）**：MongoDB 已经有 Journal，为什么还需要 oplog？两者分别属于哪个逻辑层次、解决什么问题？与 MySQL 的 Redo Log 和 Binlog 如何类比？为什么有了 oplog 和副本节点仍然需要独立备份？
6. **Q6 · Agent Memory 业务场景（10 分）**：假设 MongoDB 存储了一千万条 Agent Memory 文档，经常需要根据 `user_id` 查询完整文档。应该如何优化？一次查询可能经历哪些主要阶段？如果已经建立索引，是否意味着一定不需要读取磁盘？为什么？

### 4.3 第三讲：分布式架构与高可用

第三讲总分 100 分，70 分通过；重点为故障转移时序、分片路由，以及 Read Concern / Write Concern。原考核共六题：

1. **Q1 · Replica Set 与 oplog 复制（15 分）**：什么是 Replica Set？Primary 和 Secondary 分别负责什么？MongoDB 如何利用 oplog 进行数据复制？为什么从 Secondary 查询时可能读不到最新数据？与 MySQL 主从复制及 Redis Sentinel 有什么相似之处？
2. **Q2 · 故障转移与数据回滚（20 分）**：假设三个具有投票权的数据节点 A、B、C，其中 A 是 Primary。如果 A 宕机，B、C 可以怎么办？如果 A、B 同时宕机，只剩 C，能否继续正常写入？为什么？如果某次写入已经在 A 完成 Journal 持久化，但尚未复制到 B、C，此时 A 宕机，为什么仍然可能发生数据回滚？
3. **Q3 · Sharding 与 Shard Key（20 分）**：Sharding 和 Replica Set 分别解决什么问题？为什么可以让每个 Shard 本身就是一个 Replica Set？范围分片和哈希分片有什么区别？Agent Memory 系统使用 `created_at` 作为范围分片键可能产生什么问题？对 `user_id` 进行哈希分片能彻底解决超级活跃用户造成的热点吗？
4. **Q4 · mongos、Config Server 与查询路由（15 分）**：`mongos` 和 Config Server 分别负责什么？假设 `memories` 集合使用 `user_id` 作为分片键，按 `user_id` 查询和按 `confidence` 查询的路由方式可能有什么区别？如果给 `confidence` 建立普通索引，能否因此保证只访问一个分片？为什么？
5. **Q5 · Read Concern 与 Write Concern（20 分）**：Write Concern 中的 `w` 和 `j` 分别控制什么？`w:1`、`j:true` 与 `w:'majority'`、`j:true` 在故障转移时的数据安全性有什么区别？Write Concern 超时是否一定代表没有执行写入？Read Preference 和 Read Concern 的区别是什么？为什么 majority 读取不一定能读到全局最新数据？
6. **Q6 · 完整数据流与业务选型（10 分）**：假设 Agent Memory 系统使用 MongoDB 分片集群，每个分片由一个 Replica Set 组成。请简述一次新增记忆从客户端到 `mongos`、目标分片、Server 层、WiredTiger、Journal、oplog 及返回确认的完整流程。最后说明：如果现在只是一个中小规模 Agent 项目，已经使用 PostgreSQL 和 JSONB，还有必要强行引入 MongoDB 分片集群吗？为什么？

## 推荐学习与练习顺序

1. 先能用自己的话说明文档模型、BSON、`_id` 以及嵌套 / 引用的取舍。
2. 再读懂常用 CRUD、查询操作符、索引与聚合管道。
3. 把 Server / WiredTiger、Cache、MVCC、Journal、Checkpoint 和 oplog 串成单机读写与恢复过程。
4. 最后用 Replica Set、Shard Key、mongos 及三个 Concern 解释复制延迟、路由和确认行为。
5. 用上面的三组原题闭卷复述，重点检验 Q3 / Q5 的建模选型、第二讲 Q4 / Q5 的日志恢复区分，以及最终考核 Q2 / Q4 / Q5。

现阶段不必安装 MongoDB 才能建立概念；能解释数据建模取舍、一次读写流程、Journal 与 oplog 的差别，以及分片和副本集分别解决什么问题，就已覆盖这份学习路线的核心目标。

## 参考资料

- [MongoDB 概念学习与三讲费曼考核的共享对话](https://chatgpt.com/share/6b0ee44a-c0c4-83e9-adda-fda553378ab0)
- [MongoDB：数据建模](https://www.mongodb.com/docs/manual/data-modeling/)、[嵌入式数据](https://www.mongodb.com/docs/manual/data-modeling/embedding/)、[引用数据](https://www.mongodb.com/docs/manual/data-modeling/referencing/)
- [BSON 类型](https://www.mongodb.com/docs/manual/reference/bson-types/)、[限制](https://www.mongodb.com/docs/manual/reference/limits/)
- [WiredTiger 存储引擎](https://www.mongodb.com/docs/manual/core/wiredtiger/)、[Journaling](https://www.mongodb.com/docs/manual/core/journaling/)
- [原子性与事务](https://www.mongodb.com/docs/manual/core/transactions/)、[副本集](https://www.mongodb.com/docs/manual/replication/)、[分片键](https://www.mongodb.com/docs/manual/core/sharding-shard-key/)
- [Write Concern](https://www.mongodb.com/docs/manual/reference/write-concern/)、[Read Concern](https://www.mongodb.com/docs/manual/reference/read-concern/)、[Read Preference](https://www.mongodb.com/docs/manual/core/read-preference/)
