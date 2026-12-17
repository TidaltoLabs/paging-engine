import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { packages, readManifests } from "./release-check.mjs";

const [directory] = process.argv.slice(2);
if (!directory) throw new Error("请指定 npm 压缩包所在的目录");
const consumer = mkdtempSync(join(tmpdir(), "paging-release-consumer-"));
const manifests = readManifests();
const dependencies = Object.fromEntries(packages.map((name, index) => {
  const { version } = manifests[index];
  return [`@tidaltolabs/${name}`, `file:${resolve(directory, `tidaltolabs-${name}-${version}.tgz`)}`];
}));

function run(program, args) {
  const result = spawnSync(program, args, { cwd: consumer, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${program} 执行失败（${result.status}）`);
}

try {
  writeFileSync(join(consumer, "package.json"), JSON.stringify({ private: true, type: "module", dependencies }), "utf8");
  run("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund"]);

  for (const { name, version } of manifests) {
    const installed = join(consumer, "node_modules", name);
    const manifest = JSON.parse(readFileSync(join(installed, "package.json"), "utf8"));
    assert.equal(manifest.version, version);
    assert.ok(Object.values(manifest.dependencies ?? {}).every((spec) => !spec.startsWith("workspace:")));
    for (const file of ["LICENSE", "NOTICE"]) {
      assert.ok(readFileSync(join(installed, file), "utf8").includes("Apache"));
    }
  }

  run(process.execPath, ["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import MarkdownIt from "markdown-it";
    import { createPageConfig, PagedDocumentRuntime } from "@tidaltolabs/paging-engine";
    import { ContentBlockRegistry } from "@tidaltolabs/paging-engine/content-blocks";
    import { markdownItPaging, createImageContentBlock } from "@tidaltolabs/paging-engine/markdown";
    import { markdownItMermaid, createMermaidContentBlock } from "@tidaltolabs/paging-engine/mermaid";
    import { markdownItECharts, createEChartsContentBlock } from "@tidaltolabs/paging-engine/echarts";
    import { createPdfPrintPlan, generatePagedPdf } from "@tidaltolabs/paging-engine/pdf";
    import { createPlaywrightPdfSession } from "@tidaltolabs/paging-engine/pdf/playwright";
    import { createElectronPdfSession } from "@tidaltolabs/paging-engine/pdf/electron";
    import { applyThemePreset, deriveThemeStats, resolveTheme } from "@tidaltolabs/markdown-echarts";

    assert.equal(createPageConfig().paper.format, "A4");
    assert.equal(typeof PagedDocumentRuntime, "function");
    assert.equal(typeof createPdfPrintPlan, "function");
    assert.equal(typeof generatePagedPdf, "function");
    assert.equal(typeof createPlaywrightPdfSession, "function");
    assert.equal(typeof createElectronPdfSession, "function");
    const registry = new ContentBlockRegistry();
    registry.register(createImageContentBlock());
    registry.register(createMermaidContentBlock());
    registry.register(createEChartsContentBlock());
    assert.equal(registry.revision, 3);
    const parser = new MarkdownIt({ html: false }).use(markdownItPaging).use(markdownItMermaid).use(markdownItECharts);
    const html = parser.render("![说明](logo.png)\\n\\n~~~mermaid\\ngraph LR; A-->B\\n~~~");
    assert.match(html, /md-document-image/);
    assert.match(html, /data-mermaid-pending/);
    const option = { xAxis: {}, yAxis: {}, series: [{ type: "bar", data: [5] }] };
    const theme = resolveTheme("aurora-glass").definition;
    const stats = deriveThemeStats(option);
    assert.equal(applyThemePreset(option, theme, stats).tooltip.trigger, "axis");
  `]);
  console.log("单包 @tidaltolabs/paging-engine 及其全部 8 个子路径入口已通过独立安装验证");
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
