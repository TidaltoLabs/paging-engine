---
title: Paging Engine 变更记录
type: changelog
status: active
updated: 2026-12-05
---

# 更新日志

## [Unreleased]

## [0.1.0] - 2026-12-05

- 发布浏览器分页核心，支持纸张与页饰、分页回填、表格内容守恒和纯 HTML 输入。
- 发布 Markdown 分页适配及可选的 Mermaid、ECharts 扩展。三类媒体通过同一注册与布局契约参与分页。
- 提供逐文件覆盖率、真实 Chromium 验证与标签触发的四包发布产物检查。
- 首版验收通过 206 项 Vitest 用例、4 项独立 Chromium 回归，四项逐文件覆盖率均为 100%。四个压缩包均通过独立 npm 消费项目安装验证。
