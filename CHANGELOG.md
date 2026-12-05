---
title: Paging Engine 变更记录
type: changelog
status: active
updated: 2026-12-05
---

# 更新日志

## [Unreleased]

- 宿主可沿用已有容器选择器和前置样式，分页页眉的正文模板保持原样。
- 公开表格列宽测量入口，支持在 DOCX 捕获计划里复用分页几何。
- 新增内联强制分页源码守卫。MorphDoc 候选使用独立制品复核 Linux 预览、页式、PDF 和 DOCX。

## [0.1.0] - 2026-12-05

- 发布浏览器分页核心，支持纸张与页饰、分页回填、表格内容守恒和纯 HTML 输入。
- 发布 Markdown 分页适配及可选的 Mermaid、ECharts 扩展。三类媒体通过同一注册与布局契约参与分页。
- 提供逐文件覆盖率、真实 Chromium 验证与标签触发的四包发布产物检查。
- 首版验收通过 206 项 Vitest 用例、4 项独立 Chromium 回归，四项逐文件覆盖率均为 100%。四个压缩包均通过独立 npm 消费项目安装验证。
