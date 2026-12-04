// @vitest-environment happy-dom

import { expect, it } from "vitest";
import { createNodeSignature, findCommonPrefixLength } from "../src/node-signature.js";

it("按节点类型区分文本与元素，并取两个序列的最长稳定前缀", () => {
  const text = document.createTextNode("段落");
  const element = document.createElement("p");
  element.append(text.cloneNode());
  const signature = createNodeSignature(element);
  expect(signature).toBe("element:<p>段落</p>");
  expect(createNodeSignature(text)).toBe("node:3:段落");
  expect(createNodeSignature(document.createDocumentFragment())).toBe("node:11:");
  const documentWithoutText = document.implementation.createHTMLDocument();
  Object.defineProperty(documentWithoutText, "textContent", { value: null });
  expect(createNodeSignature(documentWithoutText)).toBe("node:9:");
  expect(findCommonPrefixLength([signature, "乙"], [signature, "丙"])).toBe(1);
  expect(findCommonPrefixLength([signature], [signature, "乙"])).toBe(1);
  expect(findCommonPrefixLength([], [signature])).toBe(0);
});
