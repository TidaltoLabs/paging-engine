---
title: A1 · Paging Engine 契约
type: architecture
status: active
updated: 2026-12-19
---

# A1 · Paging Engine 契约

## 一、约束

| 编号 | 约束 | 类型 | 来源 |
| --- | --- | --- | --- |
| C1 | 分页核心接受可信 DOM、样式和已解析尺寸；核心依赖图中无 Markdown、图表或 MorphDoc 应用模块。 | 工程 | MorphDoc A1 C1、C2 |
| C2 | Markdown 图片和可选图表扩展共享同一内容块契约、按需加载和媒体几何入口。 | 工程 | MorphDoc A1 C3–C7 |
| C3 | 分页保留标题、正文、表格及媒体守恒；取消过期请求并释放布局资源。 | 工程 | 实际分页回归 |
| C4 | 宿主渲染适配须保留预览、PDF 及 DOCX 表格测量的输出语义。 | 工程 | MorphDoc A1 C9 |

## 二、模块与运行时

| 子路径（单包 `@tidaltolabs/paging-engine`） | 接口及所有权 |
| --- | --- |
| `.` / `./content-blocks` | `PagedDocumentRuntime`、页饰与 `ContentBlockRegistry`。按渲染会话处理 DOM、分页和资源就绪 |
| `./markdown` | `markdownItPaging`、普通图片及连续显示需要的 Markdown 样式 |
| `./mermaid` | Markdown 围栏、Mermaid 安全模式和单文档布局配置 |
| `./echarts` | ECharts 围栏和 SVG／PNG 产物，依赖公开的 `@tidaltolabs/markdown-echarts` |
| `./pdf`（`/playwright` / `/electron`） | `createPdfPrintPlan`、`generatePagedPdf` 与双宿主 PDF 打印驱动 |

## 三、布局契约

实例按次接收文档、页尺寸、样式和取消信号。媒体适配器交付视觉节点、容器、可选采样尺寸及清理操作。分页按 CSS 像素测量，生成页序、内容块诊断和耗时。宿主可选择表格几何测量用途。失败只影响对应块，表格及正文的守恒错误由分页运行时报告。

## 四、宿主兼容

MorphDoc 用自己的配置解析、主题样式、预览通信和链接编排。基线保留 SVG 默认值、PNG 输出选项、页码和封面行为。Chromium 对照证据见 [[01-morphdoc-paging-baseline]]。
