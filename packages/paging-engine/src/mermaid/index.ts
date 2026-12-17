import { normalizeMermaidCode } from "@tidaltolabs/markdown-mermaid";
import type MarkdownIt from "markdown-it";
import { CONTENT_BLOCK_CONTRACT_VERSION, recordContentBlockError, type ContentBlockExtension, type MediaVisual } from "../content-blocks.js";
import { createMermaidSiteConfig, resolveMermaidOptions } from "./config.js";
import { replaceMermaidSvgWithImage } from "./static-image.js";

export { type MermaidOptions } from "./config.js";

export function markdownItMermaid(markdown: MarkdownIt) {
  const fence = markdown.renderer.rules.fence;
  markdown.renderer.rules.fence = (tokens, index, options, env, renderer) => {
    const token = tokens[index];
    if (token?.info.trim().split(/\s+/u)[0]?.toLowerCase() === "mermaid") {
      return '<div class="mermaid" data-mermaid-pending="true">' +
        markdown.utils.escapeHtml(token.content) + "</div>\n";
    }
    return fence?.(tokens, index, options, env, renderer) ??
      renderer.renderToken(tokens, index, options);
  };
}

type MermaidLibrary = Pick<
  (typeof import("mermaid"))["default"],
  "initialize" | "registerLayoutLoaders" | "render"
>;
const mermaidQueues = new WeakMap<MermaidLibrary, Promise<void>>();
const registeredMermaidLayouts = new WeakSet<MermaidLibrary>();
let mermaidSequence = 0;

async function loadMermaidWithLayouts() {
  // 站点默认用 Dagre 时，图表的 front matter 仍能选择 ELK。
  const [{ default: mermaid }, { default: layouts }] = await Promise.all([
    import("mermaid"),
    import("@mermaid-js/layout-elk")
  ]);
  if (!registeredMermaidLayouts.has(mermaid)) {
    mermaid.registerLayoutLoaders(layouts);
    registeredMermaidLayouts.add(mermaid);
  }
  return mermaid;
}

function runMermaidBatch(mermaid: MermaidLibrary, render: () => Promise<void>) {
  // initialize 作用于整个 Mermaid 模块。同一模块的配置与出图作为一个批次排队。
  const previous = mermaidQueues.get(mermaid) ?? Promise.resolve();
  const current = previous.then(render);
  mermaidQueues.set(mermaid, current.catch(() => undefined));
  return current;
}

export function createMermaidContentBlock(
  loadMermaid: () => Promise<MermaidLibrary> = loadMermaidWithLayouts
): ContentBlockExtension {
  return {
    id: "mermaid",
    version: CONTENT_BLOCK_CONTRACT_VERSION,
    source: { kind: "fence", language: "mermaid" },
    selector: ".mermaid:not(.mermaid-error)",
    pendingSelector: ".mermaid[data-mermaid-pending]",
    // 保持既有的字体测量环境。分页 CSS 挂载后只适配已完成的图形。
    phase: "before-measurement",
    async load() {
      const mermaid = await loadMermaid();
      return {
        render(_root, nodes, configuration, { signal }) {
          const config = resolveMermaidOptions(configuration);
          return runMermaidBatch(mermaid, async () => {
            signal.throwIfAborted();
            mermaid.initialize(createMermaidSiteConfig(config));
            for (const [index, node] of nodes.entries()) {
              signal.throwIfAborted();
              try {
                const { code } = normalizeMermaidCode(node.textContent!);
                const result = await mermaid.render(`mermaid-paged-document-${++mermaidSequence}`, code);
                signal.throwIfAborted();
                node.innerHTML = result.svg;
                result.bindFunctions?.(node);
              } catch (error) {
                signal.throwIfAborted();
                recordContentBlockError(node, error);
                node.classList.add("mermaid-error");
                node.textContent = `Mermaid 图表 ${index + 1} 渲染失败：${node.dataset.contentBlockError}`;
              }
              node.removeAttribute("data-mermaid-pending");
            }
          });
        },
        media(node, configuration, target) {
          const visual = node.querySelector<MediaVisual>("svg, img.mermaid-svg-image");
          if (!visual) {
            return undefined;
          }
          return {
            visual,
            container: node,
            finalize: target !== "continuous" &&
              configuration && typeof configuration === "object" &&
              "output" in configuration && configuration.output === "svg-image"
              ? () => replaceMermaidSvgWithImage(node)
              : undefined
          };
        }
      };
    }
  };
}
