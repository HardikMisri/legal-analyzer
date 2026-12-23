import { z } from "zod";
import { analyze, inHindi } from "../../../lib/analysis/analyze.ts";
import { Analysis, Saved } from "../../../lib/analysis/schema.ts";
import { expiry } from "../../../lib/expiry.ts";
import { extension, TYPES } from "../../../lib/files.ts";
import { Problem } from "../../../lib/problems.ts";
import { admin, files, ownDocument, remove, visitor, type Row } from "../../../lib/supabase.ts";

export const maxDuration = 300;

const Body = z.object({ id: z.uuid(), language: z.enum(["en", "hi"]).default("en") });

// One AI step per call, so each fits in the time limit: first the English result, then, if asked, the Hindi one.
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ problem: "failed" }, { status: 400 });
  const row = await ownDocument(body.data.id);
  if (!row) return Response.json({ problem: "failed" }, { status: 404 });
  const guest = (await visitor())?.guest ?? true;
  if (row.result) {
    const done = { id: row.id, expires_at: row.expires_at, guest };
    const saved = Saved.parse(row.result);
    if (body.data.language === "en" || saved.hi) return Response.json({ ...done, result: saved }); // already there
    try {
      const result = { ...saved, hi: await inHindi(await download(row), TYPES[extension(row.path)], Analysis.parse(saved)) };
      const { error } = await admin().from("documents").update({ result }).eq("id", row.id);
      if (error) throw new Problem("failed", "save");
      return Response.json({ ...done, result });
    } catch (e) { return refuse(e); } // the document and its English explanation stay
  }
  try {
    const result = await analyze(await download(row), TYPES[extension(row.path)]);
    const expires_at = expiry(row.created_at, guest);
    const saved = await admin().from("documents").update({ result, expires_at }).eq("id", row.id);
    if (saved.error) throw new Problem("failed", "save");
    return Response.json({ id: row.id, expires_at, guest, result });
  } catch (e) {
    await remove(row).catch((x: Error) => console.error("delete failed:", x.message)); // the daily job retries
    return refuse(e);
  }
}

async function download(row: Row) {
  const { data, error } = await files().download(row.path);
  if (error) throw new Problem("failed", "download");
  return new Uint8Array(await data.arrayBuffer());
}

function refuse(e: unknown) {
  // Only our own short codes are logged; other errors can contain document text (NFR-4).
  console.error("analysis failed:", e instanceof Problem ? e.message : (e as Error).name);
  return Response.json({ problem: e instanceof Problem ? e.code : "failed" }, { status: 502 });
}
