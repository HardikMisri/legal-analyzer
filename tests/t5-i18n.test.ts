// FR-2, FR-3: both languages say the same things, and a Hindi explanation can't change a quote or a risk rating. No AI requests.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createTranslator } from "next-intl";
import { hindiPrompt, hindiSchema, withHindi } from "../lib/analysis/hindi.ts";
import { Analysis } from "../lib/analysis/schema.ts";
import { deletes, reminder } from "../lib/expiry.ts";
import { MESSAGES } from "../lib/language.ts";

const flat = (o: object, at = ""): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [[at + k, v]] : flat(v, `${at}${k}.`)) as [string, string][]);
const en = flat(MESSAGES.en), hi = flat(MESSAGES.hi);
const load = (path: string) => Analysis.parse(JSON.parse(readFileSync(path, "utf8")));
const english = load("samples/employment-contract.result.json");

test("both languages have the same texts, none empty", () => {
  assert.deepEqual(hi.map(([k]) => k), en.map(([k]) => k));
  for (const [key, text] of [...en, ...hi]) assert.ok(text.trim(), key);
  for (const [key, text] of hi) assert.match(text, /[\u0900-\u097F]/, `${key} is not in Hindi`);
  for (const [key, text] of en) assert.doesNotMatch(text, /[\u0900-\u097F]/, key);
});

test("both languages fill in the same names, dates and numbers", () => {
  const values = { count: 41, days: 42, n: 43, high: 44, all: 45, page: 46, pages: 47, name: "<NAME>", date: "<DATE>", email: "<EMAIL>", first: "<ONE>", second: "<TWO>", height: "peek", risk: "high" };
  const tags = { pen: (s: string) => `<PEN>${s}`, b: (s: string) => `<BOLD>${s}` };
  const used = (locale: "en" | "hi", key: string) => {
    const t = createTranslator({ locale, messages: MESSAGES[locale], onError: (e) => { throw e; } });
    return ((t.markup as (k: string, v: object) => string)(key, { ...values, ...tags }).match(/<[A-Z]+>|\b4[1-7]\b/g) ?? []).sort();
  };
  for (const [key] of en) assert.deepEqual(used("hi", key), used("en", key), key);
});

test("Hindi uses the word Hardik chose for delete", () => {
  for (const [key, text] of hi) assert.doesNotMatch(text, /हट/, key); // नष्ट करें, not हटाएँ
});

test("dates and counts read naturally in Hindi", () => {
  const t = createTranslator({ locale: "hi", messages: MESSAGES.hi, namespace: "when" });
  const now = Date.parse("2026-12-22T10:00:00Z");
  assert.equal(deletes(t, "hi", "2026-12-25T10:00:00Z", true, now), "25 दिसंबर 2026 को अपने-आप नष्ट हो जाएगा");
  assert.equal(deletes(t, "hi", "2026-12-29T10:00:00Z", false, now), "7 दिन में नष्ट होगा, 29 दिसंबर 2026 को");
  assert.equal(reminder(t, "2026-12-23T10:00:00Z", 1, now), "1 दस्तावेज़ कल नष्ट हो जाएगा");
  assert.equal(reminder(t, "2026-12-24T10:00:00Z", 2, now), "2 दस्तावेज़ 2 दिन में नष्ट हो जाएँगे");
});

const words = (a: Analysis) => {
  const each = <T,>(letter: string, items: T[]) => Object.fromEntries(items.map((x, i) => [letter + i, x]));
  return {
    document_type: "हिन्दी", purpose: "हिन्दी", asks_of_you: each("a", a.asks_of_you), key_dates: each("d", a.key_dates),
    clauses: each("c", a.clauses.map(() => ({ meaning: "मतलब", why_it_matters: "क्यों", ask_or_check: "पूछें", risk: "standard", quote: "changed" }))),
    legal_terms: each("t", a.legal_terms.map(() => "मतलब")), missing_or_unusual: each("m", a.missing_or_unusual),
  };
};

test("Hindi keeps every quote and rating, even if the model tries to change them", () => {
  const result = Analysis.parse(withHindi(english, hindiSchema(english).parse(words(english)) as never));
  assert.deepEqual(result.clauses.map(({ quote, risk }) => ({ quote, risk })), english.clauses.map(({ quote, risk }) => ({ quote, risk })));
  assert.equal(result.overview.overall_risk, english.overview.overall_risk);
  assert.equal(result.clauses[0].meaning, "मतलब");
});

test("a Hindi answer that skips a clause is refused", () => {
  const short = words(english);
  delete short.clauses.c3;
  assert.equal(hindiSchema(english).safeParse(short).success, false);
});

test("a document without clauses, such as a resume, works too", () => {
  const resume: Analysis = { ...english, asks_of_you: [], clauses: [], legal_terms: [], missing_or_unusual: [] };
  const { document_type, purpose, key_dates } = words(resume);
  const result = withHindi(resume, hindiSchema(resume).parse({ document_type, purpose, key_dates }) as never);
  assert.deepEqual([result.clauses, result.asks_of_you], [[], []]);
  assert.doesNotMatch(hindiPrompt(resume), /CLAUSES\n/);
});

test("the sample has the same quotes and ratings in both languages", () => {
  const sample = load("samples/employment-contract.hi.result.json");
  assert.deepEqual(sample.clauses.map((c) => [c.quote, c.risk]), english.clauses.map((c) => [c.quote, c.risk]));
});
