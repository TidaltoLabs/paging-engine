export const DEFAULT_IMAGE_READY_TIMEOUT_MS = 10_000;

export function waitForImage(
  image: HTMLImageElement,
  timeoutMs = DEFAULT_IMAGE_READY_TIMEOUT_MS,
  signal?: AbortSignal
) {
  if (image.complete || signal?.aborted) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);
      image.removeEventListener("load", finish);
      image.removeEventListener("error", finish);
      signal?.removeEventListener("abort", finish);
      resolve();
    };
    const timeout = window.setTimeout(finish, timeoutMs);

    // 先监听事件，再检查 complete 和调用 decode，避免 Electron 中图片
    // 已经失败后才注册 error 监听器而永久等待。
    image.addEventListener("load", finish, { once: true });
    image.addEventListener("error", finish, { once: true });
    signal?.addEventListener("abort", finish, { once: true });
    if (image.complete) {
      finish();
      return;
    }

    void image.decode().then(finish, () => {
      // decode 失败时仍允许尚未到达的 load/error 事件完成等待；若事件
      // 已经发生，complete 会立即结束。最终由有界超时兜底。
      if (image.complete) {
        finish();
      }
    });
  });
}

export function waitForImages(
  container: ParentNode,
  timeoutMs = DEFAULT_IMAGE_READY_TIMEOUT_MS,
  signal?: AbortSignal
) {
  const images = Array.from(container.querySelectorAll("img"));
  return Promise.all(images.map((image) => waitForImage(image, timeoutMs, signal)));
}
