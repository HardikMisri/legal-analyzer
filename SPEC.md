# Product specification — Legal Analyzer (v1)

> Owner: Hardik. Status: draft, awaiting Hardik's approval through Genesis. Last updated: 2026-12-24.

## Problem

People are handed contracts and notices they have never seen and cannot read with confidence. They need a fast, plain-language explanation in English or Hindi that shows exactly which clauses are risky, on the document itself.

Purpose: portfolio and learning project that may become a product. Success for v1: a live demo link that analyses the four sample documents well, plus a public repo that shows clean code and good decisions.

## Users

- Legal-firm staff.
- Corporate employees.
- Anyone handed a notice or contract they have not seen before.

Users reach the site from phone and desktop browsers. Guests can analyse 1 document a day without signing in, and nothing of theirs is saved. Signed-in users can also save documents, ask follow-up questions, download, share and open the consult screen.

## Functional requirements

- FR-1: Upload — accept PDF, DOCX, JPG/PNG (camera on phones), max 50 MB per file; text is read from images.
- FR-2: Language — user picks English or Hindi; UI and analysis follow the choice.
- FR-3: Analysis — produce one structured JSON result per document with overview (type, parties, 2-3 sentence purpose, overall risk), asks_of_you, key_dates, clauses[] (exact quoted text, plain meaning, risk high/check/term/standard, why it matters, what to ask), legal_terms[], missing_or_unusual[]. The clauses, quotes and risk ratings are decided once, in English; the Hindi explanation is then written in Hindi from the document itself to match them, so the ratings never change with the language.
- FR-4: Document view — show the original pages with each flagged clause highlighted in its risk colour (red high, amber check, blue term, none standard), located by the exact quoted text.
- FR-5: Bottom sheet — Summary, Clauses and Ask tabs; drags between peek, half and full height; tapping a highlight scrolls to its explanation; side panel on desktop.
- FR-6: Follow-up questions — for signed-in users only; guests see a sign-in prompt. Max 3 per document, counted separately for each document (5 documents give 15 questions, 3 on each); the 4th attempt shows a demo subscription / "consult a lawyer" screen. Answers are written in the language chosen when asking and are not translated later. A question that fails does not count. Questions and answers are saved with the document and deleted with it.
- FR-7: Accounts — guest mode; create an account or sign in with email and password, or with Google (Supabase Auth). Email addresses are confirmed, and a forgotten password can be reset by email. When a guest chooses to sign in while an analysis is open, that document waits in their browser for up to 1 hour and is saved to their account once they have signed in in that same browser. It cannot carry over to another browser or device. No admin role: each person can open only their own documents.
- FR-8: Gated actions — asking questions, saving a document, analysing a second document in a day, download report, share report and the consult screen require sign-in; guests see a sign-in prompt.
- FR-9: Retention — guest documents are not saved: the server's copy of the file is deleted as soon as the analysis finishes, and closing or refreshing the page loses the analysis. The result always shows that it isn't saved, with a sign-in button; leaving through a link on the site asks first and offers sign in; closing or refreshing shows the browser's own message where the browser has one. Signed-in documents are kept for 7 days. My documents says so in one line, and each document shows a plain expiry date, in red when it is today or tomorrow. "Delete now" asks for confirmation, removes the file and all rows immediately, and shows a message that they were deleted.
- FR-10: Auto-delete — signed-in documents expire 7 days after upload, via a daily pg_cron job; the app also refuses to open an expired document. The same job removes any guest file left behind when something fails.
- FR-11: Report — printable PDF with disclaimer, summary and clause list; Share sends the report PDF through the device share sheet (Web Share API), falling back to a download where unsupported. No public share link.
- FR-12: Disclaimers — "Not legal advice" on every result and report; demo banner on upload ("use sample or non-sensitive documents only"); short privacy notice that says what is kept for guests and for signed-in users, what stays in the browser, and that documents and questions go to outside AI services.

## Non-functional requirements

- NFR-1: Cost — ₹0 to run the demo (free tiers only).
- NFR-2: Responsive — works in phone and desktop browsers.
- NFR-3: Accessibility — risk shown by colour AND a text label.
- NFR-4: Privacy — no document text in logs; row-level security so users see only their own documents.
- NFR-5: Simplicity — no extra services, layers or abstractions beyond this spec.
- NFR-6: Look — calm, neutral, professional; no decorative gradients, emoji or generic AI styling. Subtle paper texture and highlighter strokes on the working screens; bolder texture and interaction on the sign-in page. React Bits on the landing page only (2-3 pieces).

## Constraints

- Budget ₹0; free tiers only: Vercel, Supabase (500 MB DB, 1 GB storage, 50 MB per file, pauses after 7 idle days), OpenRouter free models (50 requests a day, 20 a minute), Gemini Flash free tier.
- Stack: Next.js (TypeScript), shadcn/ui, React Bits via shadcn registry, Supabase Auth/DB/Storage + pg_cron, the AI models below, PDF.js (`pdfjs-dist`) with our own highlight layer, our own bottom sheet (no drawer library), next-intl, @react-pdf/renderer.
- AI model, main: NVIDIA Nemotron 3.5 Super VL, model ID `nvidia/nemotron-3.5-super-vl:free`, through OpenRouter. Our own server reads the text in PDF and DOCX files and sends that text to the model; no outside PDF reader is used. Photos and scanned PDFs (up to 20 pages) are sent as images. Free only: every request sets a maximum price of 0, so OpenRouter refuses instead of charging.
- AI model, alternative: Gemini Flash, model ID `gemini-3.8-flash`, via @google/genai. Selected by setting `AI_PROVIDER=gemini`; there is no automatic switch, so a document never goes to a second provider unnoticed. Sarvam AI only if Hindi quality is poor on both.
- Free-tier inputs may be stored or used for training by the AI providers: demo documents only.
- Languages: English and Hindi only.
- Every stage: show Hardik a small preview, wait for approval, build, then a one-line summary (what, why, how it helps).
- Repo is public on GitHub.

## Non-goals

- Real payments and real lawyer consultations.
- Mobile store apps (React Native + Expo comes later, reusing the backend).
- Explaining why a signature is needed.
- Legally binding e-signature (drawn signature stamped with pdf-lib is a stretch goal, T9).
- Anything not listed in this file.

## Acceptance criteria

- AC-1: all 4 sample documents (employment contract, vendor MSA, legal/regulatory notice, loan agreement) return valid JSON matching the FR-3 schema.
- AC-2: build passes; upload works on the live Vercel URL.
- AC-3: tapping a highlight scrolls to its explanation.
- AC-4: a signed-in document older than 7 days cannot be opened, and a guest's file and analysis are not on the server once the analysis has finished.
- AC-5: every screen switches language between English and Hindi.
- AC-6: the 4th follow-up question on a document shows the paywall, while another document still allows its own 3; guests are asked to sign in instead.
- AC-7: guests are asked to sign in before download/share.
- AC-8: checked on mobile and desktop; README with screenshots.
- AC-10: a guest's second document in a day asks them to sign in, a failed analysis does not use up the day's document, and an open analysis is saved to the account after signing in.
- AC-9 (stretch): signed PDF downloads.

## Risks

- Free-tier rate limits or overload (429/503): keep inputs small, cache the analysis row, retry a few times with a delay.
- A free OpenRouter model can be withdrawn without notice: switch to the Gemini alternative.
- Hindi quality poor: Sarvam AI fallback, decided after T5 preview.
- Quoted text does not match the PDF text layer (OCR, DOCX conversion): fall back to listing the clause without a highlight.
- DOCX and photos have no PDF pages to highlight: convert to a rendered view; photo highlights may be approximate.
- Supabase pauses after 7 idle days: demo note in README.
- Privacy: free-tier AI may train on inputs; demo banner, DPDP-style privacy notice, paid tier and lawyer review before real users.

## Open questions

Resolved by Hardik on 2026-12-18:

- Guest documents: not saved (changed by Hardik on 2026-12-23; before that, deleted 3 days after upload). Signed-in: deleted after 7 days.
- Follow-up questions: 3 per document, not pooled.
- Sample documents: public templates, anonymised (proposed default).
- App name: "Legal Analyzer" for now; final name decided later.
- Share: sends the report PDF via the device share sheet; desktop falls back to download. No public link.

Still open: none.
