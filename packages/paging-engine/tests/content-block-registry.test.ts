// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  collectContentBlockDiagnostics,
  ContentBlockRegistry,
  showContentBlockError,
  type ContentBlockExtension,
  type ContentBlockRenderer,
  type ContentBlockRunOptions
} from "../src/content-block-registry.js";

const options: ContentBlockRunOptions = {
  target: "preview",
  width: 720,
  height: 960,
  configuration: { sample: { color: "blue" } }
};

function extension(load: ContentBlockExtension["load"]): ContentBlockExtension {
  return {
    id: "sample",
    version: 1,
    source: { kind: "fence", language: "sample" },
    selector: ".sample",
    load
  };
}

function createRoot(html: string) {
  const root = document.createElement("section");
  root.innerHTML = html;
  return root;
}

afterEach(() => vi.useRealTimers());

describe("内容块扩展注册", () => {
  it("未加载、未产出媒体和已取消的注册项不进入布局", async () => {
    const registry = new ContentBlockRegistry();
    const load = vi.fn(async () => ({ async render() {}, media() { return undefined; } }));
    registry.register(extension(load));
    const root = createRoot("<div class='sample'></div>");
    registry.identify(root);
    await expect(registry.collectMedia(root, options)).resolves.toEqual([]);
    const canceled = { ...options, signal: AbortSignal.abort() };
    await expect(registry.render(root, canceled)).resolves.toEqual(new Map());
    await expect(registry.collectMedia(root, canceled)).resolves.toEqual([]);
    expect(load).not.toHaveBeenCalled();
    await registry.render(root, options);
    await expect(registry.collectMedia(root, options)).resolves.toEqual([]);
  });

  it("同批次已完成的块不因后一块失败而被替换", async () => {
    const registry = new ContentBlockRegistry();
    registry.register({ ...extension(async () => ({
      async render(_root, nodes) {
        nodes[0]!.removeAttribute("data-pending");
        throw new Error("第二块失败");
      }
    })), pendingSelector: "[data-pending]" });
    const root = createRoot("<div class='sample' data-pending>完成</div><div class='sample' data-pending>失败</div>");
    await registry.render(root, options);
    await expect(registry.collectMedia(root, options)).resolves.toEqual([]);
    expect(root.firstElementChild?.textContent).toBe("完成");
    expect(collectContentBlockDiagnostics(root)).toHaveLength(1);
    const unknown = createRoot("<div>未知块</div>");
    showContentBlockError(unknown.firstElementChild as HTMLElement, "无法呈现");
    expect(unknown.textContent).toContain("无法呈现");
  });

  it("媒体测量出错时保留块名与诊断", async () => {
    const registry = new ContentBlockRegistry();
    registry.register(extension(async () => ({
      async render() {},
      media() { throw new Error("媒体不可测量"); }
    })));
    const root = createRoot("<div class='sample'>图表</div>");
    await registry.render(root, options);
    await expect(registry.collectMedia(root, options)).resolves.toEqual([]);
    expect(collectContentBlockDiagnostics(root)).toMatchObject([
      { extensionId: "sample", message: "媒体不可测量", phase: "render" }
    ]);
  });
  it("只在有匹配内容时加载，共享一次加载并按请求传递配置", async () => {
    const registry = new ContentBlockRegistry();
    const render = vi.fn<ContentBlockRenderer["render"]>(async () => {});
    const load = vi.fn(async () => ({ render }));
    registry.register(extension(load));

    await registry.render(createRoot("<img alt='普通图片'>"), options);
    expect(load).not.toHaveBeenCalled();

    const first = createRoot("<div class='sample'>第一张图</div>");
    const second = createRoot("<div class='sample'>第二张图</div>");
    await Promise.all([
      registry.render(first, options),
      registry.render(second, { ...options, configuration: { sample: { color: "red" } } })
    ]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(render.mock.calls.map((call) => call[2])).toEqual([
      { color: "blue" }, { color: "red" }
    ]);
    expect(render.mock.calls[0]?.[3]).toMatchObject({ target: "preview", width: 720, height: 960 });
  });

  it("拒绝重复的语言映射和不兼容的契约版本", () => {
    const registry = new ContentBlockRegistry();
    const sample = extension(async () => ({ async render() {} }));
    registry.register(sample);
    expect(() => registry.register({ ...sample, id: "other" })).toThrow("来源重复");
    expect(() => registry.register({ ...sample, version: 0 as 1 })).toThrow("版本不兼容");
  });

  it("允许扩展声明准备阶段，测量阶段复用其已渲染结果", async () => {
    const registry = new ContentBlockRegistry();
    const render = vi.fn<ContentBlockRenderer["render"]>(async () => {});
    const load = vi.fn(async () => ({ render }));
    registry.register({ ...extension(load), phase: "before-measurement" });
    const root = createRoot("<div class='sample'></div>");

    await registry.render(root, { ...options, phase: "before-measurement" });
    await registry.render(root, { ...options, phase: "measurement" });
    expect(load).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it("记录局部加载错误，下一次渲染可以重新加载", async () => {
    const registry = new ContentBlockRegistry();
    const load = vi.fn<ContentBlockExtension["load"]>()
      .mockRejectedValueOnce(new Error("暂时无法加载"))
      .mockResolvedValue({ async render() {} });
    registry.register(extension(load));
    const failed = createRoot("<div class='sample'></div><p>正文</p>");
    await registry.render(failed, options);
    expect(failed.querySelector("p")?.textContent).toBe("正文");
    expect(collectContentBlockDiagnostics(failed)).toEqual([{
      extensionId: "sample", blockId: "sample-1", phase: "load", message: "暂时无法加载"
    }]);
    const retry = createRoot("<div class='sample'></div>");
    await registry.render(retry, options);
    expect(load).toHaveBeenCalledTimes(2);
    expect(collectContentBlockDiagnostics(retry)).toEqual([]);
  });

  it("超时后丢弃渲染节点，迟到的扩展无法覆盖占位", async () => {
    vi.useFakeTimers();
    const registry = new ContentBlockRegistry();
    let finish: (() => void) | undefined;
    registry.register(extension(async () => ({
      render(_root, [node]) {
        return new Promise<void>((resolve) => {
          finish = () => {
            node!.textContent = "迟到的图形";
            resolve();
          };
        });
      }
    })));
    const root = createRoot("<div class='sample'></div>");
    const render = registry.render(root, options);
    await vi.advanceTimersByTimeAsync(10_000);
    await render;
    finish?.();
    expect(root.textContent).toContain("渲染超时");
    expect(collectContentBlockDiagnostics(root)[0]).toMatchObject({ phase: "render" });
  });

  it("中止当前渲染并及时把取消信号交给扩展", async () => {
    const registry = new ContentBlockRegistry();
    const controller = new AbortController();
    let signal: AbortSignal | undefined;
    let started: () => void;
    const ready = new Promise<void>((resolve) => { started = resolve; });
    registry.register(extension(async () => ({
      render(_root, _nodes, _config, context) {
        signal = context.signal;
        started();
        return new Promise<void>((resolve) => {
          signal!.addEventListener("abort", () => resolve(), { once: true });
        });
      }
    })));
    const root = createRoot("<div class='sample'></div>");
    const render = registry.render(root, { ...options, signal: controller.signal });
    await ready;
    controller.abort();
    await render;
    expect(signal?.aborted).toBe(true);
    expect(collectContentBlockDiagnostics(root)).toEqual([]);
  });
});
