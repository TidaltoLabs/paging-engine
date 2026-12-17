// @vitest-environment happy-dom

import MarkdownIt from "markdown-it";
import { expect, it, vi } from "vitest";
import { createMermaidContentBlock, markdownItMermaid } from "../src/mermaid/index.js";

const fake = vi.hoisted(() => ({
  initialize: vi.fn(),
  registerLayoutLoaders: vi.fn(),
  render: vi.fn()
}));
vi.mock("mermaid", () => ({ default: fake }));
vi.mock("@mermaid-js/layout-elk", () => ({ default: [] }));

it("解析器保留普通围栏，转义 Mermaid 输入", () => {
  const parser = new MarkdownIt().use(markdownItMermaid);
  expect(parser.render("~~~txt\nabc\n~~~")).toContain('<pre><code class="language-txt">abc');
  expect(parser.render("~~~mermaid\nA < B\n~~~")).toContain("A &lt; B");
  const alternate = new MarkdownIt();
  delete alternate.renderer.rules.fence;
  alternate.use(markdownItMermaid);
  expect(typeof alternate.render("~~~\n文本\n~~~")).toBe("string");
});

it("重复加载只注册一次布局，拦截危险源码并保留失败诊断", async () => {
  const first = await createMermaidContentBlock().load();
  const second = await createMermaidContentBlock().load();
  expect(fake.registerLayoutLoaders).toHaveBeenCalledTimes(1);
  const unsafe = document.createElement("div");
  unsafe.textContent = "flowchart LR\n  click A javascript:alert(1)";
  const broken = document.createElement("div");
  broken.textContent = "flowchart LR\n  A-->B";
  const intact = document.createElement("div");
  intact.textContent = "flowchart LR\n  A[输入] --> B[输出]";
  const binding = vi.fn();
  fake.render.mockRejectedValueOnce("无效图表").mockResolvedValueOnce({ svg: "<svg/>", bindFunctions: binding });
  const context = { target: "preview", width: 300, height: 200, signal: new AbortController().signal } as const;
  await first.render(document, [unsafe, broken, intact], undefined, context);
  expect(unsafe.classList.contains("mermaid-error")).toBe(true);
  expect(broken.dataset.contentBlockError).toBe("无效图表");
  expect(broken.classList.contains("mermaid-error")).toBe(true);
  expect(binding).toHaveBeenCalledWith(intact);
  expect(fake.render).toHaveBeenLastCalledWith(
    expect.stringMatching(/^mermaid-paged-document-\d+$/u),
    'flowchart LR\n  A["输入"] --> B["输出"]'
  );
  expect(second.media!(broken, {}, "preview")).toBeUndefined();
  expect(second.media!(intact, { output: "svg-image" }, "continuous")?.finalize).toBeUndefined();
  expect(second.media!(intact, false, "preview")?.finalize).toBeUndefined();
  expect(second.media!(intact, undefined, "preview")?.finalize).toBeUndefined();

  const canceled = AbortSignal.abort(new Error("用户取消"));
  await expect(second.render(document, [intact], undefined, { ...context, signal: canceled })).rejects.toThrow("用户取消");
  fake.render.mockResolvedValueOnce({ svg: "<svg/>" });
  await expect(first.render(document, [intact], { theme: "dark" }, context)).resolves.toBeUndefined();
});
