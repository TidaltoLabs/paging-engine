import { CONTENT_BLOCK_CONTRACT_VERSION, recordContentBlockError, type ContentBlockExtension, type MediaVisual } from "@tidaltolabs/paging-engine/content-blocks";

export { markdownItECharts } from "@tidaltolabs/markdown-echarts";
export interface EChartsPagingOptions { output: "svg" | "png"; }

type EChartsLibrary = Pick<
  typeof import("@tidaltolabs/markdown-echarts/browser"),
  "renderEChartsBlock" | "freezeEChartsSvg"
>;
function resolveEChartsOptions(configuration: unknown) {
  configuration ??= { output: "svg" };
  if (!configuration || typeof configuration !== "object" ||
    !("output" in configuration) || (configuration.output !== "svg" && configuration.output !== "png")) {
    throw new Error("ECharts 输出格式必须为 SVG 或 PNG");
  }
  return configuration.output === "png" ? "png-image" : "inline-svg";
}

export function createEChartsContentBlock(
  loadECharts: () => Promise<EChartsLibrary> = () => import("@tidaltolabs/markdown-echarts/browser")
): ContentBlockExtension {
  return {
    id: "echarts",
    version: CONTENT_BLOCK_CONTRACT_VERSION,
    source: { kind: "fence", language: "echarts" },
    selector: ".md-echarts:not(.md-echarts-error)",
    pendingSelector: ".md-echarts[data-echarts-pending]",
    async load() {
      const { renderEChartsBlock, freezeEChartsSvg } = await loadECharts();
      return {
        async render(_root, nodes, configuration, { signal, target }) {
          const outputMode = resolveEChartsOptions(configuration);
          // 位图采样串行执行，避免多个宽图同时分配 Canvas。
          const concurrency = outputMode === "png-image" || target === "continuous" ? 1 : 2;
          const pending = nodes.values();
          async function renderNext() {
            for (const node of pending) {
              signal.throwIfAborted();
              const outcome = await renderEChartsBlock(node, { outputMode, signal, timeoutMs: 5_000 });
              if (!outcome.success) {
                recordContentBlockError(node, outcome.error ?? new Error("未知错误"));
              }
            }
          }
          await Promise.all(Array.from({ length: concurrency }, () => renderNext()));
        },
        media(node, _configuration, target) {
          const host = node.querySelector<HTMLElement>(".md-echarts-host");
          const visual = host?.querySelector<MediaVisual>("svg, img");
          if (!host || !visual) {
            return undefined;
          }
          return {
            visual,
            container: node,
            sizingElement: host,
            finalize: visual instanceof SVGSVGElement && target !== "continuous"
              ? () => {
                  const alt = host.getAttribute("aria-label") || "ECharts 图表";
                  const image = freezeEChartsSvg(host, visual, "svg-image", alt) as HTMLImageElement;
                  host.replaceChildren(image);
                  node.dataset.echartsRendered = "svg-image";
                  return image;
                }
              : undefined
          };
        }
      };
    }
  };
}
