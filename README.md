# Legal Analyzer

Upload a contract or notice and get a plain-language explanation, with the risky clauses highlighted on the document itself.

![A sample employment contract with risky clauses highlighted, next to its explanation](docs/result.png)

> This is a demo and not legal advice. Use sample or non-sensitive documents only: the free AI services it uses may keep what is sent to them.

## What it does

- Reads PDF, DOCX, JPG and PNG files up to 50 MB.
- Explains the document: a summary, high-risk clauses, what it asks of you, what is missing or unusual, and legal terms.
- Highlights clauses by risk. Select a highlight to see what it means and what to ask.
- Works in English and Hindi. A button on every screen switches the language; the contract keeps its own words.
- Works without an account. Guest documents are kept for 3 days and open only in the same browser.
- With an account, documents are kept for 7 days from upload and can be reopened from My documents.
- Lets you delete a document and its explanation at any time.

## Progress

| Stage | What it adds | Status |
| --- | --- | --- |
| T1 | Analysis engine | Done |
| T2 | Website and uploads | Done |
| T3 | Document view with risk highlights | Done |
| T4 | Accounts, saved documents and automatic deletion | Done |
| T5 | English and Hindi | Done |
| T6 | Follow-up questions, and guest documents no longer saved | Next |
| T7 | Download and share a report | Planned |
| T8 | Final polish | Planned |

Not ready yet: the site isn't online, and Google sign-in and account emails still need to be set up. In Hindi PDFs, names and some words can be read wrongly.

## How it works

1. The browser uploads the file straight to private storage.
2. The server sends it to the AI model, which returns each clause with its exact wording, risk and meaning.
3. For Hindi, a second request writes the explanation in Hindi. The clauses and risk ratings stay the same as in English.
4. The page finds that wording in the document and highlights it.

**Built with** Next.js, React, TypeScript, Supabase (accounts, database and storage), PDF.js, next-intl, and NVIDIA Nemotron through OpenRouter's free tier.

## Privacy

- Database rules let people read only their own documents, and only until they expire. All changes go through the server.
- Stored files are private. The site opens them through short-lived links.
- A daily job erases expired files and their explanations.

## Run it yourself

You need Node.js (tested with version 26), a free [Supabase](https://supabase.com) project and a free [OpenRouter](https://openrouter.ai) key.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in your OpenRouter and Supabase values. The Gemini key is optional.
3. Create the private storage bucket:

   ```bash
   node scripts/setup-storage.ts
   ```

4. In `supabase/migrations/20261222000000_documents.sql`, replace the project address in `run_purge` with your own, then run the file in the Supabase SQL editor.
5. Deploy `supabase/functions/purge` as an Edge Function named `purge`, with JWT verification off. It checks its own secret token instead.
6. In Supabase, under Authentication, allow anonymous sign-ins and add `http://localhost:3000/**` as a redirect URL. For Google sign-in, also add a Google OAuth client.
7. Build and start the site, then open http://localhost:3000:

   ```bash
   npm run build
   ```

   ```bash
   npm start
   ```

Supabase pauses free projects after 7 days without use. Resume the project from its dashboard if the site stops working.

## Tests

The browser tests need a build first and use your Supabase project. This runs the ones that use no AI requests:

```bash
npx playwright test --grep-invert live
```

This checks that both languages match and that Hindi keeps the same quotes and ratings:

```bash
node --test tests/t5-i18n.test.ts
```

These check automatic deletion and that people can't reach each other's documents:

```bash
node --test tests/t4-expiry.test.ts tests/t4-isolation.test.ts
```

## More

- [Specification](SPEC.md)
- [Plan and progress](.genesis/PLAN.md)
