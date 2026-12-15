# paging-engine 使用指南

本指南介绍 `@tidaltolabs/paging-engine` 的核心工作原理与排版不变量保护机制。

---

## 1. 预览与 PDF 同源双目标 (`target: "preview" | "pdf"`)

- `PagedDocumentRuntime` 将源 DOM **深拷贝**至目标分页宿主容器渲染，不污染原 DOM。
- 若业务同时提供前端沉浸翻页预览和后台 PDF 导出，两者传入同一份 `page: PageConfig` 与同一套 `styles`：
  - `target: "preview"` 生成适合网页滚动或缩放展示的分离页壳；
  - `target: "pdf"` 精确绑定 CSS `@page` 物理纸张盒模型，直接交给 Playwright `printToPDF` 或 Electron `printToPDF()`（通过 `@tidaltolabs/paging-pdf`）。
- 同一 `PagedDocumentRuntime` 实例上多次连续调用 `render()` 会自动中止旧的在途渲染（亦支持手动传 `AbortSignal`）；实例销毁前调用 `await runtime.destroy()`。

---

## 2. 分页不变量自动修复 (`enforcePaginationInvariants`)

Paged.js 原生在面对大跨页表格、贴底标题和超长代码块时可能产生断裂或内容静默丢失。`paging-engine` 默认内建最多 `DEFAULT_MAX_INVARIANT_ATTEMPTS = 5` 轮纠偏循环：
1. **防遗孤标题（`STRANDED_HEADING_INVARIANT_ID`）**：检测处于页底但后续正文被推至下一页的悬空标题，自动插入强制换页控制使其紧贴正文开头；
2. **表格行守恒与列名修复（`TABLE_ROW_MISSING_INVARIANT_ID` / `TABLE_ROW_DUPLICATED_INVARIANT_ID`）**：比对原始源表格行数与分页切片后的渲染行，若发现整行丢失或重影错位则重定位并触发重排；
3. **表格列宽压缩自适配（`fitTablesToPageWidth` / `fitTableToAvailableWidth`）**：对超出可用版心的宽表自动收缩列宽，避免横向裁切丢失数值；
4. **图表与媒体页高自适应（`fitMediaBlock`）**：结合前置标题链（`getPrecedingHeadingChain`）扣减剩余页高后等比缩放 SVG/图片，防止图表与图题拆散在两页。

---

## 3. 内容块扩展机制（`ContentBlockRegistry`）

- 内容块扩展契约版本为 `CONTENT_BLOCK_CONTRACT_VERSION = 1`。
- 内置三类独立可选包（`@tidaltolabs/markdown-paging` 图片块、`markdown-paging-mermaid`、`markdown-paging-echarts`），按文档实际存在的围栏动态运行，失败降级输出可见错误块与 `ContentBlockDiagnostic`，绝不打断全篇分页。
