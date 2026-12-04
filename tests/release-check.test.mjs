import assert from "node:assert/strict";
import { test } from "node:test";
import { extractReleaseNotes, readManifests } from "../.github/scripts/release-check.mjs";

const changelog = [
  "# 更新日志", "", "## [Unreleased]", "", "## [0.1.0] - 2026-12-05",
  "", "- 分页能力。", "", "## [0.0.1] - 2026-12-04", "", "- 早期记录。"
].join("\n");

test("发布正文取自首个正式条目并校验四个包的版本", () => {
  const manifests = readManifests();
  const fixtures = manifests.map((manifest) => ({ ...manifest, version: "0.1.0" }));
  assert.equal(manifests.length, 4);
  assert.equal(extractReleaseNotes("v0.1.0", fixtures, changelog), "- 分页能力。\n");
  assert.throws(() => extractReleaseNotes("0.1.0", fixtures, changelog), /vX.Y.Z/u);
  assert.throws(() => extractReleaseNotes("v0.0.1", fixtures, changelog), /版本/u);
  assert.throws(() => extractReleaseNotes("v0.1.0", fixtures, changelog.replace("2026-12-05", "")), /带日期/u);
  assert.throws(() => extractReleaseNotes("v0.1.0", fixtures, changelog.replace("- 分页能力。", "")), /缺少发布正文/u);
});
