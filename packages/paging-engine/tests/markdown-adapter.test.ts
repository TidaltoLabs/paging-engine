import MarkdownIt from "markdown-it";
import { expect, it } from "vitest";
import { markdownItPaging, markdownPagingCss } from "../src/markdown/index.js";

it("仅将单张图片段落转成带安全图注的独立块", () => {
  const parser = new MarkdownIt({ html: false }).use(markdownItPaging);
  const result = parser.render("![一个 & 另一个](one.png)\n\n正文 ![行内](two.png) 和 `代码`。\n\n~~~ts\nhi\n~~~\n\n~~~\ntext\n~~~");
  expect(result).toMatch(/<figure class="md-document-image-block">.*<figcaption class="md-document-image-caption">一个 &amp; 另一个<\/figcaption><\/figure>/u);
  expect(result).toMatch(/<p class="md-inline-code-paragraph">正文 <img/u);
  expect(result).toContain('<pre class="md-fences" lang="ts">');
  expect(result).toContain('<pre class="md-fences"><code>text');
  expect(markdownPagingCss).toContain(".md-document-image-caption");
});

it("宿主改变 token 或移除渲染规则时仍可添加布局标记", () => {
  const parser = new MarkdownIt();
  delete parser.renderer.rules.image;
  delete parser.renderer.rules.fence;
  parser.use(markdownItPaging);
  parser.core.ruler.before("paging_tokens", "host_structure", (state) => {
    const Token = state.Token;
    const open = new Token("paragraph_open", "p", 1);
    const inline = new Token("inline", "", 0);
    const close = new Token("paragraph_close", "p", -1);
    const nonInline = new Token("html_block", "", 0);
    state.tokens.push(open, inline, close, open, nonInline, close, new Token("paragraph_open", "p", 1));
  });
  parser.core.ruler.after("paging_tokens", "remove_temporary_tokens", (state) => state.tokens.splice(-7));
  expect(parser.render("![标题](one.png)\n\n~~~\n语言未指定\n~~~")).toContain('class="md-document-image"');
  expect(parser.renderer.rules.image!([], 0, parser.options, {}, parser.renderer)).toBe("");
});
