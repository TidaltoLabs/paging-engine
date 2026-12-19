# Paging Engine

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

基于 Paged.js 的统一浏览器分页引擎单包（`@tidaltolabs/paging-engine@0.8.1`），可将任意安全 DOM 或经过 `markdown-it` 渲染的文档拆分为符合纸张物理尺寸的印刷分页页面，并提供页眉/页脚/页码、内容守恒不变量护栏、Markdown/Mermaid/ECharts 内容块适配及 Playwright/Electron PDF 打印驱动。

> 说明：自 `v0.7.0` 起，原 `@tidaltolabs/markdown-paging`、`@tidaltolabs/markdown-paging-mermaid`、`@tidaltolabs/markdown-paging-echarts` 及 PDF 驱动已统一收口为 `@tidaltolabs/paging-engine` 的按需子路径。

## 子路径一览（`0.8.1`）

```mermaid
flowchart LR
    PE["@tidaltolabs/paging-engine (主入口 / ./content-blocks)"]
    MD["./markdown (图片 / 图注 / 围栏标记)"]
    MM["./mermaid (Mermaid 分页适配器)"]
    ME["./echarts (ECharts SVG/PNG 适配器)"]
    PDF["./pdf (/playwright / /electron 驱动)"]

    MD --> PE
    MM --> PE
    ME --> PE
    PE --> PDF
```

| 子路径 | 核心职责 |
|---|---|
| `@tidaltolabs/paging-engine` | 分页运行时 `PagedDocumentRuntime`、纸张/边距/页饰（`PageConfig`）、表格跨页修复与遗留标题守护 |
| `@tidaltolabs/paging-engine/content-blocks` | `CONTENT_BLOCK_CONTRACT_VERSION`、`ContentBlockRegistry` 与错误记录工具 |
| `@tidaltolabs/paging-engine/markdown` | `markdownItPaging`、图片自适应分页内容块与分页 CSS |
| `@tidaltolabs/paging-engine/mermaid` | `markdownItMermaid`、ELK/Dagre 支持及按文档独立的 Mermaid 分页块配置 |
| `@tidaltolabs/paging-engine/echarts` | 复用 `@tidaltolabs/markdown-echarts` 的 SVG/静态 PNG 分页块渲染 |
| `@tidaltolabs/paging-engine/pdf` | `createPdfPrintPlan`、`generatePagedPdf` 及 `./pdf/playwright`、`./pdf/electron` 驱动 |

## 安装

```bash
pnpm add @tidaltolabs/paging-engine@^0.8.1
```

## 快速上手

```ts
import MarkdownIt from "markdown-it";
import { ContentBlockRegistry, PagedDocumentRuntime, createPageConfig } from "@tidaltolabs/paging-engine";
import { createImageContentBlock, markdownItPaging, markdownPagingCss } from "@tidaltolabs/paging-engine/markdown";
import { createMermaidContentBlock, markdownItMermaid } from "@tidaltolabs/paging-engine/mermaid";
import { createEChartsContentBlock, markdownItECharts } from "@tidaltolabs/paging-engine/echarts";

const markdown = new MarkdownIt({ html: false })
  .use(markdownItPaging)
  .use(markdownItMermaid)
  .use(markdownItECharts);

const registry = new ContentBlockRegistry();
registry.register(createImageContentBlock());
registry.register(createMermaidContentBlock());
registry.register(createEChartsContentBlock());

const article = document.createElement("article");
article.innerHTML = markdown.render("# 年度报告\n\n正文……");

const page = createPageConfig();
page.paper.format = "A4";

const runtime = new PagedDocumentRuntime(document.querySelector("#pages")!, registry);
const result = await runtime.render(article, {
  page,
  target: "preview",
  styles: markdownPagingCss,
  blockConfiguration: {
    mermaid: { layout: "elk", theme: "default" },
    echarts: { output: "svg" },
  },
});
console.log(result?.pageCount, result?.contentBlockDiagnostics);
```

## 文档导航

| 文档 | 内容摘要 | 适用读者 |
|---|---|---|
| [使用指南](docs/guide.md) | 预览与打印双模式、增删页增量计划、表格跨页断行自愈与不变量校验说明 | 浏览器 / 无头分页开发 |
| [完整 API 与参数参考](docs/api-reference.md) | 全部子路径公共导出、`PageConfig`、`PagingOptions`、`ContentBlockRegistry` 与 PDF 契约 | 深度扩展开发 |
| [跨仓对接契约](docs/integration.md) | 与 `markdown-document`、`paging-pdf`、`markdown-themes` 的接缝对齐契约 | 全栈研发 |
| [工程文档总目录](docs/README.md) | 既有调研、决策、架构契约（A1）、里程碑与审计文档 | 仓库维护者 |

## 本地验证与覆盖率门禁

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm run check   # 包含逐文件 100% Node + Chromium 覆盖率门禁
```

## 开源协议

[Apache-2.0](LICENSE) · 来源与署名详见 [NOTICE](NOTICE)。
