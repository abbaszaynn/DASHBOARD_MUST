"use client";

import type { ReactNode } from "react";

// A4 portrait, in millimetres.
const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 14;
const MARGIN_TOP = 14;
const MARGIN_BOTTOM = 16;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const CONTENT_H = PAGE_H - MARGIN_TOP - MARGIN_BOTTOM;

// Width the document is laid out at before capture. Wide enough for the
// four-column tables, narrow enough that text stays legible on A4.
const RENDER_WIDTH = 820;
// Browsers refuse canvases much taller than ~32k px; stay under it.
const MAX_CANVAS_PX = 30000;

// Elements a page break must not cut through: lines of text, table rows,
// boxed blocks. Anything taller than most of a page is allowed to split.
const KEEP_TOGETHER = "p, li, tr, h1, h2, h3, dt, dd, a, .rounded-md, [data-pdf-keep]";

let fontCss: Promise<string> | null = null;

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/**
 * @font-face rules with the font files inlined, for the captured document.
 * The page loads Inter and Noto Nastaliq Urdu from Google Fonts; that
 * stylesheet is cross-origin, so html-to-image cannot read it itself. Only the
 * Latin and Arabic subsets are kept - everything the reports contain - which
 * keeps each PDF small.
 */
async function buildFontCss(): Promise<string> {
  const link = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]');
  if (!link) return "";
  const css = await fetch(link.href).then((r) => (r.ok ? r.text() : ""));
  const faces = css
    .split("/*")
    .slice(1)
    .map((chunk) => {
      const end = chunk.indexOf("*/");
      return { subset: chunk.slice(0, end).trim(), rule: chunk.slice(end + 2).trim() };
    })
    .filter((f) => f.subset === "latin" || f.subset === "arabic");

  const cache = new Map<string, Promise<string>>();
  const inline = async (rule: string) => {
    const urls = [...rule.matchAll(/url\((['"]?)(https:[^)'"]+)\1\)/g)].map((m) => m[2]);
    let out = rule;
    for (const url of urls) {
      if (!cache.has(url)) cache.set(url, fetch(url).then((r) => r.blob()).then(toDataUrl));
      out = out.split(url).join(await cache.get(url)!);
    }
    return out;
  };
  return (await Promise.all(faces.map((f) => inline(f.rule)))).join("\n");
}

/**
 * Render a React tree off screen, in the light "paper" palette, so it can be
 * captured without the dashboard flashing white for the user.
 */
async function renderOffscreen(node: ReactNode) {
  const [{ createRoot }, { flushSync }] = await Promise.all([import("react-dom/client"), import("react-dom")]);
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:-30000px;top:0;width:${RENDER_WIDTH}px;pointer-events:none;`;
  // The captured element must not itself be position:fixed or offset, or the
  // copy would be drawn outside its own frame - hence host + paper.
  const paper = document.createElement("div");
  paper.className = "pdf-paper";
  paper.style.width = `${RENDER_WIDTH}px`;
  host.appendChild(paper);
  document.body.appendChild(host);

  const root = createRoot(paper);
  flushSync(() => root.render(node));
  // Urdu evidence needs the Nastaliq face loaded before capture, or it falls
  // back to a generic Arabic font in the PDF.
  await Promise.allSettled([
    document.fonts.load('20px "Noto Nastaliq Urdu"', "اردو"),
    document.fonts.load('14px "Inter"'),
  ]);
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  return {
    el: paper,
    cleanup: () => {
      root.unmount();
      host.remove();
    },
  };
}

/** Vertical spans (CSS px from the top of `el`) that a page break must avoid. */
function keepTogetherSpans(el: HTMLElement, maxSpan: number): Array<[number, number]> {
  const top = el.getBoundingClientRect().top;
  const spans: Array<[number, number]> = [];
  el.querySelectorAll<HTMLElement>(KEEP_TOGETHER).forEach((node) => {
    const r = node.getBoundingClientRect();
    if (r.height > 0 && r.height < maxSpan) spans.push([r.top - top, r.bottom - top]);
  });
  return spans;
}

/** Latest y ≤ limit that does not fall inside any keep-together span. */
function findBreak(spans: Array<[number, number]>, start: number, limit: number, page: number): number {
  const floor = start + page * 0.5;
  for (let y = Math.floor(limit); y > floor; y--) {
    if (!spans.some(([t, b]) => t < y - 1 && y + 1 < b)) return y;
  }
  return limit;
}

/**
 * Render `node` as an A4 PDF and download it. Text is laid out by the browser
 * itself, so Urdu Nastaliq is shaped exactly as it appears on screen.
 */
export async function downloadPdf(node: ReactNode, filename: string, footerLabel: string) {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const { el, cleanup } = await renderOffscreen(node);
  try {
    const cssW = el.offsetWidth;
    const cssH = el.scrollHeight;
    const ratio = Math.max(1, Math.min(2, MAX_CANVAS_PX / cssH));

    fontCss ??= buildFontCss().catch(() => "");
    const embed = await fontCss;
    if (!embed) fontCss = null; // retry next time rather than caching a failure
    const canvas = await toCanvas(el, {
      pixelRatio: ratio,
      backgroundColor: "#ffffff",
      width: cssW,
      height: cssH,
      ...(embed ? { fontEmbedCSS: embed } : { skipFonts: true }),
    });

    const cssPerMm = cssW / CONTENT_W;
    const pageCss = CONTENT_H * cssPerMm;
    const spans = keepTogetherSpans(el, pageCss * 0.9);

    // Page boundaries in CSS px.
    const cuts: number[] = [0];
    while (cssH - cuts[cuts.length - 1] > pageCss) {
      const start = cuts[cuts.length - 1];
      cuts.push(findBreak(spans, start, start + pageCss, pageCss));
    }
    cuts.push(cssH);

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    const total = cuts.length - 1;
    const scale = canvas.width / cssW;

    for (let i = 0; i < total; i++) {
      if (i > 0) pdf.addPage();
      const sy = Math.round(cuts[i] * scale);
      const sh = Math.max(1, Math.round(cuts[i + 1] * scale) - sy);
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = sh;
      const ctx = slice.getContext("2d");
      if (!ctx) throw new Error("Canvas is not available in this browser.");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh);
      const hMm = sh / scale / cssPerMm;
      pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", MARGIN_X, MARGIN_TOP, CONTENT_W, hMm, undefined, "FAST");

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(110);
      pdf.setDrawColor(200);
      pdf.line(MARGIN_X, PAGE_H - MARGIN_BOTTOM + 4, PAGE_W - MARGIN_X, PAGE_H - MARGIN_BOTTOM + 4);
      pdf.text(`RESTRICTED  |  ${footerLabel}`, MARGIN_X, PAGE_H - MARGIN_BOTTOM + 9);
      pdf.text(`Page ${i + 1} of ${total}`, PAGE_W - MARGIN_X, PAGE_H - MARGIN_BOTTOM + 9, { align: "right" });
    }

    pdf.setProperties({
      title: footerLabel,
      subject: "Sentinel GB",
      creator: "Sentinel GB - Home & Prison Department, Gilgit-Baltistan",
    });
    pdf.save(filename);
  } finally {
    cleanup();
  }
}

/** Fetch a case's full dossier and download its case report as a PDF. */
export async function downloadCaseReportPdf(caseId: number) {
  const [{ api }, { CaseReportDocument }, { createElement }] = await Promise.all([
    import("@/lib/api"),
    import("@/components/cases/case-report-document"),
    import("react"),
  ]);
  const [dossier, ref] = await Promise.all([api.getCaseDossier(caseId), api.getLegalReference()]);
  if (dossier.error) throw new Error(dossier.message);
  const reportNo = dossier.reports.slice(-1)[0]?.report_no;
  const label = reportNo ? `Case Report ${reportNo}` : `Case #${caseId}`;
  await downloadPdf(
    createElement(CaseReportDocument, { dossier, departments: ref.departments }),
    `${reportNo ?? `case-${caseId}`}.pdf`,
    label
  );
}
