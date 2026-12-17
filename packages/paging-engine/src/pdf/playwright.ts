import { type PagedPdfSummary, type PdfPrintPlan, type PdfSession } from "./index.js";

export interface PlaywrightPdfPrintOptions extends PdfPrintPlan {
  margin: { top: string; right: string; bottom: string; left: string };
}

interface PlaywrightPage<Bytes extends Uint8Array> {
  pdf(options: PlaywrightPdfPrintOptions): Promise<Bytes>;
}

export function createPlaywrightPdfSession<
  Input, Result extends PagedPdfSummary, Bytes extends Uint8Array, Page extends PlaywrightPage<Bytes>
>(options: {
  createPage(): Promise<Page>;
  preparePage(page: Page, signal?: AbortSignal): Promise<void>;
  renderPage(page: Page, input: Input, signal?: AbortSignal): Promise<Result>;
  close?: () => Promise<void>;
}): PdfSession<Input, Result, Bytes> {
  let page: Page | undefined;
  function ready() {
    if (!page) throw new Error("Playwright 打印页尚未准备");
    return page;
  }
  return {
    async prepare(signal) {
      page = await options.createPage();
      await options.preparePage(page, signal);
    },
    async render(input, signal) {
      return options.renderPage(ready(), input, signal);
    },
    async print(plan) {
      return ready().pdf({
        ...plan, margin: { top: "0", right: "0", bottom: "0", left: "0" }
      });
    },
    ...(options.close && { close: options.close })
  };
}
