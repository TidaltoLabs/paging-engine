// @vitest-environment happy-dom

import { describe, expect, it, vi } from "vitest";
import { waitForImage, waitForImages } from "../src/index.js";

function createPendingImage() {
  const image = document.createElement("img");
  Object.defineProperty(image, "complete", {
    configurable: true,
    get: () => false
  });
  return image;
}

describe("文档图片就绪等待", () => {
  it("监听设置后图片已就绪时结束，已过期的请求不再解码", async () => {
    const image = createPendingImage();
    let reads = 0;
    Object.defineProperty(image, "complete", { get: () => ++reads > 1 });
    image.decode = vi.fn();
    await waitForImage(image);
    await waitForImage(createPendingImage(), undefined, AbortSignal.abort());
    expect(image.decode).not.toHaveBeenCalled();
  });

  it("decode 拒绝先于 error，等待 error 后才结束，重复回调被忽略", async () => {
    const image = createPendingImage();
    let failDecode!: (error: Error) => void;
    image.decode = () => new Promise((_, reject) => { failDecode = reject; });
    const controller = new AbortController();
    const waiting = waitForImage(image, 1000, controller.signal);
    image.dispatchEvent(new Event("error"));
    Object.defineProperty(image, "complete", { get: () => true });
    failDecode(new Error("晚于图片错误事件"));
    await expect(waiting).resolves.toBeUndefined();

    const next = createPendingImage();
    next.decode = async () => { throw new Error("等待后续事件"); };
    const abort = new AbortController();
    const another = waitForImage(next, 1000, abort.signal);
    await Promise.resolve();
    abort.abort();
    await expect(another).resolves.toBeUndefined();
  });
  it("图片正常加载后立即完成", async () => {
    const image = createPendingImage();
    image.decode = vi.fn(() => new Promise(() => undefined));
    document.body.replaceChildren(image);

    const waiting = waitForImages(document, 1_000);
    image.dispatchEvent(new Event("load"));

    await expect(waiting).resolves.toEqual([undefined]);
  });

  it("decode 拒绝且图片已经失败时不会错过 error 状态", async () => {
    let complete = false;
    const image = document.createElement("img");
    Object.defineProperty(image, "complete", {
      configurable: true,
      get: () => complete
    });
    image.decode = vi.fn(async () => {
      complete = true;
      throw new Error("decode failed");
    });
    document.body.replaceChildren(image);

    await expect(waitForImages(document, 1_000)).resolves.toEqual([
      undefined
    ]);
  });

  it("图片永不响应时由局部超时结束等待", async () => {
    vi.useFakeTimers();
    try {
      const image = createPendingImage();
      image.decode = vi.fn(() => new Promise(() => undefined));
      document.body.replaceChildren(image);

      const waiting = waitForImages(document, 25);
      await vi.advanceTimersByTimeAsync(25);

      await expect(waiting).resolves.toEqual([undefined]);
    } finally {
      vi.useRealTimers();
    }
  });
});
