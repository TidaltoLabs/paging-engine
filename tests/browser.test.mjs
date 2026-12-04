import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const adapterRequire = createRequire(new URL("../packages/markdown-paging-echarts/package.json", import.meta.url));
const chartStylePath = adapterRequire.resolve("@tidaltolabs/markdown-echarts/styles.css");
let server;
let browser;
let address;

before(async () => {
  const app = await build({
    stdin: {
      contents: await readFile(new URL("./browser-entry.js", import.meta.url), "utf8"),
      resolveDir: resolve(root, "packages/markdown-paging")
    },
    bundle: true,
    splitting: true,
    minify: true,
    format: "esm",
    outdir: resolve(root, "test-results/browser"),
    alias: { "@tidaltolabs/markdown-echarts/styles.css": chartStylePath },
    loader: { ".css": "text" },
    entryNames: "entry",
    chunkNames: "[name]-[hash]",
    write: false
  });
  const assets = new Map(app.outputFiles.map((file) => [file.path.split("/").at(-1), file.contents]));
  server = createServer((request, response) => {
    const path = request.url.slice(1);
    if (!path) {
      response.setHeader("content-type", "text/html; charset=utf-8");
      response.end('<!doctype html><meta charset="utf-8"><main></main><script type="module" src="/entry.js"></script>');
    } else if (assets.has(path)) {
      response.setHeader("content-type", "text/javascript");
      response.end(assets.get(path));
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  address = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
  await page.goto(address);
  return page;
}

function chartInput() {
  return [
    '### 流程图', '~~~mermaid', 'flowchart LR', '  A[输入] --> B[输出]', '~~~',
    '### 柱状图', '~~~echarts', 'version: 1', 'height: 48mm', 'option:',
    '  xAxis: { type: category, data: [甲, 乙] }',
    '  yAxis: { type: value }',
    '  series:', '    - { type: bar, data: [5, 7] }', '~~~'
  ].join("\n");
}

test("原生 HTML 分页，表格跨页且正文、行号与页码守恒", async () => {
  const page = await openPage();
  try {
    const rows = Array.from({ length: 70 }, (_, index) => '<tr><td data-row="' + index + '">Row ' + index + '</td></tr>').join("");
    const result = await page.evaluate((body) => globalThis.paginate({
      format: "html",
      target: "pdf",
      source: "<h1>独立 HTML</h1><table><thead><tr><th>表头</th></tr></thead><tbody>" +
        body + "</tbody></table>"
    }), rows);
    assert.ok(result.pageCount > 1);
    assert.equal(await page.locator(".pagedjs_page [data-row]").count(), 70);
    assert.equal(new Set(await page.locator(".pagedjs_page [data-row]").evaluateAll(nodes =>
      nodes.map(node => node.getAttribute("data-row")))).size, 70);
    assert.equal(await page.locator("[data-page-number-rendered]").count(), result.pageCount);
    assert.match(await page.locator(".pagedjs_page").first().innerText(), /独立 HTML/u);
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    assert.ok(pdf.subarray(0, 5).equals(Buffer.from("%PDF-")));
  } finally {
    await page.close();
  }
});

test("Markdown 图片按需加载，并与相邻标题和图注同页", async () => {
  const page = await openPage();
  try {
    const result = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 200;
      canvas.height = 1500;
      const input = "## 一级标题\n\n### 二级标题\n\n![图注](" + canvas.toDataURL() + ")\n\n结尾";
      return globalThis.paginate({ source: input });
    });
    assert.deepEqual(result.contentBlockDiagnostics, []);
    const images = page.locator(".pagedjs_page img[data-content-block-extension='image']");
    assert.equal(await images.count(), 1);
    assert.equal(await images.getAttribute("data-page-height-fitted"), "true");
    const imagePage = page.locator(".pagedjs_page").filter({
      has: page.locator("img[data-content-block-extension='image']")
    });
    assert.equal(await imagePage.locator("h2, h3, figcaption").count(), 3);
    assert.deepEqual(await page.evaluate(() => performance.getEntriesByType("resource")
      .map(entry => entry.name)
      .filter(path => /(?:mermaid\.core|mermaid-layout-elk\.core|browser)-/u.test(path))), []);
  } finally {
    await page.close();
  }
});

test("后提交的请求取代旧请求，根节点样式变化会重新分页", async () => {
  const page = await openPage();
  try {
    const results = await page.evaluate(async () => {
      const oldRequest = globalThis.paginate({ source: "# 旧请求" });
      const nextRequest = globalThis.paginate({ source: "# 新请求", className: "initial" });
      const [canceled, initial] = await Promise.all([oldRequest, nextRequest]);
      const next = await globalThis.paginate({ source: "# 新请求", className: "updated" });
      return { canceled: canceled === undefined, initial: initial.pageCount, updated: next.pageCount };
    });
    assert.deepEqual(results, { canceled: true, initial: 1, updated: 1 });
    assert.equal(await page.locator(".pagedjs_page article.updated h1").innerText(), "新请求");
    assert.equal(await page.locator(".pagedjs_page article.initial").count(), 0);
  } finally {
    await page.close();
  }
});

test("同一运行时按文档配置 Mermaid 和 ECharts，并保留 SVG 或 PNG 结果", async () => {
  const page = await openPage();
  try {
    const results = await page.evaluate(async (source) => {
      const results = [];
      for (const [theme, output] of [["forest", "svg"], ["dark", "png"]]) {
        const result = await globalThis.paginate({
          source, blockConfiguration: { mermaid: { theme }, echarts: { output } }
        });
        const flow = document.querySelector(".pagedjs_page .mermaid svg");
        const chart = document.querySelector(".pagedjs_page .md-echarts img");
        results.push({
          diagnostics: result.contentBlockDiagnostics,
          mermaid: flow?.outerHTML, chartSource: chart?.getAttribute("src")
        });
      }
      await globalThis.destroyPaging();
      return results;
    }, chartInput());
    assert.deepEqual(results.map(result => result.diagnostics), [[], []]);
    const [svg, png] = results;
    assert.ok(svg.mermaid.includes("输入") && png.mermaid.includes("输入"));
    assert.notEqual(svg.mermaid.match(/#[\da-f]{6}/iu)?.[0], png.mermaid.match(/#[\da-f]{6}/iu)?.[0]);
    assert.match(svg.chartSource, /^data:image\/svg\+xml/u);
    assert.match(png.chartSource, /^data:image\/png/u);
    assert.equal(await page.locator(".pagedjs_page").count(), 0);
  } finally {
    await page.close();
  }
});
