// Finds quotes in a document that arrives in pieces: PDF text runs or DOCX paragraphs.
export type Piece = { run: number; from: number; to: number };

// PDFs differ from the quoted text in spacing, line-end hyphens, quote marks and ligatures, so those are ignored.
const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[\s\u00ad\u200b-\u200d\ufeff\p{Pd}]/gu, "").replace(/[\u2018\u2019\u201a`]/g, "'").replace(/[\u201c\u201d\u201e]/g, '"');

// The text inside Hindi PDFs often lacks letters that the page shows ("रा श" for "राशि"), while the quote has the right words.
// So a Hindi quote may also match the most similar stretch of text: at least 65% alike, with every number the same.
// On samples/hindi-legal-notice.pdf the right places are 72 to 93% alike and unrelated sentences at most 53%.
// ponytail: compares every letter with every letter; fine for ordinary documents, search page by page if very long ones feel slow
function closest(q: string, text: string): [from: number, to: number] | null {
  if (!/[\u0900-\u097f]/.test(q)) return null;
  const width = text.length + 1;
  let cost = new Uint32Array(width), start = Uint32Array.from({ length: width }, (_, j) => j); // edits so far, and where that match began
  for (let i = 1; i <= q.length; i++) {
    const c = new Uint32Array(width), s = new Uint32Array(width);
    c[0] = i;
    for (let j = 1; j < width; j++) {
      const swap = cost[j - 1] + (q[i - 1] === text[j - 1] ? 0 : 1), skip = cost[j] + 1, extra = c[j - 1] + 1;
      if (swap <= skip && swap <= extra) { c[j] = swap; s[j] = start[j - 1]; }
      else if (skip <= extra) { c[j] = skip; s[j] = start[j]; }
      else { c[j] = extra; s[j] = s[j - 1]; }
    }
    cost = c; start = s;
  }
  let to = 0;
  for (let j = 1; j < width; j++) if (cost[j] < cost[to]) to = j;
  const numbers = (x: string) => x.match(/\p{Nd}+/gu)?.join(" ") ?? "";
  return cost[to] <= q.length * 0.35 && numbers(text.slice(start[to], to)) === numbers(q) ? [start[to], to] : null;
}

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
    const [begin, stop] = at < 0 ? closest(q, text) ?? [0, 0] : [at, at + q.length];
    if (!stop) return null;
    next.set(q, stop);
    const pieces: Piece[] = [];
    for (const [run, start, end] of from.slice(begin, stop)) {
      const last = pieces.at(-1);
      if (last?.run === run) last.to = end;
      else pieces.push({ run, from: start, to: end });
    }
    return pieces;
  });
}
