export function findCommonPrefixLength(
  previous: readonly string[],
  next: readonly string[]
) {
  const maximum = Math.min(previous.length, next.length);
  let index = 0;
  while (index < maximum && previous[index] === next[index]) {
    index += 1;
  }
  return index;
}

export function createNodeSignature(node: Node) {
  if (node instanceof Element) {
    return `element:${node.outerHTML}`;
  }
  return `node:${node.nodeType}:${node.textContent ?? ""}`;
}
