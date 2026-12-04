import { getPaperDimensionsMm, type PageConfig, type PageDocument } from "./page-config.js";

export const documentBaseCss = `
:root {
  color-scheme: light;
  background: transparent;
}

* {
  box-sizing: border-box;
}

html,
body {
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: transparent;
}

img,
svg {
  max-width: 100%;
}

[data-paging-document] table {
  width: 100%;
  table-layout: auto;
}

[data-paging-document] table[data-stabilized-columns="true"] {
  table-layout: fixed !important;
}

[data-paging-document] th,
[data-paging-document] td {
  overflow-wrap: anywhere;
  word-break: break-word;
}

[data-paging-document] th code,
[data-paging-document] td code {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
}


`;

export const documentGeometryCss = `
html,
body,
[data-paging-output] {
  background: transparent !important;
}

[data-paging-document] [data-semantic-break-after="next-page"] {
  break-after: page !important;
  page-break-after: always !important;
}

/* 超宽表格压缩单元格横向内边距，见 paged-table-fit.ts；放在主题之后并加 !important 压过主题 */
[data-paging-document] table[data-paging-table-fit] th,
[data-paging-document] table[data-paging-table-fit] td {
  padding-left: 2px !important;
  padding-right: 2px !important;
}

[data-paging-document] {
  width: 100% !important;
  max-width: none !important;
  margin: 0 !important;
  padding: 0 !important;
}
`;

export const documentInteractionCss = `
:where([data-paging-document] a[href]) {
  color: var(--md-link-color, var(--md-accent, #0969da));
  text-decoration-line: underline;
  text-decoration-thickness: 0.08em;
  text-underline-offset: 0.16em;
  cursor: pointer;
}

:where([data-paging-document] a[href]:hover) {
  color: var(--md-link-hover-color, #0550ae);
}

:where([data-paging-document] a[href]:focus-visible) {
  border-radius: 2px;
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
`;

function cssString(value: string) {
  return JSON.stringify(value)
    .replace(/\u2028/g, "\\2028 ")
    .replace(/\u2029/g, "\\2029 ");
}

function resolveHeaderContent(
  template: string,
  payload: Pick<PageDocument, "fileName" | "metadata">
) {
  const values: Record<string, string> = {
    title: payload.metadata?.title ?? "",
    author: payload.metadata?.author ?? "",
    filename: payload.fileName ?? ""
  };

  return template.replace(
    /\$\{(title|author|filename)\}/g,
    (_, name: string) => values[name] ?? ""
  );
}

export function formatPageNumber(
  config: PageConfig["footer"],
  pageIndex: number,
  totalPages: number
) {
  const page = config.startFrom + pageIndex;

  if (config.format === "page") {
    return String(page);
  }
  if (config.format === "page-total") {
    return `${page} / ${totalPages}`;
  }
  if (config.format === "chinese-page-total") {
    return `第 ${page} 页 / 共 ${totalPages} 页`;
  }
  if (config.format === "dash-page") {
    return `- ${page} -`;
  }
  if (config.format === "official-page") {
    return `— ${page} —`;
  }

  return (config.template || "${page} / ${pages}")
    .replace(/\$\{page\}/g, String(page))
    .replace(/\$\{pages\}/g, String(totalPages));
}

function marginBox(
  position: "top" | "bottom",
  alignment: "left" | "center" | "right",
  content: string,
  options: {
    color: string;
    fontFamily: string;
    fontSize: string;
    height: string;
    pageMargin: string;
    showDivider: boolean;
  }
) {
  const border =
    options.showDivider && position === "top"
      ? "border-bottom: 0.2mm solid currentColor;"
      : options.showDivider
        ? "border-top: 0.2mm solid currentColor;"
        : "";
  const verticalAlignment = position === "top" ? "bottom" : "top";
  const verticalOffset =
    position === "top"
      ? `calc(${options.pageMargin} - ${options.height} - ${options.fontSize})`
      : `calc(${options.height} - ${options.fontSize})`;

  return `
  @${position}-${alignment} {
    content: ${content};
    height: ${options.height};
    color: ${options.color};
    font-family: ${options.fontFamily};
    font-size: ${options.fontSize};
    font-weight: 400;
    line-height: 1.25;
    text-align: ${alignment};
    vertical-align: ${verticalAlignment};
    transform: translateY(${verticalOffset});
    ${border}
  }`;
}

function buildHeaderCss(
  config: PageConfig,
  payload: Pick<PageDocument, "fileName" | "metadata">
) {
  if (!config.header.enabled) {
    return "";
  }

  const options = {
    color: config.header.color,
    fontFamily: config.header.fontFamily,
    fontSize: config.header.fontSize,
    height: config.header.height,
    pageMargin: config.paper.margins.top,
    showDivider: config.header.showDivider
  };

  return (["left", "center", "right"] as const)
    .map((alignment) => {
      const slot = config.header[alignment];
      const value = slot.enabled
        ? resolveHeaderContent(slot.content, payload)
        : "";
      return marginBox(
        "top",
        alignment,
        cssString(value),
        options
      );
    })
    .join("\n");
}

function buildFooterCss(config: PageConfig) {
  if (!config.footer.enabled) {
    return "";
  }

  const options = {
    color: config.footer.color,
    fontFamily: config.footer.fontFamily,
    fontSize: config.footer.fontSize,
    height: config.footer.height,
    pageMargin: config.paper.margins.bottom,
    showDivider: config.footer.showDivider
  };

  return (["left", "center", "right"] as const)
    .map((alignment) =>
      marginBox(
        "bottom",
        alignment,
        alignment === config.footer.alignment
          ? cssString("")
          : cssString(""),
        options
      )
    )
    .join("\n");
}

export function resolvePageNumberAlignment(
  config: PageConfig["footer"],
  pageIndex: number
): "left" | "center" | "right" {
  if (config.alignment !== "outer") {
    return config.alignment;
  }
  return pageIndex % 2 === 0 ? "right" : "left";
}

export function shouldRenderPageNumber(
  config: PageConfig["footer"],
  pageIndex: number
) {
  return config.showOnFirstPage || pageIndex !== 0;
}

export function buildPagedMediaCss(
  config: PageConfig,
  payload: Pick<PageDocument, "fileName" | "metadata">
) {
  const dimensions = getPaperDimensionsMm(
    config.paper.format,
    config.paper.orientation
  );

  return `
@page {
  size: ${dimensions.width}mm ${dimensions.height}mm;
  margin: ${config.paper.margins.top} ${config.paper.margins.right}
    ${config.paper.margins.bottom} ${config.paper.margins.left};
${buildHeaderCss(config, payload)}
${buildFooterCss(config)}
}

[data-paging-document] p,
[data-paging-document] li {
  orphans: 3;
  widows: 3;
}

[data-paging-document] > p.md-inline-code-paragraph {
  orphans: 1;
  widows: 1;
}

[data-paging-document] li {
  text-align-last: left;
}

[data-paging-document] h1,
[data-paging-document] h2,
[data-paging-document] h3,
[data-paging-document] h4,
[data-paging-document] h5,
[data-paging-document] h6 {
  break-after: avoid;
  break-inside: avoid;
}

[data-paging-document] thead {
  display: table-header-group;
}

[data-paging-document] tfoot {
  display: table-footer-group;
}

[data-paging-document] tr,
[data-paging-document] pre,
[data-paging-document] blockquote,
[data-paging-document] [data-content-block-extension] {
  break-inside: avoid;
}

[data-paging-document] .md-code-pagination-chunk {
  break-inside: avoid;
  page-break-inside: avoid;
}

[data-paging-document] .md-code-pagination-chunk > code {
  display: block;
}

[data-paging-document] .md-code-pagination-chunk:not(
  [data-code-pagination-position="first"]
):not([data-code-pagination-position="only"]) {
  margin-top: 0 !important;
  padding-top: 0 !important;
  border-top: 0 !important;
  border-top-left-radius: 0 !important;
  border-top-right-radius: 0 !important;
}

[data-paging-document] .md-code-pagination-chunk:not(
  [data-code-pagination-position="last"]
):not([data-code-pagination-position="only"]) {
  margin-bottom: 0 !important;
  padding-bottom: 0 !important;
  border-bottom: 0 !important;
  border-bottom-left-radius: 0 !important;
  border-bottom-right-radius: 0 !important;
}

[data-paging-document] .md-code-line-group {
  display: block;
}

[data-paging-document] .md-code-line {
  display: block;
  min-height: 1lh;
  white-space: inherit;
  overflow-wrap: inherit;
  word-break: inherit;
}

[data-paging-document] .md-code-line-indent {
  display: inline-block;
  white-space: pre;
}

[data-paging-document] table[data-empty-split-table="true"] {
  display: none;
}

[data-paging-document] img,
[data-paging-document] svg {
  break-inside: avoid;
  page-break-inside: avoid;
}

${
  config.print.pageBreakBeforeH1
    ? `[data-paging-document] h1:not(:first-child) {
  break-before: page;
}`
    : ""
}

.pagedjs_pages {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  width: max-content;
  min-width: 100%;
  margin: 0 auto;
  padding: 34px 0;
}

html[data-render-target="preview"] {
  height: 100%;
  overflow-x: hidden;
  overflow-y: hidden;
}

html[data-render-target="preview"] body {
  min-height: 100%;
  overflow: visible;
}

.pagedjs_page {
  flex: none;
  margin: 0 !important;
  background: #fff;
  box-shadow: 0 18px 48px rgb(37 49 43 / 16%);
}

html[data-render-target="pdf"],
html[data-render-target="pdf"] body {
  height: auto !important;
  min-height: 0 !important;
  overflow: visible !important;
  background: #fff !important;
  border: 0 !important;
  break-before: auto !important;
  break-after: auto !important;
  page-break-before: auto !important;
  page-break-after: auto !important;
}

html[data-render-target="pdf"] .pagedjs_pages {
  display: block;
  width: auto;
  min-width: 0;
  padding: 0;
}

html[data-render-target="pdf"] .pagedjs_page {
  box-shadow: none;
  break-after: page;
}
`;
}
