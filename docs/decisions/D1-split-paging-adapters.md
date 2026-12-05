---
title: D1 · Paging Engine 拆分边界
type: decision
status: accepted
updated: 2026-12-05
---

# D1 · Paging Engine 拆分边界

## 背景

把已准备的浏览器 DOM 变为可预览和可打印的分页结果，并向 Markdown 宿主提供可选的内容块适配器。 宿主兼容证据见 [[01-morphdoc-paging-baseline]]。

## 选项

- 保留局部宿主实现
- 各图表在分页核心中分别实现
- 采用纯 DOM 核心和宿主注册的 Markdown 扩展

## 决定

采用纯 DOM 核心和宿主注册的 Markdown 扩展。规格见 [[A1-paging-contract]]。

## 理由

外部宿主能只安装所需能力。MorphDoc 可以沿用已验收的样式、分页、资源安全及驱动选择，并将生产依赖锁定到经过对照的产物。

## 代价

跨包联调需要锁定注册契约版本与静态媒体结果。宿主兼容选项需要使用真实 Chromium 样例验证。

## 推翻条件

当独立宿主必须携带 MorphDoc 类型，或引擎无法表达现有正文及媒体分页行为时，先复查边界。
