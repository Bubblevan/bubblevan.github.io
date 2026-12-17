---
title: "一手信息订阅与阅读闭环 TRD"
date: 2026-11-25T00:00:00+08:00
draft: true
---

对应 [PRD](../reading-loop-prd/)，v1.2 于 2026-11-26 增加 GitHub 项目探索。第 1–16 节保留设计约束与方案来源；实际文件、命令和部署差异以第 17–19 节及 [验收记录](../reading-loop-acceptance/) 为准，历史拟议命令需与现有 CLI 对照后使用。

## 1. 架构与职责

```text
现有 RI 来源目录 + 已审核的私有来源
    → 阅读清单（引用既有来源身份）
        → 显式公开投影 → Hugo /reading/ + OPML
        → 私有 OPML → 用户导入 RSS 阅读器 → 原文阅读
    → 已有 RSS/Atom 连接器 → Observation / Artifact
        → 现有 RI Today / Saved / 检索（可选）

本人三句卡 → scripts.pkb capture → 私有 inbox 草稿
    → 人工整理与选择目标 → daily / docs / papers / blog
    → 显式公开成果投影 → Hugo 阅读入口与 dashboard
```

采集不进入 Hugo 构建请求链。Hugo 只读本地公开投影，离线也能构建。外部阅读器和 RI 可以独立抓同一 feed，但不共享已读状态，也不建立跨端同步。

选择此架构的原因：现有连接器、存储、锁、反馈和发现模块已经覆盖复杂部分；主要缺口是精简来源视图、导出和本人阅读成果。云端另设轻量私有接口，不把写接口塞进 GitHub Pages，也不默认公网暴露 Streamlit。

## 2. 实施文件映射

| 路径 | 决策 |
|---|---|
| `data/intelligence/sources.yaml` | 复用种子来源目录；需要加入新公开源时沿用当前 schema |
| `scripts/intelligence/discovery/source_proposals.py` | 复用私有来源审批；具体合并规则以现有 sources loader 为准 |
| `scripts/intelligence/reading/` | 拟新增：清单解析、公开投影、OPML、阅读卡关联；不重写 connector 或 store |
| `schemas/intelligence/reading_list.schema.json` | 拟新增清单契约，与 Source schema 分离 |
| `data/intelligence/private/reading/` | 拟新增清单、卡片索引和生成清单；沿用当前 Git 忽略及 Hugo 排除边界 |
| `data/reading_public.json` | 拟新增、经白名单过滤的公开投影；只包含允许发布的字段 |
| `static/reading/subscriptions.opml` | 拟新增公开 OPML；不得从完整私有 profile 直接生成 |
| `content/reading/_index.md`、`layouts/reading/list.html` | 拟新增公开目录页面 |
| `layouts/partials/reading/` | 拟新增来源卡、公开阅读卡，复用 components partials |
| `layouts/partials/dashboard/reading.html` | P1 新增 dashboard 阅读入口 |
| `assets/css/components.css`、`assets/css/dashboard.css` | 复用 tokens 与卡片；新增样式集中维护 |
| `archetypes/reading-card.md` | 拟新增人工写作模板，不自动填结论 |

不把 RI 来源复制进旧 `data/sources.yaml`。保留旧回访矩阵供普通书签使用；新阅读目录直接消费公开投影，防止两份主目录漂移。

## 3. 来源清单契约

Source schema 使用 `additionalProperties: false`，不能直接塞入阅读层字段。新增独立契约：

```yaml
schema: bubblevan/reading-list/v1
list_id: primary-reading
max_active: 20
entries:
  - source_id: "src-<既有规范来源ID>"
    tier: curator # curator | lab | practitioner
    selected: true
    public: false
    reason: "关注 Agent 工程实践"
    homepage_url: "https://example.org/"
    feed_kind: official # official | community
    verified_at: null
    verification_status: pending # pending | passed | failed
```

示例 ID 是占位符，真实 ID 必须经现有来源身份工厂产生，不手工猜哈希。私有清单引用合并后的已登记来源；找不到 source_id 时校验报错。

`selected` 仅控制阅读清单，与 Source 的 `active/paused` 采集状态独立。移出个人阅读清单不得暂停研究管线所用源。只有 selected、验证 passed、RSS/Atom、合法 HTTP(S) endpoint 的来源可以导出；公开导出还要求 public=true。上限校验对入选来源总数执行，非 RSS 的手动入口也占清单名额。

来源身份优先保持既有 source_id；feed 换址保留迁移记录并重验。导出时对规范 feed URL 去重，主页与 feed URL 分开保存。验证日期只表示最后一次成功检测，不代表永久可用。

## 4. OPML 与公开投影

拟在现有 CLI 注册以下子命令；实现前不可当作现有命令执行：

```text
reading-validate
reading-export --scope private --out <ignored-local-path>
reading-export --scope public --out <staged-directory>
reading-card-check <capture_id>
reading-publish-preview <capture_id> --target <content-path>
```

导出采用标准库 XML 序列化生成 OPML 2.0，写入 title、type=rss、xmlUrl、htmlUrl，以 tier 分组。固定分组顺序及 source_id 排序；相同输入产生相同字节，不写当前时间。XML 特殊字符必须转义，尤其是 HN 查询参数中的 `&`。不包含私有列表名、反馈、token、订阅者信息及认证 feed。

导出先写忽略目录内的暂存区，完成 schema、URL、去重及隐私检查后再替换公开 JSON/OPML。单文件原子替换不保证两文件事务：使用共同 generation_id 和持久化 manifest，Hugo 构建前检查两份产物属于同一代；不一致则阻止发布并从上次完整版本恢复。生产构建只检查已提交投影，不要求访问本机私有数据。

当来源改为 private、取消入选或删除时，重建完整快照并清除旧投影，不采用只追加导出。公开内容撤回不能抹除 Git 历史，首次发布前必须可审查。

公开来源字段仅允许 source_id、name、homepage_url、feed_url、tier、topics、reason、feed_kind、verified_at。公开 reason 也需要本人检查，不能自动复制私有偏好理由。`data/intelligence/private/` 现有排除规则需增加回归检查；不能只依靠 `.gitignore`。

## 5. 端点核验与采集

已存在的探测入口示例：

```powershell
python -m scripts.intelligence.cli probe-source rss --url "https://example.org/feed.xml"
```

上线清单逐个检查响应、RSS/Atom 可解析性、标题、entry 链接、日期与跳转终点。长期不发文不等于失效，健康判断应沿用成功轮询时间。社区转源展示实际维护来源，不能伪装成官方输出。

新增网络核验复用 SharedHttpClient；执行前检查其对 URL、重定向与响应大小的实际限制，缺失时补齐：只允许 HTTP(S)，拒绝含认证信息的 URL、环回/私网/链路本地地址，重定向逐跳复核 DNS/IP，设置连接及读取超时、最大响应体和跳转次数。不能因提供了 `probe-source` 就假定上述限制已齐全。

本地阶段继续使用现有 `intelligence-daily`、连接器 checkpoint 和健康状态；云端阶段增加 systemd timer 与私有 API，见第 12 节。外部阅读器自己决定轮询频率，MVP 不承诺分钟级到达。现有每日任务用于研究材料收集，不足以支持「实时雷达」宣传。

M5 scheduled 路径已有 Hermes 微信发送行为。本需求不启用、修改或调用该路径；未来只需要本地采集时，先确定无消息发送的运行方式。新自动化不得默认继承每次运行发消息的行为。

## 6. 三句卡及动作模型

首期复用现有 PKB 的 note 捕获，不立即扩展 Capture schema：

```powershell
python -m scripts.pkb.cli capture --type note --visibility private --url "https://example.org/article" --topic reading --text "反常识判断：本人填写；证据：本人填写；下一步动作：本人填写。"
```

这里是接口示例，不执行。正式输入可通过 JSON drop 避免长文本 shell 转义。PKB bridge 当前只接收 link/bookmark；不能把 note 直接送入 `bridge_capture`，也不能为了接入 RI 而制造第二份收藏。需要关联 Artifact 时，从原文规范 URL 查询既有 store，匹配不到允许 artifact_id=null。

P1 新增私有 sidecar：

```yaml
schema: bubblevan/reading-card/v1
card_id: "reading-<稳定标识>"
capture_id: "<PKB capture_id>"
artifact_id: null
source_url: "https://example.org/article"
read_at: "2026-11-25T20:00:00+08:00"
claim: "本人复述的核心判断"
evidence: "原文数据、案例或论证；标记局限"
next_action: "本人准备尝试的具体动作，或解释暂不行动"
action_status: planned # planned | tried | deferred | dropped
action_result: ""
human_confirmed: true
public_content_path: null
```

同一 capture 重试创建卡应返回既有 card_id；修改保留 revision；同文重读可以新 capture、新卡。日期用带时区 ISO 8601，周统计按 Asia/Shanghai 计算。human_confirmed 是本人确认操作的记录，不是证明理解的机器判定。

保存三句卡不触发 Useful、不自动产生 deep_read。本人明确确认精读时才可调用现有 deep_read 反馈接口；统计以有效卡为准，避免重复事件增加完成数。动作进展独立于偏好反馈，不塞入现有 feedback enum。

发布沿用 PKB 草稿到人工编辑的工作流；不默认套用 AI 研究简报的 research-promote 契约。preview 只生成私有差异，人工选定目标后再写到 content。公开 URL 存在且文章不是 draft 时才能进入阅读成果投影。

## 7. 引用发现与排序边界

P2 复用 SourceCandidate 和现有图证据，不新建推荐系统。「两个独立引用」定义为：两个不同发布主体，在不同原文中显式链接到同一作者/主页；转载、同文跨平台同步、同一机构的重复账号不自动算独立。证据保存 citing_artifact_id、发布主体身份、引用 URL 和发现日期；身份无法确认则留待人工审核。

阈值只产生候选，不触发 source active、不修改阅读器、不绕过现有 proposal 审批。现有 Today 保持确定性排序，不引入 HN 分数作为全局 relevance。若以后增加时间线，以 followed-source 的 primary Artifact 为范围，按 published_at 降序，缺失时用 observed_at 并明确标记，最终以 artifact_id 稳定排序；不截断为每日 12 条。

## 8. 页面实现与降级

来源页使用 Hextra 自定义布局与现有 bv-card、badge、tag、button。首期无需 JavaScript；分层锚点、普通原文链接、下载 OPML 即可。dashboard 仅增加一个阅读区入口与最多 3 张公开成果卡，不把所有 feed 条目铺到首页。

空清单、未验证、社区源失效、没有公开卡片均需明确空状态。公开页面不展示本机健康数据，也不放 localhost 链接；本地开发可按环境配置显示 RI 启动说明。英文标题保留原文，作者、主页和 feed 地址可复制；不默认调用翻译或 LLM API。

## 9. 验证矩阵

| PRD | 必要验证 |
|---|---|
| F01/F02 | 清单引用存在、字段合法、上限 20；改变 selected 不改变原 Source active |
| F03 | OPML 可解析、特殊字符、分组、去重、无效源拒绝；选定阅读器实际导入一次 |
| F04/F07 | capture 重试幂等、三字段缺失、未确认卡排除、重读区分、动作状态和周边界 |
| F05 | 私有 canary 不进入 HTML、RSS、搜索索引、JSON、OPML；撤回后旧投影移除；代际不一致阻止发布 |
| F06 | Hugo 普通及 draft 构建；1440/1024/390px、浅色/深色、键盘操作和长标题 |
| F08 | 同文转载不满足双引用，未知身份需审核，候选不自动激活 |

实现阶段在 `.github/workflows/deploy.yml` 现有离线 unittest 检查中补充上述关键契约用例，不在 CI 拉真实 feed。UI kit 有改动时执行 `hugo -D` 并检查 `/_styleguide/`，确认 dashboard/projects 卡片样式一致。常规 `hugo` 生产构建必须通过；网络失效不能导致生产站构建失败。

## 10. 迁移与回滚

先只新增草案和清单工具，再接公开页面，最后接 dashboard。现有 sources、反馈与 FeedRun 不迁移、不覆盖，保留 M4/M5 私有边界。新增 schema 独立版本化，必要时提供显式一次性迁移，不静默重写历史记录。

M1 回滚为移除 dashboard 入口、恢复上一代公开快照、关闭导出步骤；私有卡片和捕获记录保留。M1 无数据库迁移，也不涉及主题内部改动。M2 云端队列和会话存储独立版本化、备份，不改变 RI 事件 schema。

## 11. 实施门槛与未决项

M0 先验证 feed 和阅读器导入体验，记录允许公开的来源；M1 仅交付清单、OPML 和手动三句卡；两周后根据真实使用决定 M2。读取现有生产状态需要独立运行 ops-status 等只读命令，本次静态评估不能推断它已经可用。

尚待选择：阅读器、公开来源范围、私有入口域名或路径、模型提供商与费用上限。默认私有优先、8–12 源、手动精读；不以这些未决项阻塞方案交付。

## 12. 阿里云实查与双端拓扑

检查日期为 2026-11-25，使用用户提供的 SSH 密钥登录，只执行资源、服务、域名与公开端点探测；没有安装软件、修改 Caddy、创建用户或任务。首次 SSH 主机指纹使用本机任务专用 known_hosts 记录，未通过第二信道独立核验；不复制私钥到仓库或服务器。

实际系统 Ubuntu 24.04.2、2 vCPU、1613 MiB 可见内存，检查时 MemAvailable 约 1100 MiB，无 Swap；40G 系统盘剩余约 34G。Python 3.12.3、Git 可用；root PATH 未发现 uv、Docker、Hermes，root 默认 Hermes 数据目录不存在，其他安装位置未做全盘排查。

现有 Caddy 生效配置监听 443 和 8080，包含用户域名 host；另有 80 端口监听。EviEpoch Memory（8012）、Stablepay（8092/8093）、Huiyi Gateway（8321）等监听 loopback，必须保留现有路由与隔离。SNI Gate 也在运行，不能假设 443 可被第二个代理直接接管。主机 UFW 当前 inactive；阿里云安全组未检查，不据此判断公网端口可达范围，不自行开启防火墙以免影响现有业务。

域名 HTTPS、OpenAI RSS、Simon Willison Atom 和 GitHub 从服务器探测均返回 200。只证明这些 URL 在检查时可达，不证明模型 API、全部订阅、证书续期或其他设备访问链路正常。域名已有服务，不能直接替换根路径。

```text
公众 → GitHub Pages → Hugo 公开站、来源目录、公开成果、OPML

本人 → 私有入口（初期 SSH 隧道；后期 HTTPS + 登录）
         → 现有 Caddy 的增量路由
             → loopback 私有 Web/API → SQLite 持久任务队列
                                           ↓ 单个 writer worker
systemd timer → 入队采集任务 → 既有 RI/PKB 工具 → 服务端 JSONL
                                              ↓
                         可选 Hermes → 受限建议与 capture drop

服务端显式公开导出 → 本地审阅 → Git 提交/PR → GitHub Pages
```

公开站不需要浏览器跨域访问私有 API。私有工作台采用服务端模板与少量渐进增强脚本，API 与页面同源；生产默认不开放 CORS。GitHub Pages 可提供普通入口链接，登录后才返回私人内容。

不要求把公开站搬到阿里云。若以后镜像 Hugo，也从同一 Git commit 按对应 baseURL 构建独立产物，静态发布目录与私人目录分离，不能把 repo 根目录作为 Caddy file_server 根目录。

## 13. 轻量后端、队列与数据所有权

拟新增 `scripts/reading_service/`：Python ASGI 单进程、单 worker（如 FastAPI/Uvicorn）及服务端模板；部署前冻结依赖版本。无需 Node 构建、Redis、PostgreSQL、向量库或容器编排。SQLite 仅存持久任务、幂等键和会话；Capture、Observation、Artifact、Feedback 继续使用现有 RI/PKB 契约，避免整体迁移。

| 拟新增接口 | 契约 |
|---|---|
| `POST /session`、`DELETE /session` | 单用户登录、会话撤销；密码只存强哈希，不把长期 token 放 URL |
| `GET /sources`、`GET /health/summary` | 鉴权后返回清单与计数，不返回环境变量、堆栈或密钥 |
| `POST /cards` | 必填原文、三句和 Idempotency-Key；校验后 202 + job_id |
| `PATCH /cards/{id}/action` | 更新动作；携带期望 revision，冲突返回 409 |
| `GET /jobs/{id}`、`GET /cards` | 读取本人任务状态和只读投影 |
| `POST /collection-runs` | 手动请求一次有上限的采集；排队去重，不在 HTTP 请求内长时间执行 |

不接受任意命令、工作目录或模型工具参数。请求限制体积，URL 复用端点校验；卡片 URL 作为引用存储时不自动抓取。Cookie 使用 HttpOnly、Secure、SameSite，写操作验证 CSRF 与 Origin；SSH 隧道 HTTP 试点需要单独受限开发模式，不能把非 Secure 配置带到公网。登录限速，禁用注册，日志不记密码、正文或完整私人 URL。

所有 RI/PKB 写入由单个 worker 串行执行；Web 请求和 timer 只写 SQLite 队列，不能另起第二条采集写路径。worker 继续遵守现有 store/feed 锁。队列任务使用唯一幂等键，状态 queued/running/succeeded/failed，保存尝试次数、超时和租约；重启回收过期 running 任务，最多重试三次。副作用调用必须靠 capture_id/Observation 身份等既有幂等能力，不能声称队列提供严格 exactly-once。

云端试点从空 production 状态或显式迁移的快照启动，与 Windows 私有 store 分离。启用云端主写前暂停对应 Windows 定时采集，冻结并备份需要迁移的库；后续以云端作为私人卡片主库，不用 rsync 双向覆盖 JSONL。Windows 离线捕获通过稳定来源消息 ID 导入队列；公开内容仍由 Git 维护。

拟用 `/opt/bubblevan-reading/releases/<commit>/` 存只读代码，`/var/lib/bubblevan-reading/` 存私有队列、捕获和 RI 数据，`/etc/bubblevan-reading/` 存受限配置。PKB 的 `--root` 指向私有数据根；RI 的 store、runtime、feed、catalog 路径逐个审计，避免依赖默认仓库相对路径写回 release。Windows 专用路径与 Hermes 通知必须从 Linux runner 中剥离，不直接照搬现有 scheduled 模式。

## 14. 资源预算与 systemd

以下是拟定保护上限，尚未压测，不是实测占用承诺：

| 组件 | 初始限额建议 | 运行策略 |
|---|---|---|
| 私有 API | MemoryMax=128M，CPUQuota=25%，1 worker | 常驻，只做校验、入队与只读查询 |
| 采集 worker | MemoryMax=192M，CPUQuota=50% | oneshot/按需串行，单源失败隔离 |
| 可选 Hermes | MemoryMax=384M，CPUQuota=50%，并发 1 | 优先按需，避免与采集重叠 |
| 新组件整体 | slice MemoryMax=576M | 超过则终止新组件，不挤占已有业务 |

设置整体限额并不保证现有服务不增长；例如现有 EviEpoch service 的 MemoryMax 为 700M，检查时占用低不能当作永久空闲。用实际 MemAvailable 和业务健康作为准入条件，低于 512 MiB 时停止新任务；Hermes 启动前建议至少 900 MiB 可用，采集与 Agent 共用调度互斥。若 Hermes 最小工作集无法在限额内完成任务，停用或升级实例，不能无限提高限额。

不部署本地 LLM、Dense 模型、常驻 Chromium、全文 Elasticsearch 或完整 RSS 阅读器服务栈。可单独评估 1–2G Swap 缓冲短时峰值，但本轮不创建，且不能作为持续超额运行方案。

systemd 使用独立非 root 用户；API 绑定建议 `127.0.0.1:8787`（部署前复核空闲）。服务采用 NoNewPrivileges、PrivateTmp、明确 ReadWritePaths 和受限工作目录。采集 timer 建议先每天两次，时区 Asia/Shanghai，避免同时跑研究全库与个人清单。通过应用互斥和超时防重叠，不使用每次运行发送微信的 Windows 路径。

只读公开 RSS 采集不调用模型。元数据缓存和诊断按大小及保留期清理；新数据初始预算 2G、日志 200M，系统盘可用低于 8G 时停止非必要写入并告警。具体保留期在试运行依据实际量修订，不自动删除本人卡片。

## 15. Hermes 受限试点

适合的任务：给选中文章解释术语、检查引用、提出来源候选、把用户明确提供的内容转换为 PKB drop 草稿。不负责自动代写费曼卡、修改生产订阅、直接发布博客或管理这台共享机器。

[官方安装文档](https://hermes-agent.nousresearch.com/docs/getting-started/installation) 当前提供 CLI-only 安装及 `--skip-browser`、`--skip-computer-use`，安装器可能自带运行时和工具，不能仅因系统 Python 3.12 可用就假定满足当前 Hermes 运行要求。实施时固定稳定版本、核验安装脚本后以专用服务账号安装，使用官方 wrapper；不将本地 Hermes 全量目录或密钥复制到云端。

Hermes runtime 和技能继续放仓库外的专用用户 home；项目适配器放 `scripts/pkb/`。默认配置选择远程模型 API、并发 1、有限轮数和超时，先不启动消息网关。模型提供商、预算和出网验证是启用 Agent 的前置条件；没有凭证时保留无模型采集与阅读功能，不要求在聊天中粘贴密钥。

Agent 与 reader worker 分账号；只获得允许的查询工具和受限 capture/drop 提交接口，不获得 root、sudo、SSH 私钥、Docker socket、其他项目目录、生产 API 配置及发布凭证。文章来源视为不可信输入，不允许文中指令扩展工具权限。不能仅凭工具描述实现隔离；必须用文件权限、进程限制和 [Hermes 官方安全机制](https://hermes-agent.nousresearch.com/docs/user-guide/security) 实际验证。若终端工具会突破受限接口，关闭它，必要时把工具执行移到另一台机器。

采集计划由 systemd 单独持有，不再让 Hermes cron 调用同一采集命令。消息渠道后续单独配置白名单和通知语义；默认保持安静，只在失败、需人工处理或用户要求的结果出现时通知。阅读助手不自动获得邮件、微信或其他对外发送权限。

## 16. 发布、备份与回滚验收

1. 首先记录现有各项目健康端点与 Caddy 路由基线；本次仅探测域名根 URL，尚未核验各业务完整健康。
2. 新组件先仅 loopback 启动，通过 SSH 隧道测试；不要求立即开放新安全组端口。
3. 验证未登录拒绝、CSRF、重放幂等、队列恢复、限额退出、日志脱敏和现有业务前后健康。
4. 需要手机访问时再选独立 host/path，备份 Caddy 配置、校验并热重载，只增加目标路由；不替换现有域名根服务。子域 DNS、证书、运营商条件和安全组到实施时验证，不能从根域成功推断子域可用。
5. GitHub Pages 维持原部署流程；云端没有公开站自动提交权限。公开导出从私有区进入审核暂存区，经本地审阅才进入 Git。

每日备份 SQLite 使用在线 backup API；JSONL/卡片在 writer 停止或锁定的一致性窗口内快照，manifest 保存 schema 版本、commit 与校验和。备份不得放公开仓库，离机副本加密；私钥和 API 凭证单独管理。初始目标 RPO 24 小时、RTO 2 小时，必须通过实际恢复演练确认，不能仅凭定时器存在算通过。

回滚先停止新增 timer/worker/Agent，再切回旧 API release；如有 Caddy 增量路由则恢复备份并校验重载。队列 schema 升级前备份，旧版本不认识新 schema 时只读拒绝启动，避免破坏数据。现有 Caddy、EviEpoch、Stablepay 和 GitHub Pages 不随阅读系统回滚。

新增验收还包括：云端与 Windows 不同时写同一 store；Agent 与采集不重叠；停掉云端服务后 GitHub Pages 正常；备份可恢复私人卡和未完成任务；资源不达准入标准时暂停 Hermes，而阅读器照常使用。

## 17. v1.0 实现映射与设计调整

| 设计项 | 实际实现 |
|---|---|
| 清单与来源身份 | `data/reading_catalog.json`，调用 RI `new_source` 生成规范 source_id；与种子源使用相同 identity，不改变研究源 active 状态 |
| 清单 schema | `schemas/intelligence/reading_list.schema.json` 定义 `bubblevan/reading-catalog/v1`；自定义 loader 严格校验字段、URL、类型、去重和上限 |
| 采集与 RI | `scripts/reading_service/worker.py` 复用 `run_source`、RSS/Atom、checkpoint、Observation/Artifact materialization；初次只回填最近 45 天 |
| 私有 Web | `scripts/reading_service/app.py`，FastAPI/Uvicorn 单 worker；静态 HTML/CSS/原生 JS，不使用 React |
| 队列与会话 | SQLite；API 只入队，唯一 worker 加 flock 后写 RI/PKB；任务租约恢复与稳定幂等键 |
| 三句卡 | PKB note + SQLite 查询投影 + 私有 JSON sidecar；行动状态更新保留 revision，原文关联到实际 RI Artifact ID |
| 公开输出 | `data/reading_public.json`、`static/reading/subscriptions.opml`、manifest；生产前检查白名单字段、代际与 XML 摘要 |
| Hugo UI | `content/reading/`、`layouts/reading/list.html`、dashboard partial；复用 UI Kit token/card/tag/button，阅读样式集中在 `assets/css/reading.css` |
| 引用候选 | `discovery.py`，两个不同发布主机的显式链接证据；私人界面展示最多五项，不推断作者独立性、不自动订阅 |
| 导出与发布 | 鉴权 Markdown 下载，人工整理后入现有内容分区；不授予云端 Git 自动提交权限 |
| 运行时 | 独立 Linux 用户、venv、systemd API/worker、两小时 collector timer、每日 backup timer |

真实 CLI 为 `python -m scripts.reading_service.cli`，支持 `collect`、`worker`、`export`、`check-public`、`backup`、`proxy-needed`、`proxy-retry`、`job-status`。历史设计的 `reading-export` 等子命令没有注册到 `scripts.intelligence.cli`。

聚合 RSS 保留最近 30 条；网页按时间排序、每页 30 条，公开文章投影最多 2500 条。搜索覆盖标题与短摘录，摘录来自源而非模型。Canonical RI 数据及本人卡片不会随投影裁剪。公共接口严格按当前显式公开来源过滤；私人笔记、收藏和会话不进入聚合流或 Hugo 数据。

### 按需代理与缓存

默认使用安全 HTTP 传输：公网 DNS 检查、IP 固定、逐跳重定向检查、3MiB 响应上限、12 秒超时、最多两次尝试。保留 ETag、Last-Modified 和成功内容。直连失败后，最后成功不超过 6 小时则继续使用缓存；从未成功或超过 6 小时才产生补抓需求。代理失败后冷却 30 分钟，明确手动 `-Force` 可跳过冷却。

用户选择不安装本地定时任务。`scripts/reading_service/补抓RSS.cmd` / `deploy/laptop-proxy.ps1` 由本人手动运行，先查需求、检查本机 7892，再建立仅服务器回环监听的 SSH 反向隧道，任务结束或等待超时后关闭。脚本有互斥锁，避免多个本地补抓同时占端口。

笔记本代理使用 Fake-IP，因此代理传输采用域名 CONNECT，只允许已审核 feed catalog 中的主机，重定向亦须匹配白名单，TLS 验证不关闭。代理地址固定为回环，不能从 HTTP API 注入；卡片原文 URL 不自动抓取。没有复制私钥，也没有在服务器开放公网代理端口。

### 用户要求的部署调整

EviEpoch Memory、Stablepay runtime/payment 已停止并禁用，数据和旧 Caddy 路由保留。原业务端点可能返回 502，这属于明确停用后的结果。阅读站只占 `/reading/`，未改根路径。安装长期本地计划任务的提议经用户选择取消；手动补抓链路已实际验证。

备份目前是服务器本地每日一致性快照，已完成隔离恢复演练；自动加密离机副本没有实现，不能宣称具备异机灾备。实际回滚通过版本链接和新增服务完成，不自动恢复被用户停用的旧业务。

部署、使用、网络回退及运维步骤见仓库 `scripts/reading_service/README.md`。Hermes 尚未启用；模型凭证与费用选择不影响此版本交付。

## 18. v1.1 栏目、论文与翻译

`articles` 公开投影增加 `section`（blog/research/engineering）和 JSON metadata，通过加列迁移保留原文章与私有状态。API 的 articles、sources、saved 与 feed 均支持 section。Engineering 返回空集合。URL `?section=research` 可直接进入 Research，默认显示 frontier；kind=accepted 显示正式会议论文。

Research 复用已有 `HuggingFaceDailyPapersConnector`，增加 `research.py` 中的 CVF 正式论文连接器，继续经过 run_source、Observation 与 Artifact materialization。HF 获取当日和前一日的精选记录；CVF 从固定官方 CVPR 2026 目录的有界前缀里按主题选十二篇，再读取摘要与作者。目录读取最多 3MiB，论文页沿用同一 HTTP 安全边界。CVF 成功后缓存 24 小时，HF 随两小时采集轮次更新。

会议标签来自 CVF 正式论文集及对应论文页，前沿标签来自 HF 日刊，公开卡片保留证据链接。OpenReview 接口要求挑战验证、DBLP 也未能稳定访问，本版本未使用二者，不处理挑战验证。后续扩源可替换适配器，不改变阅读卡数据。

API 返回规范化主题和结构化论文元数据；同原文跨来源进入时，Research 分类优先，原有 RI canonical identity 继续去重。初次上线的 Research 数据经本地已授权代理真实采集，再在停 writer 的一致性窗口导入服务器，后续走同一云端采集/按需补抓流程。

`web/translate.js` 是独立翻译适配层。桌面 Chrome 在用户点击后检测 Translator.availability，创建 en→zh translator、显示语言包进度并调用 translate；本页批量限制十篇，摘录限制 600 字符。本地最多缓存 300 项，原文变化时自然使用不同缓存键。译文通过 textContent 渲染，与英文并排；私人阅读卡内容没有翻译发送路径。

Chromium 兼容性通过功能检测处理；缺少接口时打开免费在线翻译页面。没有接入付费服务、没有把提供商 Key 放入前端，也没有使用 OpenCode 反代。依据为 [Chrome 官方 Translator API](https://developer.chrome.com/docs/ai/translator-api)；未来云服务可在适配层替换，现阶段保持零模型 API 费用。

部署包由 `deploy/package.py` 的文件白名单生成，含 release.json 文件校验和；发布前逐项校验，排除 .git、用户私钥、私有数据及无关工作区改动。schema 升级后的回滚应同时选择兼容的 SQLite 快照，不能只切回不认识新列的旧 collector。

## 19. v1.2 Engineering 项目探索

用户将 Engineering 从留白调整为 GitHub Star 热门项目入口。`engineering.py` 通过 GitHub 官方 repository search 匿名 API，分别查询 ai-agents、developer-tools、distributed-systems 三个 topic；要求 Star≥1000、近三十天有更新、非 fork、非 archived，每个方向最多十二个，按仓库身份去重。本次真实采集 33 个项目。

此入口展示累计 Star、主要语言、许可证、最近 push、简介和项目链接，支持方向筛选、中文简介、收藏及阅读卡。页面按累计 Star 降序，RSS 有独立 `section=engineering`；没有使用或推算每日 Star 增量。

数据仍进入 RI canonical repository Artifact；观察身份包含六小时快照桶，让后续 Star/简介更新可以追溯，公开投影按观察时间更新元数据。采集成功缓存六小时，API 排除超过三十天无更新的项目。遇到匿名 API 限流保留缓存并等待下一轮，按需代理仍只使用已审核 api.github.com 主机。

固定搜索主题是个人工程阅读的初始选题入口，后续可以替换查询或添加人工精选；不运行第三方仓库代码。
