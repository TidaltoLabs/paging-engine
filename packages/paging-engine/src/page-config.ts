const millimetersPerInch = 25.4;

const paperDimensionsMm = {
  A3: { width: 297, height: 420 },
  A4: { width: 210, height: 297 },
  A5: { width: 148, height: 210 },
  Letter: { width: 215.9, height: 279.4 },
  Legal: { width: 215.9, height: 355.6 }
};

interface PageDecorationStyle {
  enabled: boolean;
  height: string;
  showOnFirstPage: boolean;
  showDivider: boolean;
  fontSize: string;
  fontFamily: string;
  color: string;
}

interface HeaderSlot {
  enabled: boolean;
  content: string;
}

export interface PageConfig {
  paper: {
    format: keyof typeof paperDimensionsMm;
    orientation: "portrait" | "landscape";
    margins: { top: string; right: string; bottom: string; left: string };
  };
  header: PageDecorationStyle & {
    left: HeaderSlot;
    center: HeaderSlot;
    right: HeaderSlot;
  };
  footer: PageDecorationStyle & {
    alignment: "left" | "center" | "right" | "outer";
    format: "page" | "page-total" | "chinese-page-total" | "dash-page" | "official-page" | "custom";
    template?: string | undefined;
    startFrom: number;
  };
  print: { pageBreakBeforeH1: boolean };
}

export interface PageMetadata {
  title?: string;
  author?: string;
  language?: string;
}

export interface PageDocument {
  config: PageConfig;
  metadata?: PageMetadata;
  fileName?: string;
  cover?: { followingPageNumberStart?: number };
}

export function createPageConfig(): PageConfig {
  const disabledSlot = () => ({ enabled: false, content: "" });
  const decorations = {
    height: "8mm", showOnFirstPage: true, showDivider: false,
    fontSize: "3mm", fontFamily: 'system-ui, sans-serif', color: "#6b7280"
  };
  return {
    paper: {
      format: "A4", orientation: "portrait",
      margins: { top: "16mm", right: "16mm", bottom: "16mm", left: "16mm" }
    },
    header: {
      ...decorations, enabled: false,
      left: disabledSlot(), center: disabledSlot(), right: disabledSlot()
    },
    footer: { ...decorations, enabled: true, alignment: "center", format: "page-total", startFrom: 1 },
    print: { pageBreakBeforeH1: false }
  };
}

export function getPaperDimensionsMm(
  format: PageConfig["paper"]["format"],
  orientation: PageConfig["paper"]["orientation"]
) {
  const dimensions = paperDimensionsMm[format];
  if (!dimensions || !Object.hasOwn(paperDimensionsMm, format) ||
      (orientation !== "portrait" && orientation !== "landscape")) {
    throw new RangeError("纸张尺寸或方向无效");
  }
  return orientation === "portrait"
    ? { ...dimensions }
    : { width: dimensions.height, height: dimensions.width };
}

export function lengthToMillimeters(value: string) {
  if (!/^\d+(?:\.\d+)?(?:mm|cm|in)$/u.test(value)) {
    throw new RangeError("页面长度必须使用 mm、cm 或 in");
  }
  const magnitude = Number.parseFloat(value);
  const factor = value.endsWith("in") ? millimetersPerInch : value.endsWith("cm") ? 10 : 1;
  const mm = magnitude * factor;
  if (!Number.isFinite(mm)) throw new RangeError("页面长度超出范围");
  return mm;
}

export function millimetersToCssPixels(value: number) {
  return (value * 96) / millimetersPerInch;
}
