// @vitest-environment happy-dom

import { expect, it, vi } from "vitest";
import { forceBreakBefore, hasForcedBreak } from "../src/paged-break-control.js";
import {
  createTableRowInvariants, forcePagedTableRowsToNextPage, RepeatTableHeadersHandler,
  restorePagedTableColumns, restorePagedTableStructure, stabilizePagedTableColumns
} from "../src/paged-table-handler.js";

function fragment(html: string) {
  const root = document.createElement("main");
  root.innerHTML = html;
  return root;
}

const richTable = '<table data-ref="one" data-stabilized-columns="true">' +
  '<colgroup data-paged="yes"><col style="width: 25px"><col style="width: 75px"></colgroup>' +
  '<thead><tr><th colspan="2">表头</th></tr></thead><tbody><tr><td>A</td><td>B</td></tr></tbody></table>';

it("只为能测量的表格冻结列宽，使用均分补齐跨列单元格内部轨道", () => {
  const root = fragment("<table></table><table><tbody><tr><td colspan='2'>扩展</td></tr></tbody></table>");
  const [empty, spanTable] = root.querySelectorAll("table");
  vi.spyOn(empty!, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 400));
  vi.spyOn(spanTable!, "getBoundingClientRect").mockReturnValueOnce(new DOMRect(0, 0, 100, 400));
  expect(stabilizePagedTableColumns(root, 1)).toBe(1);
  expect(empty!.querySelector("colgroup")).toBeNull();
  expect(Array.from(spanTable!.querySelectorAll("col"), col => col.style.width)).toEqual(["50px", "50px"]);
});

it("恢复漏行，首行连表头一起移动，后续行各自移动", () => {
  const row = (id: string) => `<tr data-paging-table-row-id="${id}" data-paging-table-row-keep-whole="true"><td>${id}</td></tr>`;
  const source = fragment("<table><tbody>" + row("first") + row("rest") + row("") + row("untouched") + "</tbody></table>" +
    "<tbody id='outside'></tbody>");
  const outside = document.createElement("tbody");
  outside.innerHTML = row("outside");
  source.append(outside);
  const rendered = fragment("<table><tbody>" + row("untouched") + row("") + "</tbody></table>");
  const table = source.querySelector("table")!;
  const selected = source.querySelector("tr[data-paging-table-row-id=rest]")!;
  const invariants = createTableRowInvariants();
  const missing = invariants[0]!;
  const context = { source, rendered };
  expect(Array.from(missing.detect(context))).toEqual(["first", "rest", "outside"]);
  expect(missing.repair!(context, ["first", "rest", "outside"])).toBe(3);
  expect(hasForcedBreak(table, "before")).toBe(true);
  expect(hasForcedBreak(selected, "before")).toBe(true);
  expect(hasForcedBreak(outside.querySelector("tr")!, "before")).toBe(true);
  expect(forcePagedTableRowsToNextPage(source, ["first"])).toEqual({ located: 1, added: 0 });
  expect(forceBreakBefore(table)).toBe(false);
  expect(() => missing.repair!(context, ["不在源文档"])).toThrow("仅定位 0 行");
  expect(Array.from(invariants[1]!.detect(context))).toEqual([]);
});

it("恢复跨页表头和列宽，复用匹配的 colgroup", () => {
  const source = fragment(richTable).querySelector("table")!;
  const rendered = fragment("<table><colgroup><col></colgroup></table>").querySelector("table")!;
  restorePagedTableStructure(source, rendered);
  expect(rendered.tHead?.textContent).toBe("表头");
  expect(rendered.style.tableLayout).toBe("fixed");
  const existing = rendered.querySelector("colgroup")!;
  existing.removeAttribute("data-paged");
  rendered.querySelector("col")!.removeAttribute("style");
  restorePagedTableStructure(source, rendered);
  expect(rendered.querySelector("colgroup")).toBe(existing);
  expect(existing.getAttribute("data-paged")).toBe("yes");
  expect(rendered.querySelector("col")!.style.width).toBe("25px");
  const simple = fragment("<table><tbody><tr><td>x</td></tr></tbody></table>").querySelector("table")!;
  restorePagedTableColumns(simple, rendered);
  restorePagedTableStructure(simple, simple);
  expect(simple.tHead).toBeNull();
  const authorColumns = fragment("<table><colgroup><col style='width: 110px'></colgroup></table>").querySelector("table")!;
  restorePagedTableColumns(authorColumns, simple);
  expect(simple.querySelector("col")?.style.width).toBe("110px");
  expect(simple.dataset.stabilizedColumns).toBeUndefined();
});

it("分页钩子只恢复匹配的续表，跳过空引用并标注只剩表头的片段", () => {
  const source = fragment(richTable);
  const handler = new RepeatTableHeadersHandler({ source }, {}, {});
  const page = fragment('<table data-ref="one"><thead><tr><th>空片段</th></tr></thead></table>' +
    '<table data-ref=""></table><table data-ref="未知表"></table>');
  handler.afterPageLayout(page, undefined);
  const token = { node: source.querySelector("table")! };
  handler.afterPageLayout(page, undefined, token);
  expect(page.querySelector("table[data-ref=one]")?.getAttribute("data-empty-split-table")).toBe("true");
  handler.afterPageLayout(fragment(""), undefined, token);

  const continued = fragment('<table data-ref="one"><tbody><tr><td>续表</td></tr></tbody></table>' +
    '<table data-ref=""></table><table data-ref="未知表"></table>');
  handler.layout(fragment(""));
  handler.layout(continued);
  const table = continued.querySelector<HTMLTableElement>("table[data-ref=one]")!;
  expect(table.tHead?.textContent).toBe("表头");
  expect(table.getAttribute("data-repeated-header")).toBe("true");
  handler.layout(continued);
  expect(table.querySelectorAll("thead")).toHaveLength(1);
  source.replaceChildren();
  handler.layout(fragment('<table data-ref="one"></table>'));
});

it("重复评估模块保持注册幂等，保留跨页处理器可用", async () => {
  vi.resetModules();
  const { RepeatTableHeadersHandler: Handler } = await import("../src/paged-table-handler.js");
  const handler = new Handler({ source: fragment("") }, {}, {});
  expect(() => handler.layout(fragment(""))).not.toThrow();
});
