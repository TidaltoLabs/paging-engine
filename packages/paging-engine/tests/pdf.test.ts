import { describe, expect, it, vi } from "vitest";
import { createPdfPrintPlan, generatePagedPdf, type PdfSession } from "../src/pdf/index.js";
import { createPlaywrightPdfSession } from "../src/pdf/playwright.js";
import { createElectronPdfSession, createElectronPrintOptions } from "../src/pdf/electron.js";

const settings = { background: true, scale: 0.8 };
const pdf = Buffer.from("%PDF-");
const result = { pageCount: 3, unreachable: [] };
const input = "文档";

function createSession() {
  return {
    prepare: vi.fn(async () => {}),
    render: vi.fn(async (_input: string) => result),
    print: vi.fn(async () => pdf),
    close: vi.fn(async () => {})
  } satisfies PdfSession<string, typeof result, Buffer>;
}

describe("共用打印会话", () => {
  it("按印刷就绪顺序保留渲染回执与页式数据，并清理会话", async () => {
    const session = createSession();
    const signal = new AbortController().signal;
    const printed = await generatePagedPdf(input, settings, session, signal);
    expect(printed.result).toBe(result);
    expect(printed.pdf).toBe(pdf);
    expect(printed.timings.navigationMs).toBeGreaterThanOrEqual(0);
    expect(printed.timings.totalMs).toBeGreaterThanOrEqual(0);
    expect(session.prepare).toHaveBeenCalledWith(signal);
    expect(session.render).toHaveBeenCalledWith(input, signal);
    expect(session.print).toHaveBeenCalledWith({
      displayHeaderFooter: false, pageRanges: "1-3", preferCSSPageSize: true,
      printBackground: true, scale: 0.8
    }, signal);
    expect(session.close).toHaveBeenCalledOnce();
    expect(session.prepare.mock.invocationCallOrder[0]).toBeLessThan(session.render.mock.invocationCallOrder[0]!);
    expect(session.render.mock.invocationCallOrder[0]).toBeLessThan(session.print.mock.invocationCallOrder[0]!);
  });

  it.each(["initial", "prepare", "render", "print"] as const)(
    "取消于 %s 时交回明确错误并释放会话",
    async stage => {
      const abort = new AbortController();
      const session = createSession();
      const cancel = () => abort.abort(new Error("导出已取消"));
      if (stage === "initial") cancel();
      if (stage === "prepare") session.prepare.mockImplementationOnce(async () => { cancel(); });
      if (stage === "render") session.render.mockImplementationOnce(async () => { cancel(); return result; });
      if (stage === "print") session.print.mockImplementationOnce(async () => { cancel(); return pdf; });
      await expect(generatePagedPdf(input, settings, session, abort.signal)).rejects.toThrow("导出已取消");
      expect(session.close).toHaveBeenCalledOnce();
      if (stage !== "print") expect(session.print).not.toHaveBeenCalled();
    }
  );

  it("打印失败仍清理，清理失败时保留原始错误", async () => {
    const failure = createSession();
    failure.print.mockRejectedValueOnce(new Error("打印失败"));
    failure.close.mockRejectedValueOnce(new Error("清理失败"));
    await expect(generatePagedPdf(input, settings, failure)).rejects.toThrow("打印失败");
    expect(failure.close).toHaveBeenCalledOnce();
    failure.close.mockRejectedValueOnce(new Error("清理失败"));
    await expect(generatePagedPdf(input, settings, failure)).rejects.toThrow("清理失败");
  });

  it("无页面时仍要求打印一页，并拒绝不合法的配置", () => {
    expect(createPdfPrintPlan({ pageCount: 0 }, settings).pageRanges).toBe("1-1");
    expect(() => createPdfPrintPlan({ pageCount: -1 }, settings)).toThrow("页数无效");
    expect(() => createPdfPrintPlan({ pageCount: 1.5 }, settings)).toThrow("页数无效");
    expect(() => createPdfPrintPlan(result, { ...settings, scale: Infinity })).toThrow("打印比例无效");
    expect(() => createPdfPrintPlan(result, { ...settings, scale: 0 })).toThrow("打印比例无效");
  });
});

it("Playwright 接收 CSS 纸张和字符串零边距", async () => {
  const page = { pdf: vi.fn(async () => pdf) };
  const close = vi.fn(async () => {});
  const driver = createPlaywrightPdfSession<string, typeof result, Buffer, typeof page>({
    createPage: async () => page,
    preparePage: async () => {},
    renderPage: async (_page, source) => { expect(source).toBe(input); return result; },
    close
  });
  await expect(driver.render(input)).rejects.toThrow("打印页尚未准备");
  await expect(generatePagedPdf(input, settings, driver)).resolves.toMatchObject({ pdf, result });
  expect(page.pdf).toHaveBeenCalledWith(expect.objectContaining({
    margin: { top: "0", right: "0", bottom: "0", left: "0" }
  }));
  expect(close).toHaveBeenCalledOnce();
  const detached = createPlaywrightPdfSession({
    createPage: async () => page, preparePage: async () => {}, renderPage: async () => result
  });
  await expect(generatePagedPdf(undefined, settings, detached)).resolves.toMatchObject({ pdf });
});

it("Electron 接收 CSS 纸张和数值零边距，也可直接生成打印选项", async () => {
  const electronOptions = createElectronPrintOptions(result, settings);
  expect(electronOptions.margins).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  const printToPDF = vi.fn(async () => pdf);
  const options = { prepare: async () => {}, render: async () => result, printToPDF };
  await expect(generatePagedPdf(input, settings, createElectronPdfSession(options))).resolves.toMatchObject({ pdf });
  expect(printToPDF).toHaveBeenCalledWith(electronOptions, undefined);
  const close = vi.fn(async () => {});
  await generatePagedPdf(input, settings, createElectronPdfSession({ ...options, close }));
  expect(close).toHaveBeenCalledOnce();
});
