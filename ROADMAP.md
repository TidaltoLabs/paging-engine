---
title: Paging Engine 路线图
type: roadmap
status: active
updated: 2026-12-19
---

# Paging Engine 路线图

本文件记录本仓里程碑演进历史。自 `markdown-kit v0.6.0` 起，本仓遵循全 14 仓严格锁步统一版本号纪律（当前发布基线 **`0.8.1`**），版本规则见 [[AGENTS]] §三。

## 一、版本与能力演进

| 里程碑 / 版本 | 版本 | 目标 | 状态 | 依赖 |
| --- | --- | --- | --- | --- |
| [[M01-portable-pagination]] | `0.1.z` | 独立 DOM 分页与图表适配 | ✅ 已完成 | 已有公开 GitHub 压缩包与独立 CI |
| [[M02-morphdoc-layout-compatibility]] | `0.2.z` | 使用独立分页包保持 MorphDoc 版面 | ✅ 已完成 | M01 独立验收、MorphDoc 对照样例与图表运行库 |
| 单包多子路径与 PDF 驱动收口 | `0.7.0`–`0.7.4` | 收口原 4 包及 PDF 驱动为单包 `@tidaltolabs/paging-engine`（`.` / `./content-blocks` / `./markdown` / `./mermaid` / `./echarts` / `./pdf`） | ✅ 已发布 | `markdown-kit` 全仓锁步 |
| 协同稳定版锁步对齐 | `0.8.0`–`0.8.1` | 对齐 L0 `markdown-echarts@0.8.1`、`markdown-mermaid@0.8.1` 并完成 `v0.8.1` 封板 | ✅ 已发布 | `markdown-kit v0.8.1` |

## 二、调研与决策索引

- [[01-morphdoc-paging-baseline]] 保存宿主现有接口、资源与兼容证据。
- [[D1-split-paging-adapters]] 记录历史拆分边界（已于 `v0.7.0` 收敛为同包多子路径）。
- [[A1-paging-contract]] 记录公开入口与布局边界。

## 三、接入与发布顺序

各仓先构建、测试和打包，再由 `markdown-kit` 总仓按 `L0 -> L1 -> L2` 拓扑锁步发布，统一核对版本、`CHANGELOG.md`、GitHub 标签、npm 完整性与下游锁文件。
