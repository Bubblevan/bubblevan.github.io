# Redis 学习笔记：从数据类型到缓存与高可用

> 本文按分享对话中的 Redis 第 0 讲和第 1–6 讲主题整理。当前分享副本展示了学习提纲与费曼题目、作答，但没有显示 ChatGPT 的讲解正文；因此下面保留课程顺序，并把涉及的知识点补成可复习的笔记。实现细节可能随 Redis 版本变化，遇到线上问题时应以正在运行的版本和配置为准。

相关笔记：[MySQL 学习笔记](/docs/full-stack/database/mysql/)。

Redis 可以先用一句话理解：它是一个以键访问数据、提供多种内存数据结构和原子命令的服务。它常被用作缓存，也能用于计数、排行榜、队列、短期状态和分布式协调。Redis 的持久化、复制和集群能力需要按业务配置；“数据在内存里”不等于“数据天然永久保存”。

## 学习路线：第 0 讲到第 6 讲

| 阶段 | 对话中的主题 | 学完后要能解释 |
|---|---|---|
| 第 0 讲 | Redis 的定位、Key、TTL、缓存链路 | Redis 和 MySQL 分工是什么？缓存命中与未命中分别发生什么？ |
| 第 1 讲 | String、Hash、List、Set、ZSet | 怎样按访问方式选择数据类型？ |
| 第 2 讲 | SDS、字典、rehash、quicklist、listpack、跳表 | 命令背后的内存结构怎样影响复杂度和延迟？ |
| 第 3 讲 | 单线程命令执行、I/O 多路复用、多线程 I/O | Redis 为什么能处理很多连接？慢命令为什么会拖慢其他请求？ |
| 第 4 讲 | TTL、过期删除、内存淘汰、LRU/LFU、RDB、AOF | Key 何时过期、内存满时怎么办、进程重启后怎样恢复？ |
| 第 5 讲 | Cache Aside、一致性、雪崩/击穿/穿透、Big Key/Hot Key | 缓存如何配合数据库？故障时怎样保护数据库？ |
| 第 6 讲 | 主从复制、Sentinel、Cluster、分布式锁、Lua | Redis 怎样复制和切换？怎样让锁的加锁与解锁更安全？ |

## 1. Redis 和 MySQL 怎么分工

MySQL 通常是业务数据的持久化主存储；Redis 常把热点数据或短期状态放在内存中，让常见读取更快，或提供计数、集合、排行榜等数据结构操作。Redis 可以配置 RDB、AOF 等持久化方式，但这不代表它自动取代 MySQL 成为交易账本。

MySQL 自己也有 Buffer Pool。两者都涉及内存，但用途不同：MySQL 的 Buffer Pool 缓存数据库文件中的数据页和索引页，MySQL 仍负责关系表、事务和持久化语义；Redis 则直接以 Key 和 Value 数据结构提供服务，缓存策略、过期策略、持久化和复制都要单独设计。

~~~mermaid
flowchart LR
    A[客户端请求] --> B{Redis 是否命中}
    B -- 命中 --> C[返回缓存结果]
    B -- 未命中 --> D[查询 MySQL]
    D --> E[把结果写入 Redis 并设置 TTL]
    E --> F[返回结果]
~~~

Redis 的优势不是“只要引入就会更快”。缓存会增加一份数据副本，也就增加一致性、失效、内存上限和故障回源等问题。若数据量小、查询本来就快，或必须读取强一致的最新值，直接查 MySQL 可能更合适。

### Key、Value 和 TTL

Redis 命令通过 Key 找到 Value。Key 通常使用冒号分段，便于人阅读和按业务组织，例如 product:1001:stock。冒号只是命名习惯，Redis 不会因此创建目录或层级命名空间。

~~~text
SET product:1001:stock 20 EX 60
GET product:1001:stock
TTL product:1001:stock
~~~

第一条命令把 Key 的值设为 20，并设置 60 秒的过期时间。TTL 用来查看剩余生存时间；通常返回 -1 表示 Key 存在但没有过期时间，返回 -2 表示 Key 不存在。到期后读取可能得到空结果，也就是缓存未命中。

TTL 控制某个 Key 何时失效；它和内存淘汰不是同一件事。Key 即使 TTL 还有一小时，在 maxmemory 策略允许淘汰时也可能因为内存压力被提前移除。

## 2. 五种常见数据类型

数据类型应按要完成的操作选择。Redis 命令对数据结构的操作通常在服务端一次完成，避免客户端先取回整个集合、自己修改后再写回。

### String：简单值、计数和短期标志

String 可以保存文本、序列化后的 JSON、整数或二进制数据。它常用于缓存单个对象、计数器和开关。

~~~text
SET product:1001:stock 20
INCR product:1001:views
SET user:1001:token abc123 EX 900
GET user:1001:token
~~~

INCR 是 Redis 提供的单条原子递增命令。并发计数不要用客户端分成 GET、在程序里加一、再 SET；两个客户端可能读到同一个旧值，最后其中一次更新被覆盖。

### Hash：一个 Key 下的一组字段

Hash 适合把一个对象的多个字段放在同一个 Key 下，字段可以单独读取和修改。

~~~text
HSET product:1001 name "键盘" price 299 stock 20
HGET product:1001 price
HINCRBY product:1001 stock -1
~~~

Hash 的字段不等于关系表列：它不自动提供外键、事务约束或跨对象 JOIN。对象字段很多、字段值很大或需要复杂查询时，要考虑内存占用和数据模型是否合适。

### List：有顺序的元素序列

List 可以从两端插入和弹出，常用于简单队列或最近记录。

~~~text
LPUSH jobs job-1
LPUSH jobs job-2
RPOP jobs
~~~

LPUSH 加 RPOP 可以形成先进先出的简单队列。若消费者需要可靠确认、失败后重新投递、多个消费者组或消息保留，Redis Streams 或专门的消息系统更合适；单纯弹出后进程崩溃，任务可能已经从 List 中移除。

### Set：不重复成员集合

Set 中的成员不重复，适合点赞去重、标签集合、共同好友等集合操作。

~~~text
SADD likes:post:88 user:1001
SISMEMBER likes:post:88 user:1001
SINTER users:online users:subscribers
~~~

Set 不按业务分数排序。需要“去重成员 + 排名顺序”时，普通 Set 不够方便。

### ZSet：成员加分数的有序集合

ZSet 中每个 Member 唯一，并关联一个 Score。排行榜、优先队列和按分数范围检索常用 ZSet。

~~~text
ZADD leaderboard 1200 player:1001
ZADD leaderboard 980 player:1002
ZREVRANGE leaderboard 0 9 WITHSCORES
ZSCORE leaderboard player:1001
~~~

例如销量排行榜可以把商品 ID 当 Member、销量当 Score。ZSet 负责按分数组织顺序；同分时的次序也由 Redis 的排序规则决定，业务若要求严格并列排名或稳定顺序，应把规则讲清楚并验证。

| 需要表达的数据 | 常见类型 | 典型操作 |
|---|---|---|
| 单个值、计数器 | String | GET、SET、INCR |
| 对象字段 | Hash | HGET、HSET、HINCRBY |
| 有序队列 | List | LPUSH、RPOP、阻塞弹出 |
| 去重集合 | Set | SADD、SISMEMBER、SINTER |
| 排名或分数区间 | ZSet | ZADD、ZRANGE、ZREVRANGE |

Redis 还有 Streams、JSON、地理位置和概率统计等能力。本文先围绕入门材料中的五种基础类型建立心智模型。

## 3. 常见底层结构与性能

Redis 的逻辑数据类型和内部编码不是一回事。客户端看到 Hash，不代表 Redis 永远用同一种结构存它；Redis 可以根据元素数量、值大小和版本选择不同编码。可以用 OBJECT ENCODING 检查具体 Key 当前的内部编码。

### SDS：Redis 的动态字符串

Redis 的字符串实现称为 SDS。它保存字符串长度和已分配空间等信息，能在常数时间读取长度，并且按长度而不是 C 字符串的结尾标记处理内容，因此可以安全保存二进制数据。

SDS 的长度和容量按字节计算，不是按屏幕上显示的字符数计算。ASCII 的 hello 通常占 5 个字节；中文 UTF-8 字符可能占多个字节。修改字符串时，SDS 会按策略预留或扩展空间，减少反复分配的开销。

### 字典和渐进式 rehash

Redis 的字典用于 Key 查找，也参与 Hash、Set 等结构。哈希表太满或太空时需要调整容量。若一次性迁移百万个键，迁移过程可能占用很长时间，所以 Redis 会把 rehash 分散到后续操作中逐步完成。

渐进式 rehash 期间，旧表保存尚未迁移的数据，新表接收迁移目标；查找会按规则检查两张表，新增键通常写入新表。随着后续命令推进，旧表逐渐清空，最终由新表接替。它减少一次长时间停顿，但并不意味着扩容完全没有开销。

### Listpack、Quicklist 和跳表

紧凑编码把多个小元素放在连续内存中，能省下指针和分配器元数据；当元素变大或更新导致连续空间搬移时，代价也会增加。

- **Listpack** 是一种紧凑的连续编码。Redis 7 系列以它替换了不少旧的 Ziplist 使用场景。旧材料中仍可能出现 Ziplist；学习原理时要同时看版本差异。
- **Quicklist** 把 List 的元素分散到多个较小的紧凑节点，再通过链式结构组织，避免一个超大的连续区域频繁搬移。
- **跳表（Skiplist）** 在有序链表之上增加多层索引，查找、插入和删除的平均复杂度通常为 O(log N)，适合按 Score 排序和范围遍历。

大型 ZSet 的典型实现会同时用字典和跳表：字典便于按 Member 查 Score，跳表便于按 Score 排序与查范围。元素较少时可能采用更紧凑的编码。内部阈值和编码会随 Redis 版本改变，讨论线上问题时查看该实例的版本和 OBJECT ENCODING。

## 4. 线程模型：为什么快，什么会阻塞

Redis 处理命令的核心路径通常由主线程串行执行。串行化让单条命令对其他客户端呈现原子效果，也避免大量线程同时修改同一数据结构时的锁竞争。它不意味着 Redis 进程只有一个线程：持久化、异步释放内存，以及特定版本配置下的网络 I/O 都可能使用其他线程或子进程。

I/O 多路复用让一个事件循环同时关注很多 socket。操作系统通知 Redis 哪些连接可以读或写；它不是替 Redis 执行 GET 命令的线程。Redis 6.0 起可以配置 I/O 线程帮助网络读写，但普通命令执行仍保持串行的核心模型。具体线程配置应查当前版本配置说明。

~~~mermaid
sequenceDiagram
    participant C1 as 客户端 A
    participant C2 as 客户端 B
    participant OS as epoll / kqueue 等事件机制
    participant R as Redis 命令执行线程
    C1->>OS: 发送 INCR counter
    C2->>OS: 发送 INCR counter
    OS-->>R: 两个连接的数据都已就绪
    R->>R: 依次执行两个原子 INCR
    R-->>C1: 返回结果
    R-->>C2: 返回结果
~~~

单条 INCR 不会在其他命令中途被插入；但客户端把一个业务操作拆成 GET 和 SET 后，中间可以执行另一个客户端的命令，所以整个 GET + SET 并不原子。需要复合逻辑时可评估事务或 Lua 脚本；Lua 脚本执行期间会占用命令执行路径，脚本必须短小。

慢命令会影响同一实例上的其他请求。KEYS * 要遍历匹配的 Key，复杂度随 Key 数量增长；在线业务中通常使用 SCAN 分批遍历，并处理游标扫描期间可能重复返回元素的情况。删除很大的集合时，DEL 可能同步释放大量内存；UNLINK 会先从 Key 空间移除，再把释放大对象的工作交给后台线程处理。

## 5. 过期、淘汰和持久化

### 过期删除与内存淘汰是两件事

设置 TTL 后，Redis 会结合被动检查和主动抽样清理到期 Key。被动检查发生在访问 Key 时；主动检查让不再被访问的过期 Key 也有机会被清理。到期是 Key 自己的有效期结束。

内存淘汰发生在 maxmemory 限制下的内存压力场景。即使一个 Key 的 TTL 还有很久，只要淘汰策略允许，也可能被移除。noeviction 不主动淘汰已有 Key，写入超过限制时可能报错；allkeys-lru 在所有 Key 中近似淘汰近期较少使用者；volatile-lru 只在设置过期时间的 Key 中选择。LRU/LFU 的实现是近似算法，策略名称和配置参数请以当前版本手册为准。

设计缓存时要明确数据的恢复方式：被淘汰后能否从 MySQL 重建？如果不能，就不能把它当普通缓存 Key 随意淘汰。

### RDB：某个时间点的数据快照

RDB 把某个时间点的数据集保存为快照文件，适合备份和快速装载。SAVE 在主线程中完成，可能造成阻塞；BGSAVE 通过子进程生成快照，主线程继续处理请求。

BGSAVE 通常利用操作系统 Copy-on-Write：父子进程开始时共享内存页，某一方修改页面时，操作系统才复制相应页。它不是一启动就把整个内存完整复制一份，但写入越多，复制页和额外内存压力可能越大。fork 和快照期间都要观测延迟及内存。

### AOF：记录写命令

AOF 记录会改变数据的写操作，重启时重放日志恢复数据。appendfsync 常见策略有：

| 策略 | 大致取舍 |
|---|---|
| always | 每次写命令都请求同步，数据安全要求高，延迟开销也更明显 |
| everysec | 大约每秒同步一次，常见的性能与安全折中；崩溃时可能丢失最近一小段写入 |
| no | 由操作系统决定何时同步，性能与丢失窗口取决于系统行为 |

AOF 重写根据当前数据状态生成更精简的恢复文件，避免历史上重复修改同一 Key 的命令无限堆积。RDB 与 AOF 可以按业务同时使用；选择前要明确可接受的数据丢失窗口、重启速度、磁盘空间和写入延迟。

~~~mermaid
flowchart LR
    A[客户端写命令] --> B[Redis 修改内存数据]
    B --> C{持久化配置}
    C --> D[RDB：按规则生成时间点快照]
    C --> E[AOF：追加写操作日志]
    D --> F[重启时加载快照]
    E --> G[重启时重放日志]
~~~

## 6. 缓存业务：读写链路与一致性

### Cache Aside 读写流程

Cache Aside 由应用管理缓存：读时先查 Redis，未命中才读 MySQL，再将结果写回 Redis；写时通常先提交 MySQL，再删除对应缓存，让下一次读请求从 MySQL 取新值并重新填充。

~~~text
读：GET Redis
    命中 -> 返回
    未命中 -> SELECT MySQL -> SET Redis + TTL -> 返回

写：UPDATE MySQL -> COMMIT -> DEL Redis
~~~

先写数据库再删缓存是常见方案，不是严格事务。删除失败可能让旧值继续留在缓存中；删除成功后也存在并发读把旧值重新写入缓存的竞态。TTL 可以限制陈旧数据持续时间；重要系统还会用可重试的失效事件、Transactional Outbox、消息队列或版本校验提高最终收敛能力。

~~~mermaid
sequenceDiagram
    participant A as 读请求 A
    participant B as 写请求 B
    participant DB as MySQL
    participant R as Redis
    A->>R: GET，未命中
    A->>DB: 读取旧值
    B->>DB: 写入新值并提交
    B->>R: 删除缓存
    A->>R: 把刚读到的旧值写入缓存
    Note over A,R: 可能短暂缓存旧值；TTL 或可靠失效机制负责收敛
~~~

展示价格可以按业务容忍短暂旧值；库存扣减、支付状态和账务正确性不能只靠缓存保证。库存应由 MySQL 的条件更新或事务约束兜底，例如：

~~~sql
UPDATE products
SET stock = stock - 1
WHERE id = 1001 AND stock > 0;
~~~

应用检查影响行数，只有更新成功才继续确认扣减。Redis 锁可以减少同一热点 Key 的并发重建，但它不能代替库存所在数据库的正确性约束。

### 雪崩、击穿、穿透

| 现象 | 请求发生了什么 | 常见缓解手段 |
|---|---|---|
| 缓存雪崩 | 大量 Key 同时过期，或 Redis 整体故障，许多请求同时回源 | TTL 加随机抖动、预热、限流、熔断、分批恢复 |
| 缓存击穿 | 一个热点 Key 失效，很多请求同时重建同一份数据 | singleflight、互斥重建、逻辑过期、热点预热 |
| 缓存穿透 | 请求反复查询不存在的 Key，缓存和数据库都没有结果 | 短期负缓存、参数校验、布隆过滤器 |

这些措施要配合使用。布隆过滤器可能产生假阳性，不能用它证明某个 Key 一定存在；限流和熔断是在数据库压力过大时保护服务的边界。

### Big Key 与 Hot Key

Big Key 的问题在于一个 Key 对应的值过大或集合元素过多：占内存、传输耗时长、遍历或删除操作可能阻塞。治理方式包括按业务维度拆小、分批读取、避免一次性获取全部元素、按需使用 UNLINK。

Hot Key 的问题是访问集中在某个 Key 上，即使值只有几 KB，也会让单个 Redis 分片、网络链路或 CPU 承受很高负载。可通过本地短缓存、请求合并、合理复制热点副本或拆分读流量治理。Big Key 看体量，Hot Key 看访问集中度，两者可能同时出现，也可能各自单独出现。

## 7. 复制、高可用与集群

### 主从复制与 Sentinel

Redis 主从复制通常是异步的：主节点处理写入并返回客户端后，复制流再传给副本。首次建立复制关系或无法继续增量同步时，副本需要全量同步；断线时间较短且复制积压缓冲区仍包含缺失数据时，可以尝试部分重同步。异步意味着副本可能暂时落后，故障切换也可能丢失尚未复制的写入。

Sentinel 监控主从节点，判断故障并推动故障转移，还能帮助客户端发现新的主节点。Sentinel 不负责把数据分片到多台主节点；它解决的是主从部署中的监控与自动切换。

### Redis Cluster

Redis Cluster 把 Key 映射到 16384 个哈希槽，再将槽分配给不同主节点。客户端通常根据槽把命令路由到相应节点；节点迁移期间客户端可能收到重定向。

同一个业务 Key 的多部分需要放在同一槽时，可以用花括号形成 Hash Tag，例如 cart:{user1001}:items 和 cart:{user1001}:count。Hash Tag 让花括号内的部分参与槽计算，便于多 Key 命令在同一槽执行。

| 方案 | 主要解决什么 | 是否分片 |
|---|---|---|
| 主从复制 | 复制数据副本、分担部分读取 | 否 |
| Sentinel | 监控与故障转移 | 否 |
| Cluster | 数据分片，并结合副本提供节点级高可用 | 是 |

增加 Cluster 节点不会自动把一个 Hot Key 的读取摊开：同一个 Key 仍映射到一个槽。热点治理仍要单独设计。

## 8. 分布式锁与 Lua

简单的 Redis 锁可以用一条原子命令申请：

~~~text
SET lock:product:1001 random-token NX PX 10000
~~~

- SET 写入锁 Key。
- random-token 是本次持有者生成的唯一标识。
- NX 表示 Key 不存在时才设置成功。
- PX 10000 表示 10,000 毫秒后过期，避免客户端崩溃后永久占锁。

解锁不能直接 DEL。A 的租约过期后，B 可能已经拿到同一把锁；A 若恢复后直接 DEL，会删掉 B 的锁。解锁应原子地比较持有者 token，只在 token 仍匹配时删除。

~~~lua
if redis.call('GET', KEYS[1]) == ARGV[1] then
    return redis.call('DEL', KEYS[1])
else
    return 0
end
~~~

Lua 脚本把比较和删除作为一段原子操作执行。它解决“旧持有者误删新持有者的锁”，不解决所有分布式锁问题：业务运行时间超过租约、锁续期失败、主从异步复制后故障切换，都可能产生并发持有风险。对库存、转账等必须正确的写操作，仍应使用数据库条件更新、版本号或其他能拒绝过期持有者的机制。

把锁看成有期限的租约，不要假设“成功 SET 过一次，就在整个业务期间绝对独占”。需要严格保护资源时，要考虑 fencing token 或由资源服务本身校验单调递增的版本。分布式锁用于协调，不是账本和正确性约束的替代品。

## 9. 可以动手验证的命令

在本地测试 Redis 中运行以下命令，观察 Key、类型和 TTL。不要在生产实例上随意运行 FLUSHALL、KEYS * 或高成本遍历命令。

~~~text
SET demo:counter 1 EX 60
INCR demo:counter
TTL demo:counter
TYPE demo:counter

HSET demo:product name keyboard stock 20
HINCRBY demo:product stock -1
HGETALL demo:product

SADD demo:likes user:1 user:2 user:1
SMEMBERS demo:likes

ZADD demo:rank 20 player:1 35 player:2
ZREVRANGE demo:rank 0 -1 WITHSCORES

OBJECT ENCODING demo:rank
~~~

读每条命令时问自己：数据是什么形状？命令的复杂度大致怎样？它是一次原子操作，还是应用把多个命令拼起来？Key 失效或 Redis 故障后，数据从哪里恢复？这些问题比单独背命令名称更有用。

## 10. 复习提纲

1. Redis 常用作缓存、计数器、集合、排行榜和短期状态存储；MySQL 与 Redis 的数据职责要分清。
2. 五种基础类型分别对应简单值、对象字段、序列、去重集合和排序集合。
3. Key 的冒号是命名约定；TTL、过期清理和内存淘汰是不同机制。
4. Redis 的命令执行通常由主线程串行化；I/O 多路复用管理连接就绪，慢命令仍会阻塞命令路径。
5. RDB 是快照，AOF 是写操作日志；持久化设置决定安全性、恢复时间与写入开销。
6. Cache Aside 用数据库保存业务事实，通过缓存失效和 TTL 让副本最终更新；缓存失败时要保护数据库。
7. Sentinel 做监控与故障转移，Cluster 负责分片；两者不能解决所有数据丢失和热点问题。
8. Redis 锁要用 NX + 过期时间 + 唯一 token + 原子比较解锁；关键业务正确性由最终数据源兜底。

## 参考资料

- [原始 ChatGPT Redis 学习对话](https://chatgpt.com/share/6b01b09f-8060-83e8-92fa-c701d14d09f0)
- [Redis Data types](https://redis.io/docs/latest/develop/data-types/)
- [Key eviction](https://redis.io/docs/latest/develop/reference/eviction/)
- [Redis persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/)
- [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
- [Redis Cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
- [Distributed locks with Redis](https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/)

{{< study-aside "延伸阅读 · 查不到、热点失效和批量过期" >}}

**什么是缓存穿透？怎么解决？**

缓存穿透是指查询一个根本不存在的数据。

流程是：

1. 请求查 Redis
2. Redis 没有
3. 请求打到数据库
4. 数据库也没有
5. 不写缓存
6. 下次同样请求继续打数据库

如果有人恶意构造大量不存在的 ID，就会绕过缓存，直接压垮数据库。

解决方案主要有两个：

第一，缓存空对象。
数据库查不到时，也往 Redis 写一个空值，并设置较短 TTL。

优点是简单。
缺点是会缓存很多无效 key，并且存在短暂一致性问题。

第二，布隆过滤器。
在访问 Redis 之前，先判断 key 是否可能存在。如果布隆过滤器说不存在，直接返回，不访问 Redis 和 DB。

优点是内存小、性能高。
缺点是有误判。它说不存在一定不存在；它说存在只是可能存在。

**什么是缓存击穿？怎么解决？**

缓存击穿指的是某一个热点 key 突然失效，导致大量并发请求同时打到数据库。

它和缓存穿透不同。

穿透是查不存在的数据。
击穿是查存在的热点数据，但热点 key 过期了。

解决方案主要有三类：

第一，互斥锁。
缓存失效后，只有一个请求能去查数据库并重建缓存，其他请求等待或重试。

第二，逻辑过期。
Redis key 不设置物理过期时间，而是在 value 里存一个逻辑过期时间。请求发现逻辑过期后，先返回旧数据，同时异步重建缓存。

第三，singleflight。
在 Go 单进程内，可以用 `singleflight` 合并同一 key 的并发请求，让同一时刻只有一个 goroutine 去查 DB。

面试里 Go 版一定要提 singleflight，这是 Go 项目里防击穿非常常用的工具。

**什么是缓存雪崩？怎么解决？**

缓存雪崩是指大量缓存 key 在同一时间失效，或者 Redis 整体不可用，导致请求大面积打到数据库。

常见原因：

1. 大量 key 设置了相同 TTL
2. Redis 节点宕机
3. Redis 集群故障
4. 缓存预热不足
5. 热点数据集中失效

解决方案：

第一，随机 TTL。
设置缓存过期时间时加随机抖动，避免同一时刻集中失效。

第二，缓存预热。
活动开始前提前加载热点数据到 Redis。

第三，高可用架构。
使用主从、哨兵、Cluster，避免单点故障。

第四，本地缓存兜底。
比如 Ristretto、BigCache、FreeCache，Redis 短暂抖动时可以读本地旧数据。

第五，限流、熔断、降级。
Redis 或 DB 异常时，不让所有请求继续打到底层。

第六，多级缓存。
本地缓存 + Redis + DB，逐层兜底。

{{< /study-aside >}}
