import { createPdfPrintPlan, type PagedPdfSummary, type PdfPrintPlan, type PdfPrintSettings, type PdfSession } from "./index.js";

export interface ElectronPdfPrintOptions extends PdfPrintPlan {
  margins: { top: number; right: number; bottom: number; left: number };
}

function withMargins(plan: PdfPrintPlan): ElectronPdfPrintOptions {
  return { ...plan, margins: { top: 0, right: 0, bottom: 0, left: 0 } };
}

export function createElectronPrintOptions(
  result: PagedPdfSummary, settings: PdfPrintSettings
): ElectronPdfPrintOptions {
  return withMargins(createPdfPrintPlan(result, settings));
}

export function createElectronPdfSession<Input, Result extends PagedPdfSummary, Bytes extends Uint8Array>(
  options: {
    prepare(signal?: AbortSignal): Promise<void>;
    render(input: Input, signal?: AbortSignal): Promise<Result>;
    printToPDF(plan: ElectronPdfPrintOptions, signal?: AbortSignal): Promise<Bytes>;
    close?: () => Promise<void>;
  }
): PdfSession<Input, Result, Bytes> {
  return {
    prepare: options.prepare,
    render: options.render,
    print: (plan, signal) => options.printToPDF(withMargins(plan), signal),
    ...(options.close && { close: options.close })
  };
}
