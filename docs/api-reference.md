# paging-engine 完整 API 参考（`0.8.1`）

本文档列出单包 `@tidaltolabs/paging-engine@0.8.1` 的全部公开子路径（`.`、`./content-blocks`、`./markdown`、`./mermaid`、`./echarts`、`./pdf`、`./pdf/playwright`、`./pdf/electron`）导出接口。

---

## 1. 主入口（`@tidaltolabs/paging-engine`）

### 1.1 运行时与配置

| 导出符号 | 类型 / 签名 | 说明 |
|---|---|---|
| `PagedDocumentRuntime` | `new PagedDocumentRuntime(output, registry?)` | 浏览器分页引擎实例，提供 `.render(source, options?: PagingOptions): Promise<PagingResult \| undefined>` 与 `.destroy(): Promise<void>` |
| `createPageConfig` | `() => PageConfig` | 创建带默认 A4、边距与页眉页脚结构的配置 |
| `getPaperDimensionsMm` / `lengthToMillimeters` / `millimetersToCssPixels` | 单位换算与纸张物理尺寸查询 | — |
| `PagingOptions` | `{ page?, metadata?, fileName?, cover?, target?: "preview" \| "pdf", styles?, measurementStyles?, documentSelector?, outputSelector?, baseStyles?, fitTablesToPageWidth?, allowIncompleteTableGeometry?, blockConfiguration?, signal? }` | 单次分页渲染参数 |
| `PagingResult` | `{ pageCount, sequence: PagedPageSequence, contentBlockDiagnostics, blockTimings, timings }` | 分页回执与性能分时统计 |

### 1.2 内容块契约（`.` 与 `./content-blocks`）与分页控制

- **内容块契约**：`CONTENT_BLOCK_CONTRACT_VERSION = 1`、`ContentBlockRegistry`、`ContentBlockExtension`、`ContentBlockRenderer`、`ContentBlockContext`、`ContentBlockDiagnostic`、`collectContentBlockDiagnostics`、`showContentBlockError`、`recordContentBlockError`。
- **媒体就绪与缩放**：`waitForImage`、`waitForImages`、`fitMediaBlock`、`getPageContentDimensions`。
- **强制分页控制**：`forceBreakBefore(el)`、`forceBreakAfter(el)`（属性 `data-paging-break-before` / `data-paging-break-after`）。
- **页面序列、页饰与表格列稳定**：`PagedPageSequence`、`PagedPageState`、`formatPageNumber`、`stabilizePagedTableColumns`。

---

## 2. `./markdown`

- `markdownItPaging(md: MarkdownIt)`：`markdown-it` 图片、图注与围栏标记插件
- `createImageContentBlock(selector = "img.md-document-image"): ContentBlockExtension`
- `markdownPagingCss: string`

---

## 3. `./mermaid`

- `markdownItMermaid(md: MarkdownIt)`：`markdown-it` Mermaid 围栏插件
- `createMermaidContentBlock(): ContentBlockExtension`
- `MermaidOptions`（`layout?: "dagre" | "elk"`, `theme?: ...` 等）

---

## 4. `./echarts`

- 重新导出 `@tidaltolabs/markdown-echarts` 的 `markdownItECharts`
- `createEChartsContentBlock(): ContentBlockExtension`
- `EChartsPagingOptions`: `{ output: "svg" | "png" }`

---

## 5. `./pdf`（及 `./pdf/playwright`、`./pdf/electron`）

- `PagedPdfSummary`、`PdfPrintSettings`、`PdfPrintPlan`、`PdfSession`
- `createPdfPrintPlan(result, settings)`：依据 `result.pageCount` 生成精准 `pageRanges`
- `generatePagedPdf(session, input, settings)`：编排分页渲染与打印输出
