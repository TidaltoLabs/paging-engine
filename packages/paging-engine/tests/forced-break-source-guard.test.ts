import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const directory = new URL("../src/", import.meta.url);
const knownWrites = {
  // 媒体块以测量高度触发 Paged.js 的自然分页，内联属性供浏览器兜底。
  "diagram-page-fit.ts": 6,
  // 封面铺满纸张时由 Paged.js 自然分页。
  "semantic-cover-fit.ts": 2,
  // Paged.js 完成后取消最后一页由 Chromium 处理的尾部分页。
  "paging-runtime.ts": 1
};

it("新增强制换页使用分页意图，避免内联样式被 Paged.js 忽略", () => {
  const writes = readdirSync(directory).filter(file => file.endsWith(".ts")).flatMap(file => {
    const content = readFileSync(new URL(file, directory), "utf8")
      .replace(/\/\*[\s\S]*?\*\//gu, "")
      .replace(/(^|[^:"'`])\/\/.*$/gmu, "$1");
    const count = [...content.matchAll(/setProperty\(\s*["'`](?:page-)?break-(?:before|after)["'`]/gu)].length;
    return count ? [[file, count]] : [];
  });
  expect(Object.fromEntries(writes)).toEqual(knownWrites);
});
