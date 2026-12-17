import { performance } from "node:perf_hooks";

export interface PagedPdfSummary {
  pageCount: number;
}

export interface PdfPrintSettings {
  background: boolean;
  scale: number;
}

export interface PdfPrintPlan {
  displayHeaderFooter: false;
  pageRanges: string;
  preferCSSPageSize: true;
  printBackground: boolean;
  scale: number;
}

export interface PdfSession<Input, Result extends PagedPdfSummary, Bytes extends Uint8Array> {
  prepare(signal?: AbortSignal): Promise<void>;
  render(input: Input, signal?: AbortSignal): Promise<Result>;
  print(plan: PdfPrintPlan, signal?: AbortSignal): Promise<Bytes>;
  close?(): Promise<void>;
}

export function createPdfPrintPlan(
  result: PagedPdfSummary, settings: PdfPrintSettings
): PdfPrintPlan {
  if (!Number.isSafeInteger(result.pageCount) || result.pageCount < 0) {
    throw new RangeError("分页回执的页数无效");
  }
  if (!Number.isFinite(settings.scale) || settings.scale <= 0) {
    throw new RangeError("PDF 打印比例无效");
  }
  return {
    displayHeaderFooter: false,
    pageRanges: `1-${Math.max(1, result.pageCount)}`,
    preferCSSPageSize: true,
    printBackground: settings.background,
    scale: settings.scale
  };
}

/** 在已选定的宿主会话里按顺序分页、打印，并在退出时清理请求资源。 */
export async function generatePagedPdf<Input, Result extends PagedPdfSummary, Bytes extends Uint8Array>(
  input: Input,
  settings: PdfPrintSettings,
  session: PdfSession<Input, Result, Bytes>,
  signal?: AbortSignal
) {
  let failed = false;
  const started = performance.now();
  try {
    signal?.throwIfAborted();
    await session.prepare(signal);
    signal?.throwIfAborted();
    const renderStarted = performance.now();
    const result = await session.render(input, signal);
    signal?.throwIfAborted();
    const printStarted = performance.now();
    const pdf = await session.print(createPdfPrintPlan(result, settings), signal);
    signal?.throwIfAborted();
    const printed = performance.now();
    return {
      pdf, result,
      timings: {
        navigationMs: renderStarted - started,
        documentRenderMs: printStarted - renderStarted,
        pdfPrintMs: printed - printStarted,
        totalMs: printed - started
      }
    };
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    try {
      await session.close?.();
    } catch (error) {
      if (!failed) throw error;
    }
  }
}
