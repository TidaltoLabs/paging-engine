# Paging Engine

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

基于 Paged.js 的浏览器分页引擎体系（当前 4 包统一基准版本 `0.2.3`），可将任意安全 DOM 或经过 `markdown-it` 渲染的文档拆分为符合纸张物理尺寸的印刷分页页面，并提供页眉/页脚/页码、内容守恒不变量护栏及内容块插件契约。

## 内部四包清单

```mermaid
flowchart LR
    PE["@tidaltolabs/paging-engine@0.2.3 (PagedDocumentRuntime / PageConfig / 不变量校验)"]
    MP["@tidaltolabs/markdown-paging@0.2.3 (图片 / 图注 / 围栏分页标记)"]
    MM["@tidaltolabs/markdown-paging-mermaid@0.2.3 (Mermaid 分页适配器)"]
    ME["@tidaltolabs/markdown-paging-echarts@0.2.3 (ECharts SVG/PNG 适配器)"]

    MP --> PE
    MM --> PE
    ME --> PE
```

| npm 包 | 当前版本 | 核心职责 |
|---|---|---|
| `@tidaltolabs/paging-engine` | `0.2.3` | 分页运行时、纸张/边距/页饰（`PageConfig`）、表格跨页修复、遗留标题守护（Invariants）与内容块注册表 |
| `@tidaltolabs/markdown-paging` | `0.2.3` | `markdownItPaging`、图片自适应分页内容块与分页 CSS |
| `@tidaltolabs/markdown-paging-mermaid` | `0.2.3` | `markdownItMermaid`、ELK/Dagre 支持及按文档独立的 Mermaid 分页块配置 |
| `@tidaltolabs/markdown-paging-echarts` | `0.2.3` | 复用 `@tidaltolabs/markdown-echarts`、SVG/静态 PNG 分页块渲染 |

## 安装

```bash
pnpm add @tidaltolabs/paging-engine@0.2.3 @tidaltolabs/markdown-paging@0.2.3
# 按需加装图表适配：
pnpm add @tidaltolabs/markdown-paging-mermaid@0.2.3 @tidaltolabs/markdown-paging-echarts@0.2.3
```

## 快速上手

```ts
import MarkdownIt from "markdown-it";
import { ContentBlockRegistry, PagedDocumentRuntime, createPageConfig } from "@tidaltolabs/paging-engine";
import { createImageContentBlock, markdownItPaging, markdownPagingCss } from "@tidaltolabs/markdown-paging";
import { createMermaidContentBlock, markdownItMermaid } from "@tidaltolabs/markdown-paging-mermaid";
import { createEChartsContentBlock, markdownItECharts } from "@tidaltolabs/markdown-paging-echarts";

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
| [完整 API 与参数参考](docs/api-reference.md) | 全部 4 个子包公共导出、`PageConfig`、`PagingOptions`、`ContentBlockRegistry` 与常量 | 深度扩展开发 |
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
