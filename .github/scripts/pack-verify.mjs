import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { packages, readManifests } from "./release-check.mjs";

const [destination] = process.argv.slice(2);
if (!destination) throw new Error("请指定 npm 压缩包输出目录");
const directory = resolve(destination);
mkdirSync(directory, { recursive: true });

function run(program, args) {
  const result = spawnSync(program, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${program} 执行失败（${result.status}）`);
}

const checksums = readManifests().map(({ version }, index) => {
  const name = packages[index];
  run("pnpm", ["--dir", `packages/${name}`, "pack", "--pack-destination", directory]);
  const file = `tidaltolabs-${name}-${version}.tgz`;
  const hash = createHash("sha512").update(readFileSync(join(directory, file))).digest("hex");
  return `${hash}  ${file}`;
});

run(process.execPath, [".github/scripts/check-tarballs.mjs", directory]);
writeFileSync(join(directory, "SHA512SUMS.txt"), checksums.join("\n") + "\n", "utf8");
