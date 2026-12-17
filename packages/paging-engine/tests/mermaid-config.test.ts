import { expect, it } from "vitest";
import { createMermaidSiteConfig, resolveMermaidOptions } from "../src/mermaid/config.js";

it("为渲染填充默认值，并锁定 Mermaid 的站点安全字段", () => {
  const defaults = resolveMermaidOptions(undefined);
  expect(defaults).toMatchObject({ layout: "dagre", theme: "default", look: "classic", output: "svg" });
  const config = resolveMermaidOptions({
    layout: "elk", theme: "dark", look: "handDrawn", fontFamily: "思源黑体", output: "svg-image",
    securityLevel: "loose", themeCSS: "body {}"
  });
  const site = createMermaidSiteConfig(config);
  expect(site).toMatchObject({ layout: "elk", theme: "dark", look: "handDrawn", securityLevel: "strict", startOnLoad: false });
  expect(site.secure).toEqual(expect.arrayContaining(["themeCSS", "securityLevel"]));
  expect(site).not.toHaveProperty("themeCSS");
});

it.each([3, null, [], { theme: "mixed" }, { output: "png" }, { fontFamily: 2 }, { fontFamily: " " }, { fontFamily: "{}" }])(
  "拒绝无效的 Mermaid 配置 %j",
  (config) => expect(() => resolveMermaidOptions(config)).toThrow(TypeError)
);
