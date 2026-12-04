import { describe, expect, it } from "vitest";
import { createPageConfig, getPaperDimensionsMm, lengthToMillimeters, type PageConfig } from "../src/page-config.js";
import { buildPagedMediaCss, formatPageNumber, resolvePageNumberAlignment, shouldRenderPageNumber } from "../src/page-styles.js";

describe("纸张配置与下游 CSS", () => {
  it("支持所有标准纸张和长度单位，校验尺寸并隔离默认配置", () => {
    expect(getPaperDimensionsMm("Letter", "landscape")).toEqual({ width: 279.4, height: 215.9 });
    expect(getPaperDimensionsMm("A3", "portrait")).toEqual({ width: 297, height: 420 });
    expect(() => getPaperDimensionsMm("wrong" as "A4", "portrait")).toThrow("纸张尺寸或方向");
    expect(() => getPaperDimensionsMm("toString" as "A4", "portrait")).toThrow("纸张尺寸或方向");
    expect(() => getPaperDimensionsMm("A4", "wrong" as "portrait")).toThrow("纸张尺寸或方向");
    expect(lengthToMillimeters("8mm")).toBe(8);
    expect(lengthToMillimeters("1.2cm")).toBe(12);
    expect(lengthToMillimeters("1in")).toBe(25.4);
    expect(() => lengthToMillimeters("1rem")).toThrow("页面长度必须使用");
    expect(() => lengthToMillimeters("1".repeat(400) + "in")).toThrow("页面长度超出范围");
    const first = createPageConfig();
    first.header.left.enabled = true;
    first.paper.margins.top = "7mm";
    expect(first.header.right.enabled).toBe(false);
    expect(createPageConfig().paper.margins.top).toBe("16mm");
  });

  it("生成首节换页、页饰分隔线并处理缺失的文档元数据", () => {
    const config = createPageConfig();
    config.paper.orientation = "landscape";
    config.print.pageBreakBeforeH1 = true;
    config.header.enabled = true;
    config.header.showDivider = true;
    config.header.left = { enabled: true, content: '${title}|${author}|${filename}\u2028\u2029' };
    config.footer.showDivider = true;
    const css = buildPagedMediaCss(config, { metadata: { title: '甲"乙' }, fileName: "文档.md" });
    expect(css).toContain("size: 297mm 210mm");
    expect(css).toContain("border-bottom: 0.2mm solid");
    expect(css).toContain("border-top: 0.2mm solid");
    expect(css).toContain("h1:not(:first-child)");
    expect(css).toContain('content: "甲\\"乙||文档.md\\2028 \\2029 "');
    expect(buildPagedMediaCss(config, {})).toContain('content: "||');
    config.header.enabled = false;
    config.footer.enabled = false;
    expect(buildPagedMediaCss(config, {})).not.toMatch(/@(?:top|bottom)-/u);
  });
});

describe("页码", () => {
  it.each([
    ["page", "7"], ["page-total", "7 / 4"], ["chinese-page-total", "第 7 页 / 共 4 页"],
    ["dash-page", "- 7 -"], ["official-page", "— 7 —"], ["custom", "7 / 4"]
  ] as const)("格式 %s", (format, displayed) => {
    expect(formatPageNumber({ ...createPageConfig().footer, startFrom: 6, format }, 1, 4)).toBe(displayed);
  });

  it("处理自定义页码、外侧位置及首页隐藏", () => {
    const footer: PageConfig["footer"] = {
      ...createPageConfig().footer, format: "custom", template: "${page}、${pages}",
      alignment: "outer", showOnFirstPage: false
    };
    expect(formatPageNumber(footer, 0, 2)).toBe("1、2");
    expect(resolvePageNumberAlignment(footer, 0)).toBe("right");
    expect(resolvePageNumberAlignment(footer, 1)).toBe("left");
    expect(resolvePageNumberAlignment({ ...footer, alignment: "center" }, 0)).toBe("center");
    expect(shouldRenderPageNumber(footer, 0)).toBe(false);
    expect(shouldRenderPageNumber(footer, 1)).toBe(true);
    expect(shouldRenderPageNumber({ ...footer, showOnFirstPage: true }, 0)).toBe(true);
  });
});
