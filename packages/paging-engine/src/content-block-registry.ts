import type { MediaLayoutItem } from "./diagram-page-fit.js";

export const CONTENT_BLOCK_CONTRACT_VERSION = 1;

export type ContentBlockSource =
  | { kind: "fence"; language: string }
  | { kind: "image" };

export interface ContentBlockDiagnostic {
  extensionId: string;
  blockId: string;
  phase: "load" | "render";
  message: string;
}

export interface ContentBlockContext {
  target: "preview" | "pdf" | "continuous";
  width: number;
  height: number;
  signal: AbortSignal;
}

export interface ContentBlockRenderer {
  render(
    root: ParentNode,
    nodes: readonly HTMLElement[],
    configuration: unknown,
    context: ContentBlockContext
  ): Promise<void>;
  media?(
    node: HTMLElement,
    configuration: unknown,
    target: ContentBlockContext["target"]
  ): MediaLayoutItem | undefined;
}

export interface ContentBlockExtension {
  id: string;
  version: typeof CONTENT_BLOCK_CONTRACT_VERSION;
  source: ContentBlockSource;
  selector: string;
  pendingSelector?: string;
  phase?: "before-measurement" | "measurement";
  load(): Promise<ContentBlockRenderer>;
}

export interface ContentBlockRunOptions {
  configuration: Readonly<Record<string, unknown>>;
  target: ContentBlockContext["target"];
  width: number;
  height: number;
  signal?: AbortSignal | undefined;
  phase?: ContentBlockExtension["phase"];
}

const LOAD_TIMEOUT_MS = 10_000;
const BLOCK_TIMEOUT_MS = 10_000;
const MAX_RENDER_TIMEOUT_MS = 120_000;

function runBounded<T>(
  work: (signal: AbortSignal) => Promise<T>,
  message: string,
  timeoutMs: number,
  outerSignal?: AbortSignal
) {
  const timeoutController = new AbortController();
  const signal = outerSignal
    ? AbortSignal.any([outerSignal, timeoutController.signal])
    : timeoutController.signal;
  signal.throwIfAborted();
  let rejectOnAbort: () => void;
  const abort = new Promise<never>((_, reject) => {
    rejectOnAbort = () => reject(signal.reason);
    signal.addEventListener("abort", rejectOnAbort, { once: true });
  });
  const timer = setTimeout(() => {
    timeoutController.abort(new Error(message));
  }, timeoutMs);
  return Promise.race([Promise.resolve().then(() => {
    signal.throwIfAborted();
    return work(signal);
  }), abort]).finally(() => {
    clearTimeout(timer);
    signal.removeEventListener("abort", rejectOnAbort);
  });
}

function sourceKey(source: ContentBlockSource) {
  return source.kind === "image" ? "image" : `fence:${source.language}`;
}

export function showContentBlockError(
  node: HTMLElement,
  error: unknown,
  phase: ContentBlockDiagnostic["phase"] = "render"
) {
  // 分离旧节点，超时的扩展即使迟到也只能改动已丢弃的结果。
  const placeholder = node.cloneNode(false) as HTMLElement;
  recordContentBlockError(placeholder, error, phase);
  delete placeholder.dataset.mediaBackfillId;
  const extensionId = node.dataset.contentBlockExtension ?? "";
  placeholder.textContent = `${extensionId} 内容块渲染失败：${placeholder.dataset.contentBlockError}`;
  node.replaceWith(placeholder);
}

export function recordContentBlockError(
  node: HTMLElement,
  reason: unknown,
  phase: ContentBlockDiagnostic["phase"] = "render"
) {
  node.dataset.contentBlockError = reason instanceof Error ? reason.message : String(reason);
  node.dataset.contentBlockErrorPhase = phase;
}

/** 注册与加载按实例隔离，渲染配置按本次请求传递。 */
export class ContentBlockRegistry {
  private readonly extensions = new Map<string, ContentBlockExtension>();
  private readonly sources = new Set<string>();
  private readonly loaded = new Map<string, Promise<ContentBlockRenderer>>();

  get revision() {
    return this.extensions.size;
  }

  register(extension: ContentBlockExtension) {
    if (extension.version !== CONTENT_BLOCK_CONTRACT_VERSION) {
      throw new Error(`内容块扩展 ${extension.id} 的契约版本不兼容`);
    }
    const source = sourceKey(extension.source);
    if (this.extensions.has(extension.id) || this.sources.has(source)) {
      throw new Error(`内容块扩展 ${extension.id} 的 ID 或来源重复`);
    }
    this.extensions.set(extension.id, extension);
    this.sources.add(source);
  }

  hasBlocks(root: ParentNode) {
    return Array.from(this.extensions.values()).some(({ selector }) => root.querySelector(selector));
  }

  identify(root: ParentNode) {
    for (const extension of this.extensions.values()) {
      const nodes = root.querySelectorAll<HTMLElement>(extension.selector);
      for (const [index, node] of Array.from(nodes).entries()) {
        node.dataset.contentBlockExtension ??= extension.id;
        node.dataset.contentBlockId ??= `${extension.id}-${index + 1}`;
      }
    }
  }

  private load(extension: ContentBlockExtension) {
    let pending = this.loaded.get(extension.id);
    if (!pending) {
      pending = runBounded(
        () => extension.load(),
        `内容块扩展 ${extension.id} 加载超时`,
        LOAD_TIMEOUT_MS
      );
      this.loaded.set(extension.id, pending);
      void pending.catch(() => this.loaded.delete(extension.id));
    }
    return pending;
  }

  async render(root: ParentNode, options: ContentBlockRunOptions) {
    this.identify(root);
    const timings = new Map<string, number>();
    for (const extension of this.extensions.values()) {
      if (options.signal?.aborted) {
        break;
      }
      if (options.phase && options.phase !== (extension.phase ?? "measurement")) {
        continue;
      }
      const nodes = Array.from(root.querySelectorAll<HTMLElement>(
        extension.pendingSelector ?? extension.selector
      )).filter((node) => node.dataset.contentBlockExtension === extension.id &&
        !node.hasAttribute("data-content-block-error"));
      if (nodes.length === 0) {
        continue;
      }
      const started = performance.now();
      let phase: ContentBlockDiagnostic["phase"] = "load";
      try {
        const renderer = await runBounded(
          () => this.load(extension),
          `内容块扩展 ${extension.id} 加载超时`,
          LOAD_TIMEOUT_MS,
          options.signal
        );
        phase = "render";
        await runBounded(
          (signal) => renderer.render(root, nodes, options.configuration[extension.id], {
            target: options.target,
            width: options.width,
            height: options.height,
            signal
          }),
          `内容块扩展 ${extension.id} 渲染超时`,
          Math.min(MAX_RENDER_TIMEOUT_MS, nodes.length * BLOCK_TIMEOUT_MS),
          options.signal
        );
      } catch (error) {
        if (!options.signal?.aborted) {
          for (const node of nodes) {
            if (phase === "load" || node.matches(extension.pendingSelector ?? extension.selector)) {
              showContentBlockError(node, error, phase);
            }
          }
        }
      }
      timings.set(extension.id, performance.now() - started);
    }
    return timings;
  }

  async collectMedia(root: ParentNode, options: ContentBlockRunOptions) {
    const media: Array<{ extensionId: string; node: HTMLElement; item: MediaLayoutItem }> = [];
    for (const node of root.querySelectorAll<HTMLElement>("[data-content-block-extension]")) {
      if (options.signal?.aborted) {
        break;
      }
      const extensionId = node.dataset.contentBlockExtension!;
      const loaded = this.loaded.get(extensionId);
      if (!loaded || node.hasAttribute("data-content-block-error")) {
        continue;
      }
      try {
        const renderer = await loaded;
        const item = renderer.media?.(node, options.configuration[extensionId], options.target);
        if (item) {
          media.push({ extensionId, node, item });
        }
      } catch (error) {
        showContentBlockError(node, error);
      }
    }
    return media;
  }
}

export function collectContentBlockDiagnostics(root: ParentNode): ContentBlockDiagnostic[] {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-content-block-error]"), (node) => ({
    extensionId: node.dataset.contentBlockExtension!,
    blockId: node.dataset.contentBlockId!,
    phase: node.dataset.contentBlockErrorPhase === "load" ? "load" : "render",
    message: node.dataset.contentBlockError!
  }));
}
