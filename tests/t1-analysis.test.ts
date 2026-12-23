// AC-1: each of the 4 sample documents returns valid FR-3 JSON whose quotes can be found in the document.
// Live test: 6 requests to the selected model, in parallel.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { analyze, inHindi } from "../lib/analysis/analyze.ts";
import type { Analysis } from "../lib/analysis/schema.ts";
import type { Language } from "../lib/language.ts";
import { loadEnv } from "../scripts/env.ts";

loadEnv();
const norm = (s: string) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
mkdirSync("samples/out", { recursive: true });

async function run(name: string, lang: Language): Promise<Analysis> {
  const file = readFileSync(`samples/${name}.pdf`);
  const en = await analyze(file, "application/pdf"); // throws if JSON is invalid
  const result = lang === "hi" ? await inHindi(file, "application/pdf", en) : en;
  writeFileSync(`samples/out/${name}.${lang}.json`, JSON.stringify(result, null, 2));

  const text = norm(readFileSync(`samples/${name}.txt`, "utf8"));
  assert.ok(result.clauses.length >= 3, "expected at least 3 clauses");
  assert.ok(result.clauses.some((c) => c.risk === "high"), "every sample has deliberate high-risk clauses");
  assert.ok(result.missing_or_unusual.length <= 6, "missing_or_unusual must stay short");
  const sentences = result.overview.purpose.split(/[.।!?](?:\s|$)/).filter((s) => s.trim().length > 15);
  assert.ok(sentences.length >= 2, `the summary needs at least 2 sentences, got: ${result.overview.purpose}`);
  for (const item of [...result.asks_of_you, ...result.missing_or_unusual]) assert.match(item, /^[\p{L}\p{N}₹"“'(]/u, "no stray marks at the start");
  const missing = result.clauses.filter((c) => !text.includes(norm(c.quote))).map((c) => c.quote);
  assert.deepEqual(missing, [], "quotes must be exact so T3 can highlight them");
  return result;
}

describe("samples", { concurrency: true }, () => {
  test("employment-contract", async () => { await run("employment-contract", "en"); });
  test("loan-agreement", async () => { await run("loan-agreement", "en"); });

  test("vendor-msa", async () => {
    const { clauses } = await run("vendor-msa", "en");
    const cap = clauses.find((c) => norm(c.quote).includes("one (1) month preceding"));
    assert.equal(cap?.risk, "high", "the client's one-month liability cap is high risk for the vendor");
  });

  test("legal-notice", async () => {
    const asks = (await run("legal-notice", "en")).asks_of_you.join(" ");
    assert.match(asks, /1,28,000/, "the payment demand is listed");
    assert.match(asks, /vacate|possession|leave|move out/i, "the demand to vacate is listed");
  });

  test("legal-notice in Hindi", async () => {
    const result = await run("legal-notice", "hi");
    const asks = result.asks_of_you.join(" ");
    assert.match(result.overview.purpose, /[\u0900-\u097F]/, "explanation is in Hindi");
    assert.match(asks, /1,28,000|१,२८,०००/, "the payment demand is listed");
    assert.match(asks, /खाली|कब्ज़ा|कब्जा/, "the demand to vacate is listed");
  });
});
