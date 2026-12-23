import { z } from "zod";

// FR-3: the one result format. Gemini is asked to fill this exact JSON schema, and every reply is parsed with it.
const risk = z.enum(["high", "check", "term", "standard"]);

export const Analysis = z.object({
  overview: z.object({
    document_type: z.string(),
    parties: z.array(z.string()),
    purpose: z.string().describe("2 to 4 full sentences"),
    overall_risk: z.enum(["high", "medium", "low"]),
  }),
  asks_of_you: z.array(z.string()).describe("What the document requires the reader to do or pay, with amounts and deadlines; not advice"),
  key_dates: z.array(z.object({ label: z.string(), value: z.string() })),
  clauses: z.array(
    z.object({
      quote: z.string().describe("Exact text copied character for character from the document, in its original language"),
      meaning: z.string(),
      risk,
      why_it_matters: z.string(),
      ask_or_check: z.string(),
    }),
  ),
  legal_terms: z.array(z.object({ term: z.string(), meaning: z.string() })),
  missing_or_unusual: z.array(z.string()),
});

export type Analysis = z.infer<typeof Analysis>;

export const analysisJsonSchema = z.toJSONSchema(Analysis);

// What is saved for a document: the English result, and the Hindi one once somebody has asked for it.
export const Saved = Analysis.extend({ hi: Analysis.optional() });
export type SavedAnalysis = z.infer<typeof Saved>;
