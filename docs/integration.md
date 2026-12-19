# paging-engine 跨仓对接与集成契约

`paging-engine` 处于浏览器真实排版的执行层，上游接收 `markdown-document` 与 `markdown-themes` 的结构化负载，同时通过 `./pdf` 子路径及薄桥接包 `paging-pdf` 输出最终可打印 PDF。

---

## 1. 上下游协作关系

```mermaid
flowchart LR
    MD["@tidaltolabs/markdown-document (/browser)"] -- "组装 styles + ContentBlockRegistry" --> PE["@tidaltolabs/paging-engine (PagedDocumentRuntime)"]
    MT["@tidaltolabs/markdown-themes"] -- "themeCss" --> PE
    EC["@tidaltolabs/markdown-echarts"] --> MPE["@tidaltolabs/paging-engine/echarts"] --> PE
    PE -- "返回 PagingResult{pageCount}" --> PDF["@tidaltolabs/paging-engine/pdf (或 paging-pdf 桥接)"]
```

---

## 2. 重点接口契约

1. **与 PDF 驱动对接**：
   - `PagedDocumentRuntime.render(...)` 产出的 `result.pageCount`（须为非负安全整数）正是 `createPdfPrintPlan(result, settings)` 的唯一依据（决定 `pageRanges: "1-${Math.max(1, result.pageCount)}"`），彻底杜绝盲打空白尾页。
   - `@tidaltolabs/paging-pdf` 仅作为薄兼容重导出桥接，底层实现统一位于 `@tidaltolabs/paging-engine/pdf`（含 `/playwright` 与 `/electron`）。
2. **与 `@tidaltolabs/markdown-document` 对接**：
   - `markdown-document/browser` 的 `HeadlessPagedRuntime` 与 `DocumentPreviewRuntime` 是对 `PagedDocumentRuntime` 与三套内置子路径块适配器的一站式业务组装封装。
   - 若上游仅需要纯原生 DOM 分页（不经过 Markdown 解析器），可直接单独引用 `@tidaltolabs/paging-engine`。
3. **跨浏览器覆盖率实证约束**：
   - 任何更改在真实 headless Chromium 与 Node 混合覆盖率采集下均保持高覆盖门禁，确保分页状态机、SVG 计算与不变量纠偏在真实 DOM 引擎下零回归。
