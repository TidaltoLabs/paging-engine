// @vitest-environment happy-dom

import { expect, it } from "vitest";
import { fitMediaBlock, type MediaVisual } from "../src/diagram-page-fit.js";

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
