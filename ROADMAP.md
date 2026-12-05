---
title: Paging Engine 路线图
type: roadmap
status: active
updated: 2026-12-05
---

# Paging Engine 路线图

本文件是本仓的**里程碑与版本号唯一权威**。版本规则见 [[AGENTS]] §三。

四个分包已有 `v0.1.0` GitHub 标签及经校验的压缩包。该标签记录独立仓库验收，npm 首次公开发布归入统一收口。

## 一、版本与能力

| 里程碑 | 版本 | 目标 | 状态 | 依赖 |
| --- | --- | --- | --- | --- |
| [[M01-portable-pagination]] | `0.1.z` | 独立 DOM 分页与图表适配 | 独立验收通过 | 已有公开 GitHub 压缩包与独立 CI |
| [[M02-morphdoc-layout-compatibility]] | `0.2.z` | 使用独立分页包保持 MorphDoc 版面 | `0.2.2` 对接严格统计版 ECharts `0.5.0` | M01 独立验收、MorphDoc 对照样例与正式的图表运行库 |

## 二、调研与决策索引

- [[01-morphdoc-paging-baseline]] 保存宿主现有接口、资源与兼容证据。
- [[D1-split-paging-adapters]] 记录包边界。
- [[A1-paging-contract]] 记录公开入口与布局边界。

## 三、接入与发布顺序

各仓先构建、测试和打包，MorphDoc 使用固定提交的产物做全链路对照。统一收口核对各仓版本、CHANGELOG、GitHub 标签、npm 完整性和 MorphDoc 的锁文件。三个源码子模块用于联调。
