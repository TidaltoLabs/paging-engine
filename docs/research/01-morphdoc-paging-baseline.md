---
title: 01 · Paging Engine 宿主基线
type: research-report
status: active
updated: 2026-12-05
---

# 01 · Paging Engine 宿主基线

## 目标

识别可迁移的通用能力和保持 MorphDoc 外部行为所需的对照项。

## 证据

- [官方] MorphDoc v0.6.8 对应提交 `af7e5f7`，本次盘点范围包括 MorphDoc 的 `packages/preview-engine/src/paged-document-runtime.ts`、`media-page-backfill.ts`、`paged-table-handler.ts`，以及 `packages/renderer/src/render-markdown.ts`。 [基线代码](https://github.com/TidaltoLabs/MorphDoc/tree/af7e5f7)
- [官方] 现有验收入口包括 `pnpm run test:e2e`、DOCX 用例及 Docker PDF 冒烟。 [基线测试清单](https://github.com/TidaltoLabs/MorphDoc/tree/af7e5f7/package.json)
- [推断] 采用纯 DOM 核心和宿主注册的 Markdown 扩展可以以固定的打包产物对同样的宿主输入运行。输入范围及约束见 [[A1-paging-contract]]。
- [待确认] 独立产物与当前生产版是否拥有同样的输出。用同一 Chromium 与字体生成预览、PDF、DOCX，并逐项比对页面、正文及资源。

## 实施取证

测试使用可追溯的来源提交、锁文件、环境和输入。实现阶段对照真实浏览器再更新里程碑验收记录。`v0.6.8` 的历史产物以 MorphDoc 的进度文档为入口。
