import type MarkdownIt from "markdown-it";
import type Token from "markdown-it/lib/token.mjs";

export { createImageContentBlock } from "./image.js";
export { markdownPagingCss } from "./styles.js";

function getStandaloneImage(token: Token | undefined) {
  if (token?.type !== "inline") return undefined;
  const meaningful = (token.children ?? []).filter(
    (child) => child.type !== "text" || child.content.trim().length > 0
  );
  return meaningful.length === 1 && meaningful[0]?.type === "image"
    ? meaningful[0]
    : undefined;
}

/** 给 Markdown token 添加分页标记，保留宿主已注册的围栏与链接规则。 */
export function markdownItPaging(markdown: MarkdownIt) {
  markdown.core.ruler.after("inline", "paging_tokens", ({ tokens }) => {
    for (const [index, token] of tokens.entries()) {
      if (token.type === "paragraph_open") {
        const content = tokens[index + 1];
        const closing = tokens[index + 2];
        if (closing?.type !== "paragraph_close") continue;
        const image = getStandaloneImage(content);
        if (image) {
          image.meta = { ...image.meta, pagingCaption: true };
          token.tag = "figure";
          token.attrJoin("class", "md-document-image-block");
          closing.tag = "figure";
        } else if (content?.children?.some((child) => child.type === "code_inline")) {
          token.attrJoin("class", "md-inline-code-paragraph");
        }
      }
    }
  });
  const imageRule = markdown.renderer.rules.image;
  markdown.renderer.rules.image = (tokens, index, options, env, renderer) => {
    const token = tokens[index];
    if (!token) return "";
    token.attrJoin("class", "md-document-image");
    const image = imageRule?.(tokens, index, options, env, renderer) ??
      renderer.renderToken(tokens, index, options);
    return token.meta?.pagingCaption
      ? image + '<figcaption class="md-document-image-caption">' +
        markdown.utils.escapeHtml(token.content) + "</figcaption>"
      : image;
  };
  const fenceRule = markdown.renderer.rules.fence;
  markdown.renderer.rules.fence = (tokens, index, options, env, renderer) => {
    const html = fenceRule?.(tokens, index, options, env, renderer) ??
      renderer.renderToken(tokens, index, options);
    const language = tokens[index]?.info.trim().split(/\s+/u)[0]?.toLowerCase();
    const lang = language ? ' lang="' + markdown.utils.escapeHtml(language) + '"' : "";
    return html.replace(/^<pre>/u, '<pre class="md-fences"' + lang + ">");
  };
}
