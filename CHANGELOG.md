---
title: Paging Engine 变更记录
type: changelog
status: active
updated: 2026-12-11
---

# 更新日志

## [0.9.2] - 2026-12-26

### 变更
- 随 `markdown-kit v0.9.2` 全 15 仓严格锁步对齐发布（对齐 `@tidaltolabs/markdown-echarts@0.9.2` 与 `@tidaltolabs/markdown-mermaid@0.9.2`，无功能行为变更）。

## [0.9.1] - 2026-12-26

### 变更
- 随 `markdown-kit v0.9.1` 全 15 仓严格锁步对齐发布（对齐 `@tidaltolabs/markdown-echarts@0.9.1` 与 `@tidaltolabs/markdown-mermaid@0.9.1`，无功能行为变更）。

## [0.9.0] - 2026-12-23

### 变更
- 随 `markdown-kit v0.9.0` 全 15 仓严格锁步对齐发布；同步升级 `@tidaltolabs/markdown-echarts` 与 `@tidaltolabs/markdown-mermaid` 至 `0.9.0`。

## [0.8.2] - 2026-12-19

### 变更
- 随 `markdown-kit v0.8.2` 全 14 仓严格锁步对齐发布。

## [0.8.1] - 2026-12-19

- 全 14 仓锁步对齐 `v0.8.1`（无功能行为变更）。

## [0.8.0] - 2026-12-19

### 变更
- 随 `markdown-kit v0.8.0` 全仓锁步升版发布，对齐 L0 依赖至 `0.8.0`。

## [Unreleased]

## [0.7.4] - 2026-12-18

- `package.json` 精准声明 `sideEffects`（`./dist/paged-inline-style-guard.js`、`./dist/paged-table-handler.js`），保护模块顶层 Paged.js `registerHandlers` 注册不被打包裁剪；
- 同步对齐上游 `@tidaltolabs/markdown-echarts` / `@tidaltolabs/markdown-mermaid` 至 `0.7.4` 并全生态锁步升版至 `0.7.4`。

## [0.7.3] - 2026-12-18

- 同步对齐上游 `@tidaltolabs/markdown-echarts` / `@tidaltolabs/markdown-mermaid` 至 `0.7.3` 并全生态锁步升版至 `0.7.3`。

## [0.7.2] - 2026-12-17

- 同步对齐上游 `@tidaltolabs/markdown-echarts` / `@tidaltolabs/markdown-mermaid` 至 `0.7.2` 并全生态锁步升版至 `0.7.2`。

## [0.7.1] - 2026-12-17

- 同步对齐上游 `@tidaltolabs/markdown-echarts` / `@tidaltolabs/markdown-mermaid` 至 `0.7.1` 并全生态锁步升版至 `0.7.1`。

## [0.7.0] - 2026-12-17

- 将原 4 个子包及 PDF 驱动收口合并为单包 `@tidaltolabs/paging-engine`，暴露 `.` / `./content-blocks` / `./markdown` / `./echarts` / `./mermaid` / `./pdf` / `./pdf/playwright` / `./pdf/electron` 8 个子路径入口；Mermaid 适配器接入 `@tidaltolabs/markdown-mermaid` 安全规范化校验。
- 对齐 L0 `0.7.0` 依赖并全生态锁步统一升版至 `0.7.0`。

## [0.6.0] - 2026-12-15

- 四个分页包（`@tidaltolabs/paging-engine`、`@tidaltolabs/markdown-paging`、`@tidaltolabs/markdown-paging-echarts`、`@tidaltolabs/markdown-paging-mermaid`）随 `markdown-kit` 全生态锁步统一升级至 `0.6.0`。
- `@tidaltolabs/markdown-paging-echarts` 同步锁定 `@tidaltolabs/markdown-echarts@0.6.0`。

## [0.2.3] - 2026-12-11

- 四个分页包统一切换至 GitHub Actions npm OIDC Trusted Publishing 拓扑发布流水线并完成版本验证。

## [0.2.2] - 2026-12-05

- ECharts 分页适配器固定到正式的 `@tidaltolabs/markdown-echarts@0.5.0`。适配器沿用公开图表块渲染入口，由图表库派生完整的 `ThemeStats`，供 MorphDoc `0.7.0` 的预览、分页和 SVG／PNG 导出使用。
- 四个分页包统一发行 `0.2.2`。宿主可沿用现有分页与 Markdown 适配接口。

## [0.2.1] - 2026-12-05

- Markdown 分页图表适配器锁定正式的 `@tidaltolabs/markdown-echarts@0.4.2`，供 MorphDoc `0.6.11` 的分页预览与 SVG／PNG 导出使用。
- 四个分页包按仓库约定统一发布 `0.2.1`。公开分页接口沿用 `0.2.0` 的契约。

## [0.2.0] - 2026-12-05

- 宿主可沿用已有容器选择器和前置样式，分页页眉的正文模板保持原样。
- 公开表格列宽测量入口，支持在 DOCX 捕获计划里复用分页几何。
- 新增内联强制分页源码守卫。MorphDoc 候选使用独立制品复核 Linux 预览、页式、PDF 和 DOCX。

## [0.1.0] - 2026-12-05

- 发布浏览器分页核心，支持纸张与页饰、分页回填、表格内容守恒和纯 HTML 输入。
- 发布 Markdown 分页适配及可选的 Mermaid、ECharts 扩展。三类媒体通过同一注册与布局契约参与分页。
- 提供逐文件覆盖率、真实 Chromium 验证与标签触发的四包发布产物检查。
- 首版验收通过 206 项 Vitest 用例、4 项独立 Chromium 回归，四项逐文件覆盖率均为 100%。四个压缩包均通过独立 npm 消费项目安装验证。
