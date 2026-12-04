import MarkdownIt from "markdown-it";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ContentBlockRegistry,
  createPageConfig,
  PagedDocumentRuntime
} from "../../paging-engine/src/index.js";
import { createMermaidContentBlock, markdownItMermaid } from "../../markdown-paging-mermaid/src/index.js";
import { createEChartsContentBlock, markdownItECharts } from "../../markdown-paging-echarts/src/index.js";
import chartCss from "../../markdown-paging-echarts/tests/chart-css.js";
import { createImageContentBlock, markdownItPaging, markdownPagingCss } from "../src/index.js";

const parser = new MarkdownIt({ html: false })
  .use(markdownItPaging)
  .use(markdownItMermaid)
  .use(markdownItECharts);

const charts = [
  "~~~mermaid", "flowchart LR", "  A[输入] --> B[结果]", "~~~", "",
  "~~~echarts", "version: 1", "height: 48mm", "option:",
  "  xAxis: { type: category, data: [甲, 乙] }",
  "  yAxis: { type: value }",
  "  series:", "    - { type: bar, data: [5, 7] }", "~~~"
].join("\n");

function article(markup: string) {
  const node = document.createElement("article");
  node.innerHTML = markup;
  return node;
}

function imageUrl(height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 100;
  canvas.height = height;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#3877ba";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

describe("在 Chromium 中组合已公开的分页与扩展契约", () => {
  let mount: HTMLElement;
  let runtime: PagedDocumentRuntime;
  let page: ReturnType<typeof createPageConfig>;
  const styles = markdownPagingCss + chartCss +
    "[data-paging-document] {font: 14px sans-serif;} [data-semantic-region=cover] {height: 1100px;}";

  beforeEach(() => {
    mount = document.createElement("main");
    document.body.append(mount);
    const registry = new ContentBlockRegistry();
    registry.register(createImageContentBlock());
    registry.register(createMermaidContentBlock());
    registry.register(createEChartsContentBlock());
    runtime = new PagedDocumentRuntime(mount, registry);
    page = createPageConfig();
    page.paper.format = "A5";
    page.header.enabled = true;
    page.header.showDivider = true;
    page.header.center = { enabled: true, content: "${title} - ${author} - ${filename}" };
    page.footer.alignment = "outer";
    page.footer.showDivider = true;
  });

  afterEach(async () => {
    await runtime.destroy();
    mount.remove();
  });

  it("使用 Markdown 图表、普通图片与页饰，并按配置切换输出", async () => {
    const markdown = "## 图片\n\n![图注](" + imageUrl(1400) + ")\n\n" +
      "正文带 `代码` 和 ![行内图](" + imageUrl(10) + ")\n\n" + charts;
    const source = article(parser.render(markdown));
    expect(source.querySelector("p.md-inline-code-paragraph img")).toBeTruthy();
    const first = await runtime.render(source, {
      page, styles,
      metadata: { title: "验收", author: "用户", language: "zh-CN" },
      fileName: "测试.md",
      blockConfiguration: { mermaid: { layout: "dagre", theme: "forest" } }
    });
    expect(first!.contentBlockDiagnostics).toEqual([]);
    expect(mount.querySelectorAll("figure.md-document-image-block img")).toHaveLength(1);
    expect(mount.querySelector("figure.md-document-image-block img")?.getAttribute("data-page-height-fitted")).toBe("true");
    expect(mount.querySelector(".mermaid svg")).toBeTruthy();
    expect(mount.querySelector(".md-echarts img")?.getAttribute("src")).toMatch(/^data:image\/svg\+xml/u);

    const next = await runtime.render(source, {
      page, styles, target: "pdf",
      blockConfiguration: { mermaid: { layout: "elk", theme: "dark", output: "svg-image" }, echarts: { output: "png" } }
    });
    expect(next!.contentBlockDiagnostics).toEqual([]);
    expect(mount.querySelector(".mermaid img")?.getAttribute("src")).toMatch(/^data:image\/svg\+xml/u);
    expect(mount.querySelector(".md-echarts img")?.getAttribute("src")).toMatch(/^data:image\/png/u);
    expect(mount.querySelectorAll(".pagedjs_page")).toHaveLength(next!.pageCount);
  });

  it("跨页表格行守恒，封面跳过页码，正文可强制换页", async () => {
    const rows = Array.from({ length: 64 }, (_, index) => `<tr><td>Row ${index}</td></tr>`).join("");
    const source = article(
      '<section data-semantic-region="cover" data-semantic-break-after="next-page"><h1>封面</h1></section>' +
      '<h1>正文</h1><table><thead><tr><th>表头</th></tr></thead><tbody>' + rows + '</tbody></table><h1>附录</h1>'
    );
    page.print.pageBreakBeforeH1 = true;
    const result = await runtime.render(source, { page, styles, cover: { followingPageNumberStart: 3 } });
    expect(result!.pageCount).toBeGreaterThan(2);
    expect(mount.querySelectorAll(".pagedjs_page tbody tr")).toHaveLength(64);
    expect(mount.querySelector('[data-page-kind="cover"]')?.getAttribute("data-footer-visible")).toBe("false");
    expect(mount.querySelector('[data-page-kind="body-first"]')?.getAttribute("data-page-number")).toBe("3");
  });

  it("复用未变化的预览，尾部变化时可重新布局", async () => {
    const content = Array.from({ length: 19 }, (_, index) =>
      `<p style="height:75px">段落 ${index}</p>`
    ).join("");
    const source = article(content);
    const before = await runtime.render(source, { page, styles });
    expect(before!.pageCount).toBeGreaterThan(1);
    await expect(runtime.render(source, { page, styles })).resolves.toEqual(before);
    const appended = document.createElement("p");
    appended.textContent = "尾部有新段落";
    source.append(appended);
    await runtime.render(source, { page, styles });
    expect(mount.textContent).toContain("尾部有新段落");
  });
});
