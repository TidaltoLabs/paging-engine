import { readFileSync, writeFileSync } from "node:fs";

export const packages = [
  "paging-engine",
  "markdown-paging",
  "markdown-paging-mermaid",
  "markdown-paging-echarts"
];

export function extractReleaseNotes(tag, manifests, changelog) {
  const versionPattern = "(?:0|[1-9]\\d*)";
  if (!new RegExp(`^v${versionPattern}\\.${versionPattern}\\.${versionPattern}$`, "u").test(tag ?? "")) {
    throw new Error("发布标签必须采用 vX.Y.Z 格式");
  }
  const version = tag.slice(1);
  for (const manifest of manifests) {
    if (manifest.version !== version) {
      throw new Error(`${manifest.name} 的版本 ${manifest.version} 与标签 ${tag} 不一致`);
    }
  }

  const lines = changelog.split(/\r?\n/u);
  const start = lines.findIndex((line) => /^## \[\d/u.test(line));
  const release = lines[start]?.match(/^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}[ \t]*$/u);
  if (release?.[1] !== version) {
    throw new Error(`CHANGELOG 首个正式版本段应为 [${version}] 并带日期`);
  }
  const tail = lines.slice(start + 1);
  const nextSection = tail.findIndex((line) => line.startsWith("## "));
  const notes = (nextSection === -1 ? tail : tail.slice(0, nextSection)).join("\n").trim();
  if (!/^[-*] \S/mu.test(notes)) {
    throw new Error(`CHANGELOG [${version}] 缺少发布正文条目`);
  }
  return notes + "\n";
}

export function readManifests() {
  return packages.map((name) => JSON.parse(readFileSync(
    new URL(`../../packages/${name}/package.json`, import.meta.url), "utf8"
  )));
}

export function writeReleaseNotes(tag, output) {
  if (!output) throw new Error("请指定发布正文输出路径");
  const changelog = readFileSync(new URL("../../CHANGELOG.md", import.meta.url), "utf8");
  writeFileSync(output, extractReleaseNotes(tag, readManifests(), changelog), "utf8");
}
