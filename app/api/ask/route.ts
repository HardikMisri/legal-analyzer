import { z } from "zod";
import { answer } from "../../../lib/analysis/analyze.ts";
import { extension, TYPES } from "../../../lib/files.ts";
import { Problem } from "../../../lib/problems.ts";
import { admin, download, ownDocument, questionsOf, refuse, visitor } from "../../../lib/supabase.ts";

export const maxDuration = 300;

const Body = z.object({ id: z.uuid(), question: z.string().trim().min(1).max(300), language: z.enum(["en", "hi"]) });

// FR-6: a question about a saved document. The place (1, 2 or 3) is taken before the AI is asked, and the database
// allows each place once, so asking from several tabs can't get past the limit.
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ problem: "failed" }, { status: 400 });
  const { id, question, language } = body.data;
  const row = (await visitor()) && (await ownDocument(id));
  if (!row?.result) return Response.json({ problem: "failed" }, { status: 404 });

  const table = () => admin().from("questions");
  // A question the server never finished, because it was stopped, doesn't count.
  await table().delete().eq("document_id", id).is("answer", null).lt("asked_at", new Date(Date.now() - 6 * 60_000).toISOString());
  let place = 0;
  for (let n = 1; n <= 3 && !place; n++) {
    const { error } = await table().insert({ document_id: id, n, question });
    if (!error) place = n;
    else if (error.code !== "23505") { console.error("question not saved:", error.code); return Response.json({ problem: "failed" }, { status: 502 }); } // 23505: taken
  }
  const earlier = await questionsOf(id);
  if (!place) return Response.json({ questions: earlier, limit: true });

  const mine = () => ({ document_id: id, n: place });
  try {
    const text = await answer(await download(row), TYPES[extension(row.path)], question, earlier, language);
    const { error } = await table().update({ answer: text }).match(mine());
    if (error) throw new Problem("failed", "save");
    return Response.json({ questions: await questionsOf(id) });
  } catch (e) {
    await table().delete().match(mine()); // a question that fails doesn't count
    return refuse(e);
  }
}
