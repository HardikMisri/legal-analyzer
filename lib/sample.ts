import en from "../samples/employment-contract.result.json";
import hi from "../samples/employment-contract.hi.result.json";
import { Analysis, Saved, type SavedAnalysis } from "./analysis/schema.ts";
import type { Language } from "./language.ts";

// Saved results for samples/employment-contract.pdf, so trying the sample uses no AI request.
export const SAMPLE = Saved.parse({ ...en, hi });

// The explanation in the chosen language, or in English while there is no Hindi one.
export const explained = (result: SavedAnalysis, language: Language): Analysis => (language === "hi" && result.hi) || result;

// The three clauses shown on the home page and beside the sign-in form.
export const PARTS = [
  ["4. TRAINING BOND", "If the Employee resigns"],
  ["7. NON-COMPETE AND NON-SOLICITATION", "The Employee shall not, for a period of two (2) years"],
  ["8. TERMINATION", "The Company may withhold"],
].map(([heading, start]) => ({ heading, n: SAMPLE.clauses.findIndex((c) => c.quote.startsWith(start)) }));
