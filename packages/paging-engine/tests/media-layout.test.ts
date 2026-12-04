// @vitest-environment happy-dom

import { expect, it } from "vitest";
import { ensurePageBreakAfter, fitMediaBlock, parseSvgViewBox, type MediaVisual } from "../src/diagram-page-fit.js";

it("普通图片、SVG 与高采样 PNG 使用相同的逻辑尺寸和缩放结果", () => {
  const root = document.createElement("section");
  root.innerHTML = `
    <figure><img width="400" height="1200"></figure>
    <figure><svg viewBox="0 0 400 1200"></svg></figure>
    <figure><img width="1600" height="4800"></figure>
  `;
  const fitted = Array.from(root.querySelectorAll("figure"), (container) => {
    const visual = container.firstElementChild as MediaVisual;
    visual.getBoundingClientRect = () => new DOMRect(0, 0, 400, 1200);
    container.getBoundingClientRect = () => new DOMRect(0, 0, 400, 1230);
    return fitMediaBlock({ visual, container }, { width: 500, height: 600 });
  });
  expect(fitted).toEqual(Array.from({ length: 3 }, () => ({
    width: 569 / 3, height: 569, scaled: true
  })));
});

it("只超出宽度的行内图片缩小后仍保留在原行", () => {
  const image = document.createElement("img");
  image.getBoundingClientRect = () => new DOMRect(0, 0, 500, 100);
  expect(fitMediaBlock({ visual: image }, { width: 300, height: 500 })).toEqual({
    width: 300, height: 60, scaled: true
  });
  expect(image.style.display).toBe("");
  expect(image.dataset.pageHeightFitted).toBeUndefined();
});

it.each([null, "0", "0 0 NaN 4", "0 0 4 Infinity", "0 0 -1 4", "0 0 4 0"])(
  "忽略无效 SVG viewBox %s", (value) => expect(parseSvgViewBox(value)).toBeUndefined()
);

it("SVG 布局尺寸不可测时回退到有效的 width、height 或 viewBox", () => {
  const container = document.createElement("figure");
  document.createElement("main").append(container);
  container.innerHTML = '<svg width="100" height="500"></svg>';
  const visual = container.querySelector("svg")!;
  container.getBoundingClientRect = () => new DOMRect(0, 0, 100, 200);
  const area = { width: 100, height: 300 };
  expect(fitMediaBlock({ visual, container }, area, false)?.height).toBe(299);
  expect(visual.getAttribute("viewBox")).toBe("0 0 100 500");
  const marker = container.nextElementSibling;
  expect(ensurePageBreakAfter(container)).toBe(marker);
  for (const values of [[null, null], ["1", null], ["0", "5"], ["5", "0"]]) {
    visual.removeAttribute("viewBox");
    for (const [index, key] of ["width", "height"].entries()) {
      const value = values[index];
      if (value === null) visual.removeAttribute(key);
      else visual.setAttribute(key, value!);
    }
    expect(fitMediaBlock({ visual, container }, area)).toBeUndefined();
  }
});

it("行内图片按内在比例适配，宽高未就绪或空间不足时略过", () => {
  const visual = document.createElement("img");
  const square = { width: 20, height: 20 };
  expect(fitMediaBlock({ visual }, square)).toBeUndefined();
  Object.defineProperty(visual, "naturalWidth", { value: 10 });
  expect(fitMediaBlock({ visual }, square)).toBeUndefined();
  Object.defineProperty(visual, "naturalHeight", { value: 100 });
  expect(fitMediaBlock({ visual }, { ...square, width: 0 })).toBeUndefined();
  expect(fitMediaBlock({ visual }, { ...square, height: 0 })).toBeUndefined();
  expect(fitMediaBlock({ visual }, square)).toMatchObject({ height: 19, width: 1.9, scaled: true });
});

it("SVG 可以直接使用有效的 viewBox", () => {
  expect(parseSvgViewBox("0 0 100 200")).toEqual({ width: 100, height: 200 });
});
