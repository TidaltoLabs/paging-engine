import type { MermaidConfig } from "mermaid";

const layouts = ["dagre", "elk"] as const;
const looks = ["classic", "handDrawn", "neo"] as const;
const themes = [
  "default", "base", "dark", "forest", "neutral", "neo", "neo-dark",
  "redux", "redux-dark", "redux-color", "redux-dark-color"
] as const;

export interface MermaidOptions {
  layout?: (typeof layouts)[number];
  theme?: (typeof themes)[number];
  look?: (typeof looks)[number];
  fontFamily?: string;
  output?: "svg" | "svg-image";
}

const protectedKeys = [
  "secure", "securityLevel", "startOnLoad", "maxTextSize", "maxEdges",
  "suppressErrorRendering", "themeCSS"
];

function readAllowedValue<T extends string>(value: unknown, allowed: readonly T[], fallback: T) {
  if (value === undefined) return fallback;
  const found = allowed.find((item) => item === value);
  if (!found) throw new TypeError("Mermaid 配置值无效");
  return found;
}

export function resolveMermaidOptions(input: unknown): Required<MermaidOptions> {
  if (input !== undefined && (!input || typeof input !== "object" || Array.isArray(input))) {
    throw new TypeError("Mermaid 配置必须是对象");
  }
  const config = (input ?? {}) as Record<string, unknown>;
  const font = config.fontFamily ?? "system-ui, sans-serif";
  if (typeof font !== "string" || !/^[\p{L}\p{N}\s,"'-]{1,300}$/u.test(font) || !font.trim()) {
    throw new TypeError("Mermaid 字体名称无效");
  }
  return {
    layout: readAllowedValue(config.layout, layouts, "dagre"),
    theme: readAllowedValue(config.theme, themes, "default"),
    look: readAllowedValue(config.look, looks, "classic"),
    fontFamily: font,
    output: readAllowedValue(config.output, ["svg", "svg-image"], "svg")
  };
}

export function createMermaidSiteConfig(config: Required<MermaidOptions>): MermaidConfig {
  return {
    startOnLoad: false,
    securityLevel: "strict",
    layout: config.layout,
    theme: config.theme,
    look: config.look,
    fontFamily: config.fontFamily,
    flowchart: { wrappingWidth: 320 },
    maxTextSize: 50_000,
    maxEdges: 500,
    suppressErrorRendering: true,
    secure: [...protectedKeys]
  };
}
