// @vitest-environment happy-dom

import { expect, it } from "vitest";
import { createImageContentBlock, describeDocumentImage } from "../src/markdown/image.js";

it("独立段落和纯 HTML 图片使用同一媒体描述，已损坏的图片退出布局", async () => {
  const paragraph = document.createElement("p");
  const image = document.createElement("img");
  const unready = document.createElement("img");
  paragraph.append("  ", image);
  Object.defineProperty(image, "naturalWidth", { value: 100 });
  expect(describeDocumentImage(image).container).toBe(paragraph);

  const extension = createImageContentBlock("img");
  expect(extension.selector).toBe("img");
  const renderer = await extension.load();
  expect(renderer.media!(image, undefined, "preview")?.visual).toBe(image);
  expect(renderer.media!(unready, undefined, "preview")).toBeUndefined();
});
