# 一手信息阅读

实时入口：[阅读站](https://bubblevan.de5.net/reading/)。文章和订阅文件公开；收藏、已读、三句卡及行动记录需要私人密码。

三个栏目：Blog（十个 RSS 来源）、Research（HF 前沿精选 + CVPR 正式论文）、Engineering（GitHub Star 热门项目）。Research 默认先看前沿，可切到会议论文；每个栏目可直接收藏对应 URL。

中文辅助：点「中文标题」「中文摘录」或「本页中文标题」。桌面 Chrome 使用免费的端侧 Translator API，首次准备语言包，之后使用浏览器缓存；其他浏览器打开在线翻译。后端尚未绑定收费模型 API。

Engineering 展示近三十天有更新、Star≥1000 的 GitHub 项目，分 Agent 与 AI、开发工具、系统构建三个方向，按累计 Star 排序，每六小时刷新。项目支持中文简介与原有收藏/阅读卡；[直接打开项目栏](https://bubblevan.de5.net/reading/?section=engineering)。

## 每天怎么用

1. 在「最新文章」扫标题，点右侧作者筛选，或搜索标题和 RSS 摘录。
2. 「阅读原文」直达发布者，不记录打开行为。值得留下的文章可以收藏。
3. 每周精读一两篇，点「写阅读卡」记录判断、证据、下一步。之后在「阅读卡」跟进行动结果。
4. 登录后可「导出阅读卡」为 Markdown，经过本人整理再放入 daily、docs、papers 或 blog。

本机登录说明保存在 `data/intelligence/private/reading-access.txt`，已被 Git 忽略。不要把密码、该目录或备份放进公开仓库。

## 用自己的 RSS 阅读器

- [下载 OPML](https://bubblevan.de5.net/reading/subscriptions.opml)：在 Folo、Inoreader 等阅读器设置中导入，直接订阅各原始来源。
- [聚合 RSS](https://bubblevan.de5.net/reading/feed.xml)：只订阅一个地址；保留最近 30 条，内容为原始标题和短摘录。
- [Research RSS](https://bubblevan.de5.net/reading/feed.xml?section=research)：前沿与会议论文的独立聚合流。
- 网页和聚合流是不同入口，不同步外部阅读器的已读状态。

## 网络与手动补抓

服务器每两小时尝试直连，有界重试两次，沿用 ETag / Last-Modified 条件请求。失败保留上次成功内容，不清空文章。

Research 的 HF 论文元数据随定时采集更新，CVF 正式论文集成功后缓存 24 小时。会议标签对应官方论文集，社区前沿精选保持单独标签。

普通失败优先使用缓存。失败源从未成功，或距离最后成功已超过 6 小时，才进入代理补抓需求。补抓失败后冷却 30 分钟。**按用户选择，没有安装笔记本定时任务。**

笔记本联网且本机 7892 代理开启时，双击本目录的 `补抓RSS.cmd`，或在仓库根目录执行：

```powershell
.\scripts\reading_service\deploy\laptop-proxy.ps1
```

只有服务端有需求才建立 `127.0.0.1:18792` SSH 反向隧道。任务完成或超过等待上限时关闭隧道；服务器不会把该端口开放到公网。`-Force` 是本人明确要求立即重试时使用的选项，会跳过 6 小时缓存与冷却，但仍只处理失败来源。

SSH 路径和连接参数存在本机私有 `data/intelligence/private/reading-proxy.json`。脚本仅引用原有私钥，不复制它。默认直连逐跳验证公网 DNS 并固定连接 IP；代理路径仅允许经审核目录中的主机，按域名 CONNECT 兼容本机 Fake-IP，仍验证 TLS 证书，任意原文链接不能触发代理抓取。

## 运维

服务器只运行阅读 API（128M 上限）与单个 writer worker（192M 上限），总 slice 上限 576M。采集前检查内存余量和磁盘。使用系统 Python 之外的独立 venv，不安装浏览器、Dense 模型或本地 LLM。

```sh
systemctl status bubblevan-reading-api bubblevan-reading-worker
systemctl list-timers 'bubblevan-reading-*'
systemctl start bubblevan-reading-collect.service
systemctl start bubblevan-reading-backup.service
```

数据在 `/var/lib/bubblevan-reading/`，版本代码在 `/opt/bubblevan-reading/releases/`，`current` 是当前版本链接。API 和 timer 只入队，worker 唯一写 RI/PKB。进程崩溃后回收任务租约，最多恢复三次；业务失败显示为失败，下一轮采集或手动操作再重试。

每日 04:15（Asia/Shanghai）备份到 `/var/backups/bubblevan-reading/`，保留 14 天；备份短暂停止 writer，SQLite 使用 backup API。离机备份需显式复制到自己的受限存储，目前没有自动离机备份。恢复时先停止新增服务、保存现有数据、解包到隔离目录做 `PRAGMA integrity_check`，确认后再切换数据根；恢复的旧会话应撤销。

按用户要求，EviEpoch Memory 和 Stablepay 两项 systemd 服务组已停止并禁用，数据与原路由保留。因此旧业务 URL 目前可能返回 502；阅读站使用独立 `/reading/` 路由。未改域名根路径，未安装本地计划任务。

## 公开导出与校验

```sh
python -m scripts.reading_service.cli export --root <private-data-root> --out <staging-directory>
python -m scripts.reading_service.cli check-public
```

审核暂存区里的 `reading_public.json`、`subscriptions.opml` 和 `manifest.json`，再分别放入 `data/reading_public.json` 与 `static/reading/`。代际和摘要校验不一致时阻止 CI。只能导出显式公开且已验证的来源，不能导出私人卡片、会话或任务。

## 开发与测试

```sh
python -m pip install -r requirements-reading.txt httpx==0.28.1
python -m unittest scripts.reading_service.test_reading scripts.intelligence.test_connectors -v
python -m scripts.reading_service.cli check-public
```

本地试用时设置 `READING_DATA` 指向私有目录，`READING_ORIGIN=http://127.0.0.1:8787`，`READING_SECURE_COOKIE=0`，并通过独立受限环境文件提供 scrypt salt/hash，再运行：

```sh
python -m uvicorn scripts.reading_service.app:make_app --factory --host 127.0.0.1 --port 8787
python -m scripts.reading_service.cli worker --root <private-data-root>
```

生产必须启用 Secure Cookie。Hermes 仍为可选后续组件，未安装、未调用付费模型；引用候选只展示证据，不自动启用来源。
