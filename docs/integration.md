# paging-engine 跨仓对接与集成契约

`paging-engine` 处于浏览器真实排版的执行层，上游接收 `markdown-document` 与 `markdown-themes` 的结构化负载，下游对接 `paging-pdf` 驱动输出最终可打印 PDF。

---

## 1. 上下游协作关系

```mermaid
flowchart LR
    MD["@tidaltolabs/markdown-document (/browser)"] -- "组装 styles + ContentBlockRegistry" --> PE["@tidaltolabs/paging-engine (PagedDocumentRuntime)"]
    MT["@tidaltolabs/markdown-themes-engine"] -- "themeCss" --> PE
    EC["@tidaltolabs/markdown-echarts"] --> MPE["@tidaltolabs/markdown-paging-echarts"] --> PE
    PE -- "返回 PagingResult{pageCount}" --> PDF["@tidaltolabs/paging-pdf (createPdfPrintPlan)"]
```

---

## 2. 重点接口契约

1. **与 `@tidaltolabs/paging-pdf` 对接**：
   - `PagedDocumentRuntime.render(...)` 产出的 `result.pageCount`（须为非负安全整数）正是 `paging-pdf` 调用 `createPdfPrintPlan(result, settings)` 的唯一依据（决定 `pageRanges: "1-${Math.max(1, result.pageCount)}"`），彻底杜绝盲打空白尾页。
2. **与 `@tidaltolabs/markdown-document` 对接**：
   - `markdown-document/browser` 的 `HeadlessPagedRuntime` 与 `DocumentPreviewRuntime` 是对 `PagedDocumentRuntime` 与三套内置块适配器的一站式业务组装封装。
   - 若上游仅需要纯原生 DOM 分页（不经过 Markdown 解析器），可直接单独引用 `@tidaltolabs/paging-engine`。
3. **跨浏览器覆盖率实证约束**：
   - 四个子包的任何更改在真实 headless Chromium 与 Node 混合覆盖率采集下均保持逐文件 100% 阈值，确保分页状态机、SVG 计算与不变量纠偏在真实 DOM 引擎下零回归。
