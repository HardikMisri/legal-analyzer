// Finds quotes in a document that arrives in pieces: PDF text runs or DOCX paragraphs.
export type Piece = { run: number; from: number; to: number };

// PDFs differ from the quoted text in spacing, line-end hyphens, quote marks and ligatures, so those are ignored.
const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s\u00ad\u200b-\u200d\ufeff\p{Pd}]/gu, "").replace(/[\u2018\u2019\u201a`]/g, "'").replace(/[\u201c\u201d\u201e]/g, '"');

export function locate(quotes: string[], runs: string[]): (Piece[] | null)[] {
  let text = "";
  const from: [run: number, start: number, end: number][] = []; // where each character of `text` came from
  runs.forEach((run, r) => {
    let at = 0;
    for (const c of run) {
      for (const p of plain(c)) { text += p; for (let i = 0; i < p.length; i++) from.push([r, at, at + c.length]); }
      at += c.length;
    }
  });
  const next = new Map<string, number>(); // a clause that is quoted twice is matched to its next occurrence
  return quotes.map((quote) => {
    const q = plain(quote);
    if (q.length < 4) return null;
    let at = text.indexOf(q, next.get(q) ?? 0);
    if (at < 0) at = text.indexOf(q);
    if (at < 0) return null;
    next.set(q, at + q.length);
    const pieces: Piece[] = [];
    for (const [run, start, end] of from.slice(at, at + q.length)) {
      const last = pieces.at(-1);
      if (last?.run === run) last.to = end;
      else pieces.push({ run, from: start, to: end });
    }
    return pieces;
  });
}
