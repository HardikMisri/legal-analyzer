import { z } from "zod";
import { analyze, inHindi } from "../../../lib/analysis/analyze.ts";
import { Analysis, Saved } from "../../../lib/analysis/schema.ts";
import { expiry } from "../../../lib/expiry.ts";
import { extension, TYPES } from "../../../lib/files.ts";
import { genuine, seal, Sealed, usedToday, countToday } from "../../../lib/guest.ts";
import { Problem } from "../../../lib/problems.ts";
import { admin, download, guestFile, ownDocument, refuse, remove, visitor, type Row } from "../../../lib/supabase.ts";

export const maxDuration = 300;

const Body = z.object({ id: z.uuid(), language: z.enum(["en", "hi"]).default("en"), guest: Sealed.optional() });
type Body = z.infer<typeof Body>;

// One AI step per call, so each fits in the time limit: first the English result, then, if asked, the Hindi one.
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ problem: "failed" }, { status: 400 });
  const who = await visitor();
  const row = await (who ? ownDocument : guestFile)(body.data.id);
  if (!row) return Response.json({ problem: "failed" }, { status: 404 });
  return who ? forAccount(row, body.data) : forGuest(row, body.data);
}

async function forAccount(row: Row, { language }: Body) {
  if (row.result) {
    const done = { id: row.id, expires_at: row.expires_at };
    const saved = Saved.parse(row.result);
    if (language === "en" || saved.hi) return Response.json({ ...done, result: saved }); // already there
    try {
      const result = { ...saved, hi: await inHindi(await download(row), TYPES[extension(row.path)], Analysis.parse(saved)) };
      const { error } = await admin().from("documents").update({ result }).eq("id", row.id);
      if (error) throw new Problem("failed", "save");
      return Response.json({ ...done, result });
    } catch (e) { return refuse(e); } // the document and its English explanation stay
  }
  try {
    const result = await analyze(await download(row), TYPES[extension(row.path)]);
    const expires_at = expiry(row.created_at);
    const saved = await admin().from("documents").update({ result, expires_at }).eq("id", row.id);
    if (saved.error) throw new Problem("failed", "save");
    return Response.json({ id: row.id, expires_at, result });
  } catch (e) {
    await discard(row);
    return refuse(e);
  }
}

// FR-9: nothing of a guest's is saved. The file goes before the answer is sent, whatever happened.
async function forGuest(row: Row, { language, guest }: Body) {
  try {
    if (language === "hi") {
      if (!guest || !genuine(guest)) throw new Problem("failed", "guest result not ours");
      const hi = await inHindi(await download(row), TYPES[extension(row.path)], Analysis.parse(guest.result));
      return Response.json(seal({ ...guest.result, hi }, guest.at));
    }
    if (await usedToday()) return Response.json({ problem: "guest-limit" }, { status: 429 });
    const result = await analyze(await download(row), TYPES[extension(row.path)]);
    await countToday(); // only an analysis that worked counts
    return Response.json(seal(result));
  } catch (e) {
    return refuse(e);
  } finally {
    await discard(row);
  }
}

const discard = (row: Row) => remove(row).catch((e: Error) => console.error("delete failed:", e.message)); // the daily job tries again
