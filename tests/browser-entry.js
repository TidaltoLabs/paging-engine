import MarkdownIt from "markdown-it";
import { PagedDocumentRuntime, ContentBlockRegistry, createPageConfig } from "../paging-engine/dist/index.js";
import { createImageContentBlock, markdownItPaging, markdownPagingCss } from "./dist/index.js";
import { createMermaidContentBlock, markdownItMermaid } from "../markdown-paging-mermaid/dist/index.js";
import { createEChartsContentBlock, markdownItECharts } from "../markdown-paging-echarts/dist/index.js";
import echartsCss from "@tidaltolabs/markdown-echarts/styles.css";

const registry = new ContentBlockRegistry();
registry.register(createImageContentBlock());
registry.register(createMermaidContentBlock());
registry.register(createEChartsContentBlock());

const markdown = new MarkdownIt({ html: false })
  .use(markdownItPaging)
  .use(markdownItMermaid)
  .use(markdownItECharts);

const runtime = new PagedDocumentRuntime(document.querySelector("main"), registry);

globalThis.paginate = ({ source, format = "markdown", blockConfiguration, target, className }) => {
  const article = document.createElement("article");
  if (className) article.className = className;
  article.innerHTML = format === "markdown" ? markdown.render(source) : source;
  const page = createPageConfig();
  page.paper.format = "A5";
  page.header.enabled = true;
  page.header.center = { enabled: true, content: "${title}" };
  return runtime.render(article, {
    page, metadata: { title: "分页验收" }, blockConfiguration, target,
    styles: markdownPagingCss + echartsCss + "\n[data-paging-document] { color: black; font: 14px sans-serif; }"
  });
};

globalThis.destroyPaging = () => runtime.destroy();
