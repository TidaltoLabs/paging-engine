export const markdownPagingCss = `
/* KaTeX 的重音符等内联 SVG 是 position:absolute，参照物 .accent-body 的宽度按设计为 0，
   其尺寸完全由 KaTeX 自己的内联样式决定。上面的全局 max-width:100% 会把它们夹成 0 宽，
   重音符箭头因此消失，所以公式内部的 SVG 不受这条约束。 */
.katex svg {
  max-width: none;
}


[data-paging-document] pre.md-fences,
[data-paging-document] .md-code-pagination-chunk {
  min-width: 0;
  max-width: 100%;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
}

[data-paging-document] pre.md-fences > code,
[data-paging-document] .md-code-pagination-chunk > code {
  display: block;
  min-width: 0;
  max-width: 100%;
  padding: 0;
  padding-left: 8px;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  font-size: inherit;
  font-weight: inherit;
  line-height: inherit;
  white-space: inherit;
  overflow-wrap: inherit;
  word-break: inherit;
}

.md-document-image-block {
  break-inside: avoid;
  page-break-inside: avoid;
  text-align: center;
}

.md-document-image-block > .md-document-image {
  display: block;
  margin-inline: auto;
}

.md-document-image-caption {
  margin-top: 0.55em;
  color: #64748b;
  font-size: 0.875em;
  line-height: 1.5;
  text-align: center;
}


.mermaid {
  display: flex;
  justify-content: center;
  margin: 1.5em 0;
  overflow: visible;
}

.mermaid-error {
  display: block;
  padding: 0.85em 1em;
  border: 1px solid #dc2626;
  color: #991b1b;
  background: #fef2f2;
  white-space: pre-wrap;
}

.md-echarts {
  break-inside: avoid;
  page-break-inside: avoid;
}`;
