// @vitest-environment happy-dom

import { expect, it, vi } from "vitest";
import { createEChartsContentBlock } from "../src/echarts/index.js";

const context = { target: "preview", width: 150, height: 150, signal: new AbortController().signal } as const;

it("拒绝无效配置，分别保留引擎失败和通用失败诊断", async () => {
  const first = document.createElement("div");
  const second = document.createElement("div");
  const renderEChartsBlock = vi.fn().mockResolvedValueOnce({ success: false, error: new Error("引擎失败") })
    .mockResolvedValueOnce({ success: false });
  const renderer = await createEChartsContentBlock(async () => ({
    renderEChartsBlock,
    freezeEChartsSvg: vi.fn()
  })).load();
  for (const input of [false, "png", {}, { output: "invalid" }]) {
    await expect(renderer.render(document, [first], input, context)).rejects.toThrow("输出格式");
  }
  await renderer.render(document, [first, second], { output: "svg" }, { ...context, target: "continuous" });
  expect(first.dataset.contentBlockError).toBe("引擎失败");
  expect(second.dataset.contentBlockError).toBe("未知错误");
});

it("宿主缺失、无视觉结果及静态转换各有明确结果", async () => {
  const image = document.createElement("img");
  const freezeEChartsSvg = vi.fn(() => image);
  const renderer = await createEChartsContentBlock(async () => ({
    renderEChartsBlock: vi.fn(),
    freezeEChartsSvg
  })).load();
  const block = document.createElement("div");
  expect(renderer.media!(block, {}, "preview")).toBeUndefined();
  block.innerHTML = '<div class="md-echarts-host"></div>';
  expect(renderer.media!(block, {}, "preview")).toBeUndefined();
  const host = block.firstElementChild!;
  host.innerHTML = "<svg></svg>";
  expect(renderer.media!(block, {}, "continuous")?.finalize).toBeUndefined();
  expect(renderer.media!(block, {}, "preview")?.finalize?.()).toBe(image);
  expect(host.firstElementChild).toBe(image);
  expect(freezeEChartsSvg).toHaveBeenCalledWith(host, expect.any(SVGSVGElement), "svg-image", "ECharts 图表");
});
