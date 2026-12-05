import { Previewer, type PagedBreakToken } from "pagedjs";
import { createNodeSignature, findCommonPrefixLength } from "./node-signature.js";
import { prepareCodeBlockPagination } from "./code-block-pagination.js";
import {
  collectContentBlockDiagnostics, ContentBlockRegistry, showContentBlockError,
  type ContentBlockDiagnostic, type ContentBlockRunOptions
} from "./content-block-registry.js";
import { fitMediaBlock, getPageContentDimensions } from "./diagram-page-fit.js";
import { waitForImages } from "./media-readiness.js";
import { createPageConfig, lengthToMillimeters, type PageConfig, type PageDocument, type PageMetadata } from "./page-config.js";
import {
  assignPagedSourceReferences, createIncrementalPaginationPlan, type IncrementalPaginationPlan
} from "./incremental-pagination.js";
import {
  applyMediaBackfillCandidates, findMediaBackfillCandidates, getMediaBackfillIdsInDocumentOrder,
  prepareRegisteredMediaBackfillBlocks
} from "./media-page-backfill.js";
import { createTableRowInvariants, stabilizePagedTableColumns } from "./paged-table-handler.js";
import { describeUnresolvedInvariants, enforcePaginationInvariants } from "./paged-pagination-invariants.js";
import { pagedBreakControlCss } from "./paged-break-control.js";
import { createStrandedHeadingInvariant, stampHeadingIdentities } from "./paged-stranded-headings.js";
import "./paged-inline-style-guard.js";
import { buildPagedMediaCss, documentBaseCss, documentGeometryCss, documentInteractionCss } from "./page-styles.js";
import { constrainSemanticCoversToPage } from "./semantic-cover-fit.js";
import { classifyPagedPages, type PagedPageSequence } from "./paged-page-sequence.js";
import { applyPagedPageDecorations } from "./paged-page-decorations.js";

export type PagingTarget = "preview" | "pdf";

export interface PagingOptions {
  page?: PageConfig;
  metadata?: PageMetadata;
  fileName?: string;
  cover?: PageDocument["cover"];
  target?: PagingTarget;
  styles?: string;
  measurementStyles?: string;
  documentSelector?: string;
  outputSelector?: string;
  baseStyles?: string;
  fitTablesToPageWidth?: boolean;
  allowIncompleteTableGeometry?: boolean;
  blockConfiguration?: Readonly<Record<string, unknown>>;
  signal?: AbortSignal;
}

export interface PagingResult {
  pageCount: number;
  sequence: PagedPageSequence;
  contentBlockDiagnostics: ContentBlockDiagnostic[];
  blockTimings: Record<string, BlockTiming>;
  timings: {
    setupMs: number;
    mediaMs: number;
    resourceWaitMs: number;
    paginationMs: number;
    finalizeMs: number;
    totalMs: number;
  };
}

interface BlockTiming {
  renderMs: number;
  fitMs: number;
  finalizeMs: number;
}

function getBlockTiming(timings: Map<string, BlockTiming>, id: string) {
  const timing = timings.get(id) ?? { renderMs: 0, fitMs: 0, finalizeMs: 0 };
  timings.set(id, timing);
  return timing;
}

function validatePageAppearance(config: PageConfig) {
  for (const decoration of [config.header, config.footer]) {
    lengthToMillimeters(decoration.height);
    lengthToMillimeters(decoration.fontSize);
    if (!/^[\p{L}\p{N}\s,"'-]+$/u.test(decoration.fontFamily) ||
        !/^(?:[a-z]+|#[a-f0-9]{3,8}|(?:rgba?|hsla?)\([\d.,% /+-]+\))$/iu.test(decoration.color)) {
      throw new TypeError("页饰字体或颜色无效");
    }
  }
  if (!Number.isSafeInteger(config.footer.startFrom) || config.footer.startFrom < 1) {
    throw new RangeError("起始页码必须为正整数");
  }
}

export function protectFittableInlineCodeParagraphs(
  root: ParentNode,
  pageContentHeightPx: number
) {
  if (!Number.isFinite(pageContentHeightPx) || pageContentHeightPx <= 0) {
    return 0;
  }
  let protectedCount = 0;
  for (const paragraph of root.querySelectorAll<HTMLElement>(
    "[data-paging-document] > p.md-inline-code-paragraph"
  )) {
    const height = paragraph.getBoundingClientRect().height;
    if (!(height > 0 && height <= pageContentHeightPx)) {
      continue;
    }
    paragraph.style.setProperty("break-inside", "avoid", "important");
    paragraph.style.setProperty(
      "page-break-inside",
      "avoid",
      "important"
    );
    paragraph.dataset.pagingInlineCodeKeepWhole = "true";
    protectedCount += 1;
  }
  return protectedCount;
}

function stylesheet(
  documentRef: Document,
  css: string,
  name: string
) {
  return {
    [`${documentRef.location.href}#${name}`]: css
  };
}

function createDocumentStyles(options: PagingOptions) {
  const documentSelector = options.documentSelector ?? "[data-paging-document]";
  const outputSelector = options.outputSelector ?? "[data-paging-output]";
  const scope = (css: string) => css
    .replaceAll("[data-paging-document]", () => documentSelector)
    .replaceAll("[data-paging-output]", () => outputSelector);
  return {
    base: scope(documentBaseCss) + (options.baseStyles ?? ""),
    interaction: scope(documentInteractionCss),
    geometry: scope(documentGeometryCss),
    documentSelector
  };
}

function mountMeasurementContainer(
  documentRef: Document,
  content: DocumentFragment,
  config: PageConfig,
  css: string,
  styles: ReturnType<typeof createDocumentStyles>
) {
  const pageContent = getPageContentDimensions(config);
  const style = documentRef.createElement("style");
  style.dataset.pagedMeasurementStyle = "true";
  style.textContent = [
    styles.base,
    css,
    styles.interaction,
    styles.geometry
  ].join("\n");

  const host = documentRef.createElement("div");
  host.dataset.pagedMeasurementHost = "true";
  host.style.cssText = [
    "position: fixed",
    "left: -100000px",
    "top: 0",
    `width: ${pageContent.width}px`,
    "height: auto",
    "opacity: 0",
    "pointer-events: none",
    "contain: layout style paint"
  ].join(";");

  documentRef.head.append(style);
  host.append(content);
  documentRef.body.append(host);

  return {
    host,
    restore() {
      content.append(...Array.from(host.childNodes));
      host.remove();
      style.remove();
    }
  };
}

function removeTrailingPdfPageBreak(container: ParentNode) {
  const pages = Array.from(
    container.querySelectorAll<HTMLElement>(".pagedjs_page")
  );
  pages
    .at(-1)
    ?.style.setProperty("break-after", "auto", "important");
}

const PAGED_SPLIT_BLOCK_SELECTOR = [
  "h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "li",
  "blockquote", "table", "thead", "tbody", "tfoot", "tr", "th", "td",
  "figure", "figcaption", "pre", "section", "article", "div"
].join(",");

export function removeInheritedPagedSplitJustification(
  container: ParentNode
) {
  let count = 0;
  for (const element of Array.from(
    container.querySelectorAll<HTMLElement>(
      '[data-align-last-split-element="justify"]'
    )
  )) {
    if (
      !Array.from(element.children).some((child) =>
        child.matches(PAGED_SPLIT_BLOCK_SELECTOR)
      )
    ) {
      continue;
    }
    element.removeAttribute("data-align-last-split-element");
    count += 1;
  }
  return count;
}

function createPagedRenderIdentity(
  payload: PageDocument,
  options: PagingOptions,
  registryRevision: number,
  root: HTMLElement
) {
  return JSON.stringify({
    payload, styles: options.styles, blockConfiguration: options.blockConfiguration, registryRevision,
    measurementStyles: options.measurementStyles,
    documentSelector: options.documentSelector,
    outputSelector: options.outputSelector,
    baseStyles: options.baseStyles,
    fitTablesToPageWidth: options.fitTablesToPageWidth,
    allowIncompleteTableGeometry: options.allowIncompleteTableGeometry,
    root: createNodeSignature(root.cloneNode(false))
  });
}

function getArticle(container: ParentNode) {
  return container.querySelector<HTMLElement>("[data-paging-document]");
}

function replacePreparedPrefix(
  nextArticle: HTMLElement,
  previousArticle: HTMLElement,
  prefixLength: number
) {
  const nextNodes = Array.from(nextArticle.childNodes);
  const previousNodes = Array.from(previousArticle.childNodes);
  for (let index = 0; index < prefixLength; index += 1) {
    // 增量计划已核对前缀长度，替换过程中两个节点快照保持稳定。
    const nextNode = nextNodes[index]!;
    const previousNode = previousNodes[index]!;
    nextNode.replaceWith(previousNode.cloneNode(true));
  }
}

async function preparePagedMedia(
  registry: ContentBlockRegistry,
  root: ParentNode,
  options: ContentBlockRunOptions,
  timings: Map<string, BlockTiming>
) {
  for (const [id, duration] of await registry.render(root, { ...options, phase: "measurement" })) {
    getBlockTiming(timings, id).renderMs += duration;
  }
  await waitForImages(root, undefined, options.signal);
  const media = await registry.collectMedia(root, options);
  prepareRegisteredMediaBackfillBlocks(media);
  for (const { extensionId, node, item } of media) {
    const timing = getBlockTiming(timings, extensionId);
    const fitStarted = performance.now();
    fitMediaBlock(item, options);
    timing.fitMs += performance.now() - fitStarted;
    const conversionStarted = performance.now();
    try {
      const replacement = item.finalize?.();
      if (replacement && item.visual.dataset.mediaBackfillVisual) {
        replacement.dataset.mediaBackfillVisual = "true";
      }
    } catch (error) {
      showContentBlockError(node, error);
    }
    timing.finalizeMs += performance.now() - conversionStarted;
  }
}

export class PagedDocumentRuntime {
  private activePreviewer: Previewer | undefined;
  private pagedIdentity = "";
  private pagedLastResult:
    | PagingResult
    | undefined;
  private pagedReferenceSequence = 0;
  private pagedSignatures: string[] = [];
  private pending = Promise.resolve();
  private request: AbortController | undefined;

  constructor(
    private readonly root: HTMLElement,
    private readonly contentBlocks = new ContentBlockRegistry()
  ) {
    this.root.dataset.pagingOutput = "true";
  }

  private disposeActivePreviewer() {
    if (!this.activePreviewer) {
      return;
    }

    this.activePreviewer.chunker.destroy();
    this.activePreviewer.polisher.destroy();
    this.activePreviewer = undefined;
  }

  private resetPagedState() {
    this.pagedIdentity = "";
    this.pagedLastResult = undefined;
    this.pagedSignatures = [];
  }

  async destroy() {
    this.request?.abort();
    this.request = undefined;
    await this.pending;
    this.clear();
  }

  private clear() {
    this.disposeActivePreviewer();
    this.resetPagedState();
    this.root.replaceChildren();
  }

  private createPagedReference() {
    this.pagedReferenceSequence += 1;
    return `paging-${this.pagedReferenceSequence}`;
  }

  private async continuePagination(
    previewer: Previewer,
    plan: Pick<
      IncrementalPaginationPlan,
      "invalidationPageIndex" | "startToken"
    >
  ) {
    const chunker = previewer.chunker;
    chunker.rendered = false;
    chunker.removePages(plan.invalidationPageIndex);
    await chunker.loadFonts();
    const rendered = await chunker.render(
      chunker.source,
      plan.startToken as PagedBreakToken | undefined
    );
    if (rendered.canceled) {
      throw new Error("Paged.js 增量分页被中断");
    }
    chunker.rendered = true;
    chunker.pagesArea.style.setProperty(
      "--pagedjs-page-count",
      String(chunker.total)
    );
    await chunker.hooks.afterRendered.trigger(
      chunker.pages,
      chunker
    );
    return chunker.total;
  }

  private async continueMediaBackfill(
    previewer: Previewer,
    shouldContinue: () => boolean
  ) {
    const source = previewer.chunker.source;
    const mediaIds = getMediaBackfillIdsInDocumentOrder(source);
    let candidates = new Map(
      findMediaBackfillCandidates(this.root).map((candidate) => [
        candidate.id,
        candidate
      ])
    );

    for (const mediaId of mediaIds) {
      if (!shouldContinue()) {
        break;
      }
      const candidate = candidates.get(mediaId);
      const sourceBlock = Array.from(
        source.querySelectorAll<HTMLElement>(
          "[data-media-backfill-id]"
        )
      ).find(
        (element) =>
          element.dataset.mediaBackfillId === mediaId
      );
      if (
        !candidate ||
        !sourceBlock ||
        sourceBlock.dataset.mediaBackfilled === "true"
      ) {
        continue;
      }

      const pageIndex = previewer.chunker.pages.findIndex(
        (page) =>
          Array.from(
            page.element.querySelectorAll<HTMLElement>(
              "[data-media-backfill-id]"
            )
          ).some(
            (element) =>
              element.dataset.mediaBackfillId === mediaId
          )
      );
      if (
        pageIndex < 0 ||
        applyMediaBackfillCandidates(source, [candidate]) === 0
      ) {
        continue;
      }

      const invalidationPageIndex = Math.max(0, pageIndex - 1);
      await this.continuePagination(previewer, {
        invalidationPageIndex,
        startToken:
          previewer.chunker.pages[invalidationPageIndex]
            ?.startToken
      });
      candidates = new Map(
        findMediaBackfillCandidates(this.root).map(
          (nextCandidate) => [
            nextCandidate.id,
            nextCandidate
          ]
        )
      );
    }

    return previewer.chunker.total;
  }

  /** 按提交顺序协调同一运行时的布局，取消过期请求。 */
  render(source: HTMLElement, options: PagingOptions = {}): Promise<PagingResult | undefined> {
    this.request?.abort();
    const request = new AbortController();
    this.request = request;
    const signal = options.signal ? AbortSignal.any([options.signal, request.signal]) : request.signal;
    const documentRef = this.root.ownerDocument;
    const content = documentRef.createDocumentFragment();
    const copy = documentRef.importNode(source, true);
    copy.dataset.pagingDocument = "true";
    content.append(copy);
    const payload: PageDocument = {
      config: structuredClone(options.page ?? createPageConfig()),
      ...(options.metadata && { metadata: { ...options.metadata } }),
      ...(options.fileName !== undefined && { fileName: options.fileName }),
      ...(options.cover && { cover: { ...options.cover } })
    };

    const result = this.pending.then(async () => {
      if (signal.aborted) return undefined;
      try {
        return await this.renderDocument(content, payload, options, signal);
      } catch (error) {
        this.clear();
        if (!signal.aborted) throw error;
        return undefined;
      }
    });
    this.pending = result.then(() => undefined, () => undefined);
    return result;
  }

  private async renderDocument(
    content: DocumentFragment,
    payload: PageDocument,
    options: PagingOptions,
    signal: AbortSignal
  ): Promise<PagingResult | undefined> {
    const totalStartedAt = performance.now();
    const shouldContinue = () => !signal.aborted;
    const setupStartedAt = performance.now();
    const documentRef = this.root.ownerDocument;
    const target = options.target ?? "preview";
    const css = options.styles ?? "";
    const styles = createDocumentStyles(options);
    const dimensions = getPageContentDimensions(payload.config);
    if (dimensions.width <= 0 || dimensions.height <= 0) {
      throw new RangeError("页边距之和必须小于纸张的宽度和高度");
    }
    validatePageAppearance(payload.config);
    documentRef.documentElement.dataset.renderTarget = target;
    if (payload.metadata?.language) documentRef.documentElement.lang = payload.metadata.language;
    if (payload.metadata?.title) documentRef.title = payload.metadata.title;

    const nextArticle = content.firstElementChild as HTMLElement;
    this.contentBlocks.identify(nextArticle);
    const nextSignatures = Array.from(
      nextArticle.childNodes
    ).map(createNodeSignature);
    const pagedIdentity = createPagedRenderIdentity(
      payload,
      options,
      this.contentBlocks.revision,
      nextArticle
    );
    const cachedSource = this.activePreviewer?.chunker.source;
    const cachedArticle = cachedSource
      ? getArticle(cachedSource)
      : undefined;
    const canReuse = target === "preview" && Boolean(cachedArticle) &&
      pagedIdentity === this.pagedIdentity;
    const prefixLength = canReuse
      ? findCommonPrefixLength(this.pagedSignatures, nextSignatures)
      : 0;

    if (
      canReuse &&
      this.pagedLastResult &&
      prefixLength === this.pagedSignatures.length &&
      prefixLength === nextSignatures.length
    ) {
      return this.pagedLastResult;
    }

    const incrementalPlan =
      cachedArticle && this.activePreviewer
        ? createIncrementalPaginationPlan(
            prefixLength,
            this.pagedSignatures.length,
            Array.from(cachedArticle.childNodes),
            this.activePreviewer.chunker.pages
          )
        : undefined;
    const incrementalPreviewer = incrementalPlan
      ? this.activePreviewer
      : undefined;

    if (incrementalPlan && cachedArticle) {
      replacePreparedPrefix(
        nextArticle,
        cachedArticle,
        incrementalPlan.prefixLength
      );
    } else {
      this.disposeActivePreviewer();
      this.resetPagedState();
      this.root.replaceChildren();
    }
    prepareCodeBlockPagination(nextArticle);
    const setupMs = performance.now() - setupStartedAt;

    const blockOptions: ContentBlockRunOptions = {
      target, ...dimensions, signal, configuration: options.blockConfiguration ?? {}
    };
    const mediaStartedAt = performance.now();
    const blockTimings = new Map<string, BlockTiming>();
    for (const [id, duration] of await this.contentBlocks.render(content, { ...blockOptions, phase: "before-measurement" })) {
      getBlockTiming(blockTimings, id).renderMs += duration;
    }
    if (!shouldContinue()) return undefined;
    if (this.contentBlocks.hasBlocks(content) ||
        content.querySelector("table, [data-semantic-region='cover'], p.md-inline-code-paragraph")) {
      const measurement = mountMeasurementContainer(
        documentRef, content, payload.config, options.measurementStyles ?? css, styles
      );
      try {
        await documentRef.fonts.ready;
        protectFittableInlineCodeParagraphs(measurement.host, dimensions.height);
        stabilizePagedTableColumns(measurement.host, dimensions.height, {
          fitToAvailableWidth: options.fitTablesToPageWidth ?? true
        });
        constrainSemanticCoversToPage(measurement.host, dimensions.height);
        await preparePagedMedia(this.contentBlocks, measurement.host, blockOptions, blockTimings);
      } finally {
        measurement.restore();
      }
    }
    const mediaMs = performance.now() - mediaStartedAt;
    const diagnostics = collectContentBlockDiagnostics(content);

    if (!shouldContinue()) {
      return undefined;
    }

    const resourceWaitStartedAt = performance.now();
    await documentRef.fonts.ready;
    await waitForImages(content, undefined, signal);
    if (!shouldContinue()) {
      return undefined;
    }
    const resourceWaitMs = performance.now() - resourceWaitStartedAt;

    const paginationStartedAt = performance.now();
    const stylesheets = [
      stylesheet(documentRef, styles.base, "document-base"),
      stylesheet(documentRef, css, "document-styles"),
      stylesheet(
        documentRef,
        styles.interaction,
        "document-interaction"
      ),
      stylesheet(
        documentRef,
        styles.geometry,
        "document-geometry"
      ),
      stylesheet(
        documentRef,
        buildPagedMediaCss(payload.config, payload, styles.documentSelector),
        "paged-media"
      ),
      // 分页意图到 Paged.js 可识别规则的映射（见 paged-break-control.ts）
      stylesheet(documentRef, pagedBreakControlCss, "paged-break-control")
    ];
    const paginateFully = async (sourceContent: DocumentFragment) => {
      // 重新分页用的源文档没有 data-ref，需要自己建立标题与分页结果的对应关系
      stampHeadingIdentities(sourceContent);
      const repaginationSource = sourceContent.cloneNode(
        true
      ) as DocumentFragment;
      let previewer = new Previewer();
      this.activePreviewer = previewer;
      let flow = await previewer.preview(
        sourceContent,
        stylesheets,
        this.root
      );
      /**
       * 销毁当前分页并基于 `repaginationSource` 重新分页。
       * 修复动作只修改 `repaginationSource`，每次重排都使用它的新副本。
       */
      const repaginate = async () => {
        previewer.chunker.destroy();
        previewer.polisher.destroy();
        previewer = new Previewer();
        this.activePreviewer = previewer;
        flow = await previewer.preview(
          repaginationSource.cloneNode(true) as DocumentFragment,
          stylesheets,
          this.root
        );
      };
      const invariants = createTableRowInvariants();
      if (!options.allowIncompleteTableGeometry) invariants.push(createStrandedHeadingInvariant());
      const invariantContext = {
        source: repaginationSource,
        rendered: this.root
      };
      /**
       * 修复可修复的不变量并重排；仍然违反的项抛出错误。
       * 调用方允许表格几何不完整时（DOCX 媒体测量）只做尽力修复。
       */
      const enforceInvariants = async () => {
        const result = await enforcePaginationInvariants({
          invariants,
          context: invariantContext,
          repaginate
        });
        const fatal = options.allowIncompleteTableGeometry
          ? []
          : result.unresolved.filter((item) => item.severity === "error");
        if (fatal.length > 0) {
          throw new Error(describeUnresolvedInvariants(fatal));
        }
      };

      await enforceInvariants();
      const mediaIds = getMediaBackfillIdsInDocumentOrder(
        repaginationSource
      );
      let mediaCandidates = new Map(
        findMediaBackfillCandidates(this.root).map(
          (candidate) => [candidate.id, candidate]
        )
      );
      let mediaBackfilled = false;
      for (const mediaId of mediaIds) {
        if (!shouldContinue()) {
          break;
        }
        const candidate = mediaCandidates.get(mediaId);
        if (
          !candidate ||
          applyMediaBackfillCandidates(repaginationSource, [
            candidate
          ]) === 0
        ) {
          continue;
        }

        await repaginate();
        mediaBackfilled = true;
        mediaCandidates = new Map(
          findMediaBackfillCandidates(this.root).map(
            (nextCandidate) => [
              nextCandidate.id,
              nextCandidate
            ]
          )
        );
      }
      // 媒体回填会改变版面，回填之后需要再确认一次不变量
      if (mediaBackfilled) {
        await enforceInvariants();
      }
      return flow.total;
    };

    if (incrementalPlan && incrementalPreviewer) {
      const fallbackContent = content.cloneNode(
        true
      ) as DocumentFragment;
      try {
        const source = incrementalPreviewer.chunker.source;
        const sourceArticle = getArticle(source);
        const preparedArticle = getArticle(content);
        if (!sourceArticle || !preparedArticle) {
          throw new Error("分页缓存缺少文档容器");
        }

        const sourceNodes = Array.from(
          sourceArticle.childNodes
        );
        for (
          let index = sourceNodes.length - 1;
          index >= incrementalPlan.prefixLength;
          index -= 1
        ) {
          sourceNodes[index]?.remove();
        }
        const preparedNodes = Array.from(
          preparedArticle.childNodes
        );
        for (const node of preparedNodes.slice(
          incrementalPlan.prefixLength
        )) {
          assignPagedSourceReferences(
            node,
            () => this.createPagedReference()
          );
          sourceArticle.append(node);
        }

        await incrementalPreviewer.chunker.hooks.afterParsed.trigger(
          source,
          incrementalPreviewer.chunker
        );
        await this.continuePagination(
          incrementalPreviewer,
          incrementalPlan
        );
        await this.continueMediaBackfill(
          incrementalPreviewer,
          shouldContinue
        );
      } catch {
        this.disposeActivePreviewer();
        this.resetPagedState();
        this.root.replaceChildren();
        await paginateFully(fallbackContent);
      }
    } else {
      await paginateFully(content);
    }
    const paginationMs = performance.now() - paginationStartedAt;

    if (!shouldContinue()) {
      this.disposeActivePreviewer();
      this.resetPagedState();
      this.root.replaceChildren();
      return undefined;
    }

    const finalizeStartedAt = performance.now();
    removeInheritedPagedSplitJustification(this.root);
    const pageSequence = classifyPagedPages(this.root, payload);
    applyPagedPageDecorations(this.root, payload, pageSequence);
    if (target === "pdf") {
      removeTrailingPdfPageBreak(this.root);
    }
    const finalizeMs = performance.now() - finalizeStartedAt;

    const result: PagingResult = {
      pageCount: pageSequence.physicalPageCount,
      sequence: pageSequence,
      contentBlockDiagnostics: diagnostics,
      blockTimings: Object.fromEntries(blockTimings),
      timings: {
        setupMs, mediaMs, resourceWaitMs, paginationMs, finalizeMs,
        totalMs: performance.now() - totalStartedAt
      }
    };
    if (target === "preview") {
      this.pagedIdentity = pagedIdentity;
      this.pagedSignatures = nextSignatures;
      this.pagedLastResult = result;
    } else {
      this.resetPagedState();
    }
    return result;
  }
}
