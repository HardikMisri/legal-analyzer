// Usage: node scripts/analyze.ts samples/employment-contract.pdf [--lang en|hi]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, extname } from "node:path";
import { analyze, inHindi } from "../lib/analysis/analyze.ts";
import { extension, TYPES } from "../lib/files.ts";
import { loadEnv } from "./env.ts";

loadEnv();
const [path, , langArg] = process.argv.slice(2);
if (!path) throw new Error("Usage: node scripts/analyze.ts <file> [--lang en|hi]");
const lang = langArg === "hi" ? "hi" : "en";

const mime = TYPES[extension(path)];
if (!mime) throw new Error("Use a PDF, DOCX, JPG or PNG");

const file = readFileSync(path);
const en = await analyze(file, mime);
const result = lang === "hi" ? await inHindi(file, mime, en) : en;
mkdirSync("samples/out", { recursive: true });
const out = `samples/out/${basename(path, extname(path))}.${lang}.json`;
writeFileSync(out, JSON.stringify(result, null, 2));
console.log(`${out}: ${result.clauses.length} clauses, overall risk ${result.overview.overall_risk}`);
