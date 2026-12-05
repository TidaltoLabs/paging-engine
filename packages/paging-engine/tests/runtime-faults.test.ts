// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContentBlockRegistry, CONTENT_BLOCK_CONTRACT_VERSION } from "../src/content-block-registry.js";
import { createPageConfig } from "../src/page-config.js";
import { PagedDocumentRuntime, protectFittableInlineCodeParagraphs, removeInheritedPagedSplitJustification } from "../src/paging-runtime.js";
import type { MediaBackfillCandidate } from "../src/media-page-backfill.js";
import * as backfill from "../src/media-page-backfill.js";
import * as invariants from "../src/paged-pagination-invariants.js";

const hooks = vi.hoisted(() => ({
  full: vi.fn(), resumed: vi.fn(), afterParsed: vi.fn(),
  removed: vi.fn(), destroyed: vi.fn(), polisherDestroyed: vi.fn()
}));

vi.mock("pagedjs", () => {
  class Previewer {
    mount!: HTMLElement;
    chunker = {
      source: document.createDocumentFragment(),
      pages: [] as { element: HTMLElement; startToken: { node: Node } }[],
      total: 1,
      pagesArea: document.createElement("div"),
      rendered: false,
      destroy: hooks.destroyed,
      removePages: hooks.removed,
      async loadFonts() {},
      hooks: { afterParsed: { trigger: hooks.afterParsed }, afterRendered: { async trigger() {} } },
      render: async () => {
        const result = await hooks.resumed();
        this.paint();
        return result ?? { done: true };
      }
    };
    polisher = { destroy: hooks.polisherDestroyed };

    paint() {
      const page = document.createElement("div");
      page.className = "pagedjs_page";
      page.append(this.chunker.source.cloneNode(true));
      this.chunker.pages = [{ element: page, startToken: { node: page } }];
      this.mount.replaceChildren(page);
    }

    async preview(content: DocumentFragment, _styles: unknown, mount: HTMLElement) {
      this.mount = mount;
      this.chunker.source = content.cloneNode(true) as DocumentFragment;
      for (const [index, node] of Array.from(this.chunker.source.querySelector("article")!.children).entries()) {
        node.setAttribute("data-ref", `fixture-${index}`);
      }
      this.paint();
      await hooks.full(this.chunker.source);
      return { total: this.chunker.total };
    }
  }
  return { Previewer, Handler: class {}, registerHandlers: vi.fn() };
});

function article(html: string) {
  const node = document.createElement("article");
  node.innerHTML = html;
  return node;
}

describe("分页运行时故障恢复", () => {
  let root: HTMLElement;
  let runtime: PagedDocumentRuntime;
  let registry: ContentBlockRegistry;

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { ready: Promise.resolve() }
    });
    root = document.createElement("main");
    document.body.append(root);
    registry = new ContentBlockRegistry();
    runtime = new PagedDocumentRuntime(root, registry);
  });

  afterEach(async () => {
    await runtime.destroy();
    root.remove();
    vi.restoreAllMocks();
  });

  it("拒绝纸张和页饰配置错误，失败后仍可复用运行时", async () => {
    const width = createPageConfig();
    width.paper.margins.right = "210mm";
    await expect(runtime.render(article("<p>正文</p>"), { page: width })).rejects.toThrow("页边距之和");
    const height = createPageConfig();
    height.paper.margins.bottom = "297mm";
    await expect(runtime.render(article("<p>正文</p>"), { page: height })).rejects.toThrow("页边距之和");
    const color = createPageConfig();
    color.header.color = "red; content: ''";
    await expect(runtime.render(article("<p>正文</p>"), { page: color })).rejects.toThrow("页饰字体或颜色无效");
    const font = createPageConfig();
    font.footer.fontFamily = "url(data:,x)";
    await expect(runtime.render(article("<p>正文</p>"), { page: font })).rejects.toThrow("页饰字体或颜色无效");
    const number = createPageConfig();
    number.footer.startFrom = 0;
    await expect(runtime.render(article("<p>正文</p>"), { page: number })).rejects.toThrow("起始页码");
    number.footer.startFrom = 1.5;
    await expect(runtime.render(article("<p>正文</p>"), { page: number })).rejects.toThrow("起始页码");
    await expect(runtime.render(article("<p>可恢复</p>"))).resolves.toMatchObject({ pageCount: 1 });
  });

  it("旧请求中止后不发布过期页面，复用失败时回退全量分页", async () => {
    const source = article("<p>前言</p><p>正文</p>");
    const canceled = runtime.render(source, { signal: AbortSignal.abort() });
    const first = runtime.render(source);
    await expect(canceled).resolves.toBeUndefined();
    await expect(first).resolves.toMatchObject({ pageCount: 1 });
    source.lastElementChild!.textContent = "替换正文";
    hooks.resumed.mockResolvedValueOnce({ canceled: true });
    await expect(runtime.render(source)).resolves.toMatchObject({ pageCount: 1 });
    expect(hooks.removed).toHaveBeenCalledWith(0);
    expect(hooks.afterParsed).toHaveBeenCalledOnce();
    expect(hooks.full).toHaveBeenCalledTimes(2);
    expect(root.textContent).toContain("替换正文");
  });

  it("公布分页前响应渲染取消并释放资源", async () => {
    const cancellation = new AbortController();
    hooks.full.mockImplementationOnce(() => cancellation.abort());
    await expect(runtime.render(article("<p>取消</p>"), { signal: cancellation.signal })).resolves.toBeUndefined();
    expect(root.childNodes).toHaveLength(0);
    expect(hooks.destroyed).toHaveBeenCalledOnce();
    expect(hooks.polisherDestroyed).toHaveBeenCalledOnce();
  });

  it("在字体就绪和分页异常发生时丢弃已取消的请求", async () => {
    const loading = new AbortController();
    Object.defineProperty(document.fonts, "ready", {
      get() { loading.abort(); return Promise.resolve(); }
    });
    await expect(runtime.render(article("<p>等待字体</p>"), { signal: loading.signal })).resolves.toBeUndefined();
    expect(hooks.full).not.toHaveBeenCalled();
    Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() } });

    const cancellation = new AbortController();
    hooks.full.mockImplementationOnce(() => {
      cancellation.abort();
      throw new Error("分页已取消");
    });
    await expect(runtime.render(article("<p>中断后报错</p>"), { signal: cancellation.signal })).resolves.toBeUndefined();
    expect(root.childNodes).toHaveLength(0);
  });

  it("初始图表渲染时取消会在进入浏览器布局前完成", async () => {
    const cancellation = new AbortController();
    registry.register({
      id: "diagram", version: CONTENT_BLOCK_CONTRACT_VERSION,
      source: { kind: "fence", language: "diagram" }, selector: "figure",
      phase: "before-measurement",
      async load() { return { async render() { cancellation.abort(); } }; }
    });
    await expect(runtime.render(article("<figure>取消</figure>"), { signal: cancellation.signal })).resolves.toBeUndefined();
    expect(hooks.full).not.toHaveBeenCalled();
  });

  it("媒体转换故障保留具体块诊断，布局阶段中止后移除测量节点", async () => {
    registry.register({
      id: "image", version: CONTENT_BLOCK_CONTRACT_VERSION, source: { kind: "image" },
      selector: "figure",
      async load() {
        return {
          async render() {},
          media(node) {
            return {
              visual: document.createElement("img"),
              container: node,
              finalize() { throw new Error("转换失败"); }
            };
          }
        };
      }
    });
    const result = await runtime.render(article("<figure>图</figure>"));
    expect(result!.contentBlockDiagnostics).toMatchObject([
      { extensionId: "image", phase: "render", message: "转换失败" }
    ]);
    const cancellation = new AbortController();
    vi.spyOn(registry, "collectMedia").mockImplementationOnce(async () => {
      cancellation.abort();
      return [];
    });
    await expect(runtime.render(article("<figure>取消</figure>"), { signal: cancellation.signal })).resolves.toBeUndefined();
    expect(document.querySelector("[data-paged-measurement-host]")).toBeNull();
  });

  it("回填后重新分页，内容守恒违规时拒绝输出", async () => {
    const candidate = { id: "a", scale: 0.9 } as MediaBackfillCandidate;
    vi.spyOn(backfill, "findMediaBackfillCandidates")
      .mockReturnValueOnce([candidate])
      .mockReturnValueOnce([{ id: "b", scale: 0.92 }])
      .mockReturnValue([]);
    const apply = vi.spyOn(backfill, "applyMediaBackfillCandidates").mockReturnValue(1);
    const source = article('<figure data-media-backfill-id="a">媒体</figure><figure data-media-backfill-id="b">媒体二</figure>');
    await expect(runtime.render(source)).resolves.toMatchObject({ pageCount: 1 });
    expect(apply).toHaveBeenCalledTimes(2);
    expect(hooks.full).toHaveBeenCalledTimes(3);

    vi.spyOn(invariants, "enforcePaginationInvariants").mockResolvedValueOnce({
      attempts: 1, repaired: {},
      unresolved: [{ id: "test", title: "内容守恒失败", severity: "error", violations: ["缺少正文"] }]
    });
    await expect(runtime.render(article("<p>内容守恒</p>"), { target: "pdf" })).rejects.toThrow("内容守恒失败");
    expect(root.childNodes).toHaveLength(0);
  });

  it("测量用途可保留源表格列宽，并继续处理收不到完整表格行的文档", async () => {
    const wantedCss = ".measurement-only { color: red; }";
    const media = vi.spyOn(registry, "collectMedia").mockImplementationOnce(async () => {
      const css = document.querySelector("style[data-paged-measurement-style]")?.textContent;
      expect(css).toContain(wantedCss);
      expect(css).toContain("#document table");
      expect(css).toContain("#output {");
      expect(css).toContain(".extra { visibility: visible; }");
      return [];
    });
    vi.spyOn(invariants, "enforcePaginationInvariants").mockResolvedValueOnce({
      attempts: 1, repaired: {},
      unresolved: [{ id: "test", title: "内容守恒失败", severity: "error", violations: ["缺少正文"] }]
    });
    await expect(runtime.render(article("<table><tbody><tr><td>内容</td></tr></tbody></table>"), {
      fitTablesToPageWidth: false, allowIncompleteTableGeometry: true, measurementStyles: wantedCss,
      documentSelector: "#document", outputSelector: "#output",
      baseStyles: ".extra { visibility: visible; }"
    })).resolves.toMatchObject({ pageCount: 1 });
    expect(media).toHaveBeenCalledOnce();
  });

  it("在回填开始前取消全量和增量渲染时都不公布新页面", async () => {
    const source = article('<p>前言</p><figure data-media-backfill-id="a">媒体</figure><p>末尾</p>');
    const full = new AbortController();
    const find = vi.spyOn(backfill, "findMediaBackfillCandidates").mockImplementationOnce(() => {
      full.abort();
      return [{ id: "a", scale: 0.95 }];
    });
    await expect(runtime.render(source, { signal: full.signal })).resolves.toBeUndefined();
    await runtime.render(source);
    source.lastElementChild!.textContent = "新尾部";
    const incremental = new AbortController();
    find.mockImplementationOnce(() => {
      incremental.abort();
      return [{ id: "a", scale: 0.95 }];
    });
    await expect(runtime.render(source, { signal: incremental.signal })).resolves.toBeUndefined();
    expect(root.childNodes).toHaveLength(0);
  });

  it("增量准备时缓存正文消失会从稳定的源文档恢复", async () => {
    let cached!: DocumentFragment;
    hooks.full.mockImplementationOnce((source) => { cached = source; });
    const source = article("<p>开头</p><p>原正文</p>");
    await runtime.render(source);
    source.lastElementChild!.textContent = "变化";
    vi.spyOn(registry, "render").mockImplementationOnce(async () => {
      cached.replaceChildren();
      return new Map();
    });
    await expect(runtime.render(source)).resolves.toMatchObject({ pageCount: 1 });
    expect(hooks.resumed).not.toHaveBeenCalled();
    expect(hooks.full).toHaveBeenCalledTimes(2);
    expect(root.textContent).toContain("变化");
  });

  it("增量分页完成后回填媒体，忽略已处理和未找到的候选", async () => {
    const source = article(
      '<p>前言</p><figure data-media-backfill-id="a">甲</figure>' +
      '<figure data-media-backfill-id="b" data-media-backfilled="true">乙</figure>' +
      '<figure data-media-backfill-id="c">丙</figure><p>末尾</p>'
    );
    await runtime.render(source);
    source.lastElementChild!.textContent = "末尾更新";
    const candidates = vi.spyOn(backfill, "findMediaBackfillCandidates")
      .mockReturnValue([{ id: "a", scale: 0.95 }, { id: "b", scale: 0.93 }]);
    const apply = vi.spyOn(backfill, "applyMediaBackfillCandidates").mockReturnValue(1);
    await expect(runtime.render(source)).resolves.toMatchObject({ pageCount: 1 });
    expect(hooks.resumed).toHaveBeenCalledTimes(2);
    expect(candidates).toHaveBeenCalledTimes(2);
    expect(apply.mock.calls[0]?.[1]).toEqual([{ id: "a", scale: 0.95 }]);
    expect(root.textContent).toContain("末尾更新");
  });

  it("浏览器布局中的媒体若已消失则保持正文，忽略无效回填", async () => {
    const source = article('<figure data-media-backfill-id="a">媒体</figure><p>尾部</p>');
    vi.spyOn(backfill, "findMediaBackfillCandidates").mockReturnValue([{ id: "a", scale: 0.95 }]);
    const apply = vi.spyOn(backfill, "applyMediaBackfillCandidates").mockReturnValue(0);
    await runtime.render(source);
    expect(hooks.full).toHaveBeenCalledOnce();
    source.lastElementChild!.textContent = "新尾部";
    hooks.resumed.mockImplementationOnce(() => {
      apply.mockReturnValue(0);
    });
    await expect(runtime.render(source)).resolves.toMatchObject({ pageCount: 1 });
    expect(hooks.resumed).toHaveBeenCalledOnce();
    expect(apply).toHaveBeenCalledTimes(2);
  });
});

it("只保护可完整容纳的行内代码段，去掉分割块父级继承的对齐", () => {
  const root = document.createElement("main");
  root.innerHTML = '<article data-paging-document><p class="md-inline-code-paragraph">可容纳</p>' +
    '<p class="md-inline-code-paragraph">太长</p></article>' +
    '<div data-align-last-split-element="justify"><span>行内</span></div>' +
    '<div data-align-last-split-element="justify"><p>块</p></div>';
  for (const [index, node] of Array.from(root.querySelectorAll(".md-inline-code-paragraph")).entries()) {
    vi.spyOn(node, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, index ? 490 : 25));
  }
  expect(protectFittableInlineCodeParagraphs(root, 0)).toBe(0);
  expect(protectFittableInlineCodeParagraphs(root, 420)).toBe(1);
  expect(removeInheritedPagedSplitJustification(root)).toBe(1);
  expect(root.querySelectorAll("[data-align-last-split-element]")).toHaveLength(1);
});
