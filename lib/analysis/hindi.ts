import { z } from "zod";
import type { Analysis } from "./schema.ts";

// FR-3: the English result decides the clauses, quotes and ratings. The model only fills in Hindi wording, one entry for
// each English one, and that wording is put into a copy of the English result. So the two can never disagree about a risk.
const words = z.string().min(1);
const each = <T extends z.ZodType>(items: unknown[], letter: string, shape: T) => z.object(Object.fromEntries(items.map((_, i) => [`${letter}${i}`, shape])));

// Empty lists are left out of the schema: a letter or resume has no clauses to ask about.
export const hindiSchema = (en: Analysis) => shape(en).omit(Object.fromEntries((["asks_of_you", "key_dates", "clauses", "legal_terms", "missing_or_unusual"] as const).filter((k) => !en[k].length).map((k) => [k, true])) as {});
const shape = (en: Analysis) => z.object({
  document_type: words,
  purpose: words,
  asks_of_you: each(en.asks_of_you, "a", words),
  key_dates: each(en.key_dates, "d", z.object({ label: words, value: words })),
  clauses: each(en.clauses, "c", z.object({ meaning: words, why_it_matters: words, ask_or_check: words })),
  legal_terms: each(en.legal_terms, "t", words),
  missing_or_unusual: each(en.missing_or_unusual, "m", words),
});
export type HindiWords = z.infer<ReturnType<typeof shape>>;

export const withHindi = (en: Analysis, hi: HindiWords): Analysis => ({
  overview: { ...en.overview, document_type: hi.document_type, purpose: hi.purpose },
  asks_of_you: en.asks_of_you.map((_, i) => hi.asks_of_you[`a${i}`]),
  key_dates: en.key_dates.map((_, i) => hi.key_dates[`d${i}`]),
  clauses: en.clauses.map(({ quote, risk }, i) => ({ quote, risk, ...hi.clauses[`c${i}`] })),
  legal_terms: en.legal_terms.map(({ term }, i) => ({ term, meaning: hi.legal_terms[`t${i}`] })),
  missing_or_unusual: en.missing_or_unusual.map((_, i) => hi.missing_or_unusual[`m${i}`]),
});

const list = (title: string, letter: string, items: string[]) => (items.length ? `\n\n${title}\n${items.map((item, i) => `${letter}${i} ${item}`).join("\n")}` : "");

export const hindiPrompt = (en: Analysis) => `You explain a document in Hindi (Devanagari) to a person in India who was handed it and is not a lawyer.
What to explain and the risk ratings are already decided. Read the document, then write the Hindi for each numbered item and fill the JSON schema.
- Write the everyday Hindi an educated friend would speak: short, natural sentences. Write English words in Devanagari too, except names and short forms such as GST. Not official or Sanskritised Hindi, and not a word-for-word translation. Prefer नोटिस, सैलरी, बोनस, ओवरटाइम, कोर्ट, ट्रेनिंग, ट्रांसफ़र, हर्जाना, छुट्टी, नौकरी से निकालना, गलत व्यवहार, सीमा over चर वेतन, कदाचार, क्षतिपूर्ति, स्थानांतरण, देयता, सप्ताहांत.
- Address the reader as आप: the reader is the person who was handed the document, even where a clause says "the Borrower" or "the Employee". ask_or_check says what to ask or check, for example "पूछें कि ...".
- meaning: say what the clause means for the reader in one or two short sentences. Don't translate the clause.
- What the other side only claims must stay a claim, for example "मकान मालिक का कहना है कि ...". Never state it as a fact.
- Be exact about who must do what, by when, and before or after which event. Keep every amount, number and date, with digits 0-9 and month names in Hindi. Say रुपये for Rs.
- Never add a detail the document does not state, and never guess a name whose letters look incomplete: use the role instead, such as वकील.
- document_type: the everyday name, in Hindi only. purpose: 2 to 4 full sentences: what the document does, the main money and dates, and who it favours.
- legal_terms: explain the term simply in one sentence.

The document is a ${en.overview.document_type.replace(/_/g, " ")}. In English, its purpose is: ${en.overview.purpose}${
  list("CLAUSES", "c", en.clauses.map((c) => `[${c.risk}] ${c.quote}\n   In short: ${c.meaning}`))}${
  list("WHAT IT ASKS OF THE READER", "a", en.asks_of_you)}${
  list("KEY DATES", "d", en.key_dates.map((d) => `${d.label}: ${d.value}`))}${
  list("LEGAL TERMS", "t", en.legal_terms.map((t) => t.term))}${
  list("MISSING OR UNUSUAL", "m", en.missing_or_unusual)}`;
