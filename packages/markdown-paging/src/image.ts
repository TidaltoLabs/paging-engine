import { CONTENT_BLOCK_CONTRACT_VERSION, waitForImage, type ContentBlockExtension, type MediaLayoutItem } from "@tidaltolabs/paging-engine/content-blocks";

function getImageBlock(image: HTMLImageElement) {
  const parent = image.parentElement;
  if (parent?.classList.contains("md-document-image-block")) {
    return parent;
  }
  if (
    parent?.tagName === "P" &&
    Array.from(parent.childNodes).every(
      (node) =>
        node === image ||
        (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim())
    )
  ) {
    parent.classList.add("md-document-image-block");
    return parent;
  }
  return undefined;
}

export function describeDocumentImage(image: HTMLImageElement): MediaLayoutItem {
  return { visual: image, container: getImageBlock(image) };
}

/** 普通图片使用渲染器已有的图片 token 标记，也可由纯 HTML 宿主指定选择器。 */
export function createImageContentBlock(selector = "img.md-document-image"): ContentBlockExtension {
  return {
    id: "image",
    version: CONTENT_BLOCK_CONTRACT_VERSION,
    source: { kind: "image" },
    selector,
    async load() {
      return {
        async render(_root, nodes, _configuration, { signal }) {
          await Promise.all(nodes.map((node) => waitForImage(node as HTMLImageElement, undefined, signal)));
        },
        media(node) {
          const image = node as HTMLImageElement;
          return image.naturalWidth > 0 ? describeDocumentImage(image) : undefined;
        }
      };
    }
  };
}
