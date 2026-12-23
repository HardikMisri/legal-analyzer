"use client";

import { useTranslations } from "next-intl";
import type { PDFPageProxy } from "pdfjs-dist";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { extension } from "../lib/files.ts";
import { locate, type Piece } from "../lib/locate.ts";
import type { Clause } from "./risk.tsx";

type Box = { left: number; top: number; width: number; height: number }; // per cent of the page
type Page = { page: PDFPageProxy; ratio: number; text: string; hits: { clause: number; boxes: Box[] }[] };
type Doc = { kind: "pdf"; pages: Page[]; margin: number; gutter: number; found: boolean[] | null } | { kind: "docx"; paragraphs: string[]; pieces: (Piece[] | null)[] } | { kind: "photo"; url: string } | { kind: "failed" };
type Props = { file: Blob | string; name: string; clauses: Clause[]; current: number | null; onPick: (clause: number) => void; onFound: (found: boolean[] | null) => void };

const PAGE_WIDTH = 760;
const LABEL_ROOM = 9; // per cent of the page width that the risk labels need

export function DocumentView({ file, name, clauses, current, onPick, onFound }: Props) {
  const t = useTranslations("view");
  const tag = useTranslations("tag");
  const label = useTranslations("risk");
  const [doc, setDoc] = useState<Doc>();
  const [zoom, setZoom] = useState(1);
  const [room, setRoom] = useState(0);
  const view = useRef<HTMLElement>(null);

  useEffect(() => {
    let live = true;
    let close = () => {};
    open(file, name, clauses).then(([opened, closer]) => {
      if (!live) return closer();
      close = closer;
      setDoc(opened);
      onFound(opened.kind === "pdf" ? opened.found : opened.kind === "docx" ? opened.pieces.map(Boolean) : null);
    }).catch(() => { if (live) { setDoc({ kind: "failed" }); onFound(null); } });
    return () => { live = false; close(); };
  }, [file, name, clauses, onFound]);

  useLayoutEffect(() => {
    const watch = new ResizeObserver(([e]) => setRoom(e.contentRect.width));
    watch.observe(view.current!);
    return () => watch.disconnect();
  }, []);

  const noHighlights = doc?.kind === "photo" || (doc?.kind === "pdf" && !doc.found);
  let n = 0; // order in which highlights are drawn in
  return (
    <main className="doc" ref={view} aria-label={t("label")} tabIndex={0} aria-busy={!doc}>
      {!doc && <p className="note" role="status">{t("opening")}</p>}
      {doc?.kind === "failed" && <p className="note">{t("failed")}</p>}
      {noHighlights && <p className="note">{t("noHighlights")}</p>}
      {doc?.kind === "photo" && <img className="photo" src={doc.url} alt={name} />}
      {doc?.kind === "docx" && <Paragraphs {...doc} clauses={clauses} current={current} onPick={onPick} />}
      {doc?.kind === "pdf" && room > 0 && (
        <>
          <div className="zoom">
            <button aria-label={t("zoomOut")} disabled={zoom === 1} onClick={() => setZoom(zoom - 0.5)}>−</button>
            <button aria-label={t("zoomIn")} disabled={zoom === 3} onClick={() => setZoom(zoom + 0.5)}>+</button>
          </div>
          {doc.pages.map((p, i) => (
            <PageView key={i} {...p} gutter={doc.gutter} width={Math.min(room, PAGE_WIDTH) * zoom} label={t("page", { page: i + 1, pages: doc.pages.length })}>
              {p.hits.filter((h) => clauses[h.clause].risk !== "standard" || h.clause === current).map(({ clause, boxes }) => {
                const { risk, quote } = clauses[clause];
                const wide = (x: number) => (x * (100 - doc.gutter)) / 100;
                const look = (b: Box) => ({ left: `${doc.gutter + wide(b.left)}%`, top: `${b.top}%`, width: `${wide(b.width)}%`, height: `${b.height}%`, "--n": n }) as React.CSSProperties;
                n++;
                return [
                  <span key={`${clause}t`} className={`tag ${risk}`} aria-hidden="true" style={{ top: `${boxes[0].top}%`, right: `${101 - doc.gutter - wide(doc.margin)}%` }}>{risk !== "standard" && tag(risk)}</span>,
                  ...boxes.map((b, k) => k === 0
                    ? <button key={`${clause}-0`} className={`pen hl ${risk}`} data-clause={clause} data-on={clause === current} aria-pressed={clause === current} aria-label={`${label(risk)}: ${quote}`} style={look(b)} onClick={() => onPick(clause)} />
                    : <span key={`${clause}-${k}`} className={`pen hl ${risk}`} data-on={clause === current} aria-hidden="true" style={look(b)} onClick={() => onPick(clause)} />),
                ];
              })}
            </PageView>
          ))}
        </>
      )}
    </main>
  );
}

function Paragraphs({ paragraphs, pieces, clauses, current, onPick }: { paragraphs: string[]; pieces: (Piece[] | null)[]; clauses: Clause[]; current: number | null; onPick: (c: number) => void }) {
  const tag = useTranslations("tag");
  const label = useTranslations("risk");
  const marks = useMemo(() => pieces.flatMap((list, clause) => (list ?? []).map((p, k) => ({ ...p, clause, first: k === 0 }))).sort((a, b) => a.run - b.run || a.from - b.from), [pieces]);
  let n = 0;
  return (
    <div className="paper">
      {paragraphs.map((text, run) => {
        const parts: ReactNode[] = [];
        let at = 0;
        for (const m of marks) {
          const { risk, quote } = clauses[m.clause];
          if (m.run !== run || m.from < at || (risk === "standard" && m.clause !== current)) continue; // overlapping quotes: the first one keeps the highlight
          parts.push(text.slice(at, m.from));
          if (m.first) parts.push(<span key={`t${m.from}`} className={`tag ${risk}`} aria-hidden="true">{risk !== "standard" && tag(risk)}</span>);
          const pick = () => onPick(m.clause);
          parts.push(
            <mark key={m.from} className={`pen ${risk}`} data-clause={m.clause} aria-current={m.clause === current} aria-label={`${label(risk)}: ${quote}`} role="button" tabIndex={0} style={{ "--n": n++ } as React.CSSProperties}
              onClick={pick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}>{text.slice(m.from, m.to)}</mark>,
          );
          at = m.to;
        }
        parts.push(text.slice(at));
        return <p key={run}>{parts}</p>;
      })}
    </div>
  );
}

// Draws a page only when it is near the screen, so long PDFs stay light.
function PageView({ page, ratio, gutter, width, label, text, children }: Page & { gutter: number; width: number; label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "1000px" });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const target = canvas.current;
    if (!near || !target) return;
    const inner = (width * (100 - gutter)) / 100;
    const sharp = Math.min(devicePixelRatio, 2, 2400 / inner);
    const viewport = page.getViewport({ scale: (inner * sharp) / page.getViewport({ scale: 1 }).width });
    target.width = viewport.width;
    target.height = viewport.height;
    const task = page.render({ canvas: target, viewport });
    task.promise.catch(() => {}); // cancelled when the size changes or the page scrolls away
    return () => task.cancel();
  }, [near, page, width, gutter]);

  return (
    <div className="page" ref={box} style={{ width, aspectRatio: (ratio * 100) / (100 - gutter) }}>
      {near && <canvas key={width} ref={canvas} style={{ marginLeft: `${gutter}%`, width: `${100 - gutter}%` }} role="img" aria-label={label} />}
      <p className="sr">{text}</p>
      {children}
    </div>
  );
}

async function open(file: Blob | string, name: string, clauses: Clause[]): Promise<[Doc, () => void]> {
  const type = extension(name);
  const blob = typeof file === "string" ? await (await fetch(file)).blob() : file;
  const quotes = clauses.map((c) => c.quote);

  if (type === "docx") {
    const mammoth = await import("mammoth/mammoth.browser.js");
    const { value } = await mammoth.default.extractRawText({ arrayBuffer: await blob.arrayBuffer() });
    const paragraphs = value.split(/\n+/).filter((p) => p.trim());
    return [{ kind: "docx", paragraphs, pieces: locate(quotes, paragraphs) }, () => {}];
  }
  if (type !== "pdf") {
    const url = URL.createObjectURL(blob);
    return [{ kind: "photo", url }, () => URL.revokeObjectURL(url)];
  }

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs"); // the legacy build also runs on older phones
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).href;
  const loading = pdfjs.getDocument({ data: await blob.arrayBuffer() });
  const pdf = await loading.promise;
  const pen = document.createElement("canvas").getContext("2d")!;

  const runs: { text: string; page: number; box: (from: number, to: number) => Box }[] = [];
  const pages: Page[] = [];
  let margin = 100;
  for (let p = 0; p < pdf.numPages; p++) {
    const page = await pdf.getPage(p + 1);
    const viewport = page.getViewport({ scale: 1 });
    const { items, styles } = await page.getTextContent();
    for (const item of items) {
      if (!("str" in item) || !item.str) continue;
      const [, , , , x, y] = item.transform as number[];
      const h = item.height || Math.hypot(item.transform[2], item.transform[3]);
      // ponytail: places part of a run by measuring it in a similar font, and assumes level text; use PDF.js's text layer if highlights drift
      const share = (to: number) => { pen.font = `20px ${styles[item.fontName]?.fontFamily ?? "serif"}`; return (pen.measureText(item.str.slice(0, to)).width / (pen.measureText(item.str).width || 1)) * item.width; };
      runs.push({ text: item.str, page: p, box: (from, to) => {
        const [x1, y1] = viewport.convertToViewportPoint(x + share(from), y - h * 0.22);
        const [x2, y2] = viewport.convertToViewportPoint(x + share(to), y + h * 0.82);
        return { left: (Math.min(x1, x2) / viewport.width) * 100, top: (Math.min(y1, y2) / viewport.height) * 100, width: (Math.abs(x2 - x1) / viewport.width) * 100, height: (Math.abs(y2 - y1) / viewport.height) * 100 };
      } });
    }
    const own = runs.filter((r) => r.page === p && r.text.trim());
    for (const r of own) margin = Math.min(margin, r.box(0, 1).left);
    pages.push({ page, ratio: viewport.width / viewport.height, text: own.map((r) => r.text).join(" "), hits: [] });
  }

  const scanned = runs.map((r) => r.text).join("").trim().length <= 100; // the same rule as lib/analysis/read.ts
  const found = scanned ? null : locate(quotes, runs.map((r) => r.text));
  found?.forEach((pieces, clause) => {
    for (const { run, from, to } of pieces ?? []) {
      if (!runs[run].text.slice(from, to).trim()) continue;
      const { page, box } = runs[run];
      const b = box(from, to);
      let hit = pages[page].hits.at(-1);
      if (hit?.clause !== clause) pages[page].hits.push((hit = { clause, boxes: [] }));
      const last = hit.boxes.at(-1);
      if (last && Math.abs(last.top - b.top) < last.height / 2 && b.left >= last.left) last.width = Math.max(last.width, b.left + b.width - last.left); // same line: one stroke
      else hit.boxes.push(b);
    }
  });
  margin = Math.max(margin, 0);
  const gutter = found && margin < LABEL_ROOM ? LABEL_ROOM - margin : 0; // narrow margins get extra white paper on the left
  return [{ kind: "pdf", pages, margin, gutter, found: found?.map(Boolean) ?? null }, () => { loading.destroy(); }];
}
