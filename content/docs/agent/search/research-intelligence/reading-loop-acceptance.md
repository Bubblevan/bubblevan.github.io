---
title: "阅读站 v1.2 交付与验收"
date: 2026-11-26T00:00:00+08:00
draft: true
---

## 可用入口

- [实时阅读站](https://bubblevan.de5.net/reading/)
- [Research](https://bubblevan.de5.net/reading/?section=research)
- [Blog OPML](https://bubblevan.de5.net/reading/subscriptions.opml)
- [Blog 聚合 RSS](https://bubblevan.de5.net/reading/feed.xml)
- [Research RSS](https://bubblevan.de5.net/reading/feed.xml?section=research)

本机私人密码说明位于被 Git 忽略的 `data/intelligence/private/reading-access.txt`，本记录不保存密码或会话。公开文章可直接浏览。

## 实际结果

| 项目 | 已验证结果 |
|---|---|
| Blog | 十个真实来源成功采集，261 篇文章（验收快照，含定时刷新新增内容） |
| Research | 124 条 HF 前沿论文记录、十二篇 CVPR 2026 正式论文，共 136 条 |
| Engineering | 33 个真实 GitHub 项目，按 Star 排序，支持三个方向筛选 |
| RSS / OPML | 外网返回有效 XML；Blog OPML 十个源；两个聚合 RSS 分栏输出、每栏最多三十条 |
| 私人空间 | 匿名请求返回 401；正确密码登录成功；Cookie 会话、CSRF、来源校验有效 |
| 阅读卡 | 浏览器表单→持久队列→PKB note→私人卡片完整验证，行动状态可更新 |
| 收藏 | 浏览器保存与收藏筛选已验证，公开 API 没有个人标记 |
| 进程恢复 | API/worker 重启后会话和卡片保留，队列崩溃租约恢复有离线测试 |
| 备份 | systemd 一致性备份成功；隔离恢复 SQLite integrity_check=ok，文章、卡片和 PKB 记录可读 |
| 按需代理 | 服务器→临时 SSH 反向隧道→本机 7892 实测恢复 HF/Import AI；结束后 18792 无监听 |
| 中文辅助 | 真实 Chrome 点击产生中文标题；批量标题、短摘录翻译入口和浏览器缓存已验证 |
| 栏目交互 | Research 前沿筛选返回 124 条；Engineering 项目排序、方向筛选和栏目隔离已验证 |
| 离线测试 | reading_service 与现有 intelligence connector 共 60 项通过 |
| Hugo | 普通及草稿构建通过；来源投影代际/摘要检查通过 |
| UI | 1440px、1024px 和 390px 检查无横向溢出；手机暗色卡片与中英对照可读；styleguide 保留十三张卡片 |

浏览器测试使用明确标注的验收样例，已从真实阅读卡与收藏投影清理；PKB 审计轨迹保留在私人数据区。生产中没有伪造本人已经读过论文或完成行动的记录。

## 运行方式

API 与 worker 使用独立系统账号，监听回环，经既有 Caddy 的 `/reading/` 路由提供 HTTPS。API MemoryMax=128M、worker=192M、整体 slice=576M；检查时系统可用内存仍超过 1GiB。

采集每两小时运行；CVF 正式论文集缓存一天；失败源保留既有内容。普通代理补抓只处理失败且缓存超过六小时的源，或从未成功的源；失败冷却三十分钟。用户选择手动补抓，没有安装本地定时任务。

EviEpoch Memory、Stablepay runtime/payment 按用户要求停止并禁用，原文件和路由保留。阅读站使用 `/reading/`，域名根路径未修改。GitHub Pages 的既有公开站未替换；新增 Hugo 来源页和 dashboard 集成已在本地构建，当前没有提交或推送混有其他任务改动的工作区。

## 验证边界

十个 feed 已被真实连接器读取，OPML 按标准解析并核对订阅地址；没有安装或实际操作 Folo/Inoreader。用户可以选择阅读器导入，也可直接使用本阅读站。

已测试服务进程重启，没有重启整台共享服务器。自动离机备份、Hermes/付费模型和两周使用习惯评估保留为后续项目；当前交付的采集与阅读路径独立可用。

自动桌面截图部分遇到浏览器工具超时；布局尺寸检查与手机截图成功，桌面公共卡片样式沿用既有 UI Kit，已检查本地 styleguide。后续改样式时继续按仓库要求核对各断点与暗色。

## 数据与来源

- [HF Paper Pages 官方说明](https://huggingface.co/docs/hub/paper-pages)
- [CVPR 2026 官方开放论文集](https://openaccess.thecvf.com/CVPR2026?day=all)
- [Chrome Translator API](https://developer.chrome.com/docs/ai/translator-api)

运行说明和手动补抓步骤见仓库 `scripts/reading_service/README.md`。
