# Paging Engine

基于 Paged.js 的浏览器分页引擎。可将任意已准备好的 DOM 分成纸张大小的页面，也可通过 Markdown 适配层接入 markdown-it。分页运行时和内容块扩展从 MorphDoc 的 A1 第一阶段抽取。

| npm 包 | 用途 |
| --- | --- |
| `@tidaltolabs/paging-engine` | 分页核心、纸张与页饰、统一媒体布局、内容守恒校验和内容块注册表 |
| `@tidaltolabs/markdown-paging` | Markdown 图片、图注、行内代码及围栏的分页标记 |
| `@tidaltolabs/markdown-paging-mermaid` | Mermaid 围栏、Dagre 与 ELK、每文档配置 |
| `@tidaltolabs/markdown-paging-echarts` | ECharts YAML 围栏、SVG 和静态 PNG，使用 `@tidaltolabs/markdown-echarts` |

当前 `v0.1.0` 的四个已验收压缩包从 GitHub Release 获取。统一 npm 发布完成后，可用以下命令安装：

```sh
npm install @tidaltolabs/paging-engine @tidaltolabs/markdown-paging
```

需要图表时，再安装上表对应的适配包。

从 [工程文档](docs/README.md) 查看开发规约、路线图、分包契约和验收记录。

## 分页已有 DOM

在浏览器或 Chromium 渲染会话中使用：

```js
import { createPageConfig, PagedDocumentRuntime } from "@tidaltolabs/paging-engine";

const output = document.querySelector("#pages");
const source = document.createElement("article");
const heading = document.createElement("h1");
heading.textContent = "分页示例";
source.append(heading);

const page = createPageConfig();
page.paper.format = "A5";
const runtime = new PagedDocumentRuntime(output);
const result = await runtime.render(source, { page });
console.log(result?.pageCount);
```

`render()` 克隆传入的 DOM，同一实例收到下一次请求时会取消过期渲染。宿主可用 `AbortSignal` 取消，结束时调用 `await runtime.destroy()`。页饰可通过 `page.header`、`page.footer` 配置。直接打印时用 `target: "pdf"` 完成同一分页，再交给宿主驱动。

## Markdown 和可选扩展

```js
import MarkdownIt from "markdown-it";
import { ContentBlockRegistry, PagedDocumentRuntime } from "@tidaltolabs/paging-engine";
import {
  createImageContentBlock, markdownItPaging, markdownPagingCss
} from "@tidaltolabs/markdown-paging";
import {
  createMermaidContentBlock, markdownItMermaid
} from "@tidaltolabs/markdown-paging-mermaid";
import {
  createEChartsContentBlock, markdownItECharts
} from "@tidaltolabs/markdown-paging-echarts";

const markdown = new MarkdownIt({ html: false })
  .use(markdownItPaging)
  .use(markdownItMermaid)
  .use(markdownItECharts);

const registry = new ContentBlockRegistry();
registry.register(createImageContentBlock());
registry.register(createMermaidContentBlock());
registry.register(createEChartsContentBlock());

const article = document.createElement("article");
article.innerHTML = markdown.render(markdownSource);
const runtime = new PagedDocumentRuntime(document.querySelector("#pages"), registry);
const result = await runtime.render(article, {
  styles: markdownPagingCss + chartStyles,
  blockConfiguration: {
    mermaid: { layout: "dagre", theme: "forest" },
    echarts: { output: "svg" }
  }
});
console.log(result?.contentBlockDiagnostics);
```

`markdownSource` 由宿主提供。`chartStyles` 是宿主从 `@tidaltolabs/markdown-echarts/styles.css` 加载的 CSS 文本。只使用图片时安装并注册 `markdown-paging` 即可。图表模块在出现相应围栏时加载。Mermaid 固定使用严格安全模式。扩展配置属于当前文档，受保护的字段由宿主或适配器控制。

传入已有 DOM 时，宿主负责内容过滤、可信样式、图片和字体的资源访问。用独立 iframe 或 Chromium 页面承载分页，可让 Paged.js 的页面样式与应用界面隔离。

## 开发与验证

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm run check
```

Linux 需要浏览器系统依赖时，使用 `pnpm exec playwright install --with-deps chromium`。CI 在分支推送和 Pull Request 上检查构建、类型、单元测试及 Chromium。

`pnpm run test:coverage` 合并 Node.js 单测和真实 Chromium 的 V8 数据。四个包下的可执行源码逐文件检查语句、分支、函数和行覆盖率，四项阈值均为 100%。

## 发布

四个 npm 包使用同一个版本号。在 CHANGELOG 增加对应的首个正式版本段，并用 `pnpm run pack:verify <目录>` 验证从发布压缩包安装的公开入口。主分支验收通过后，推送 `vX.Y.Z` 注释标签触发 Release 工作流。工作流重新跑完整验证，从 CHANGELOG 提取正文，并发布四个压缩包和 SHA-512 校验清单。

npm 首次发布使用 Release 已验证的压缩包。先发布 `@tidaltolabs/paging-engine`，再发布 Markdown 适配和两个图表扩展，各包的公开版本与标签对齐。

MorphDoc 从 `submodules/paging-engine` 检出源码进行联调。正式构建使用锁文件解析的 npm 包。独立仓库可单独克隆并运行上述验证。

项目采用 Apache-2.0 许可。来源和署名见 [NOTICE](NOTICE)。
