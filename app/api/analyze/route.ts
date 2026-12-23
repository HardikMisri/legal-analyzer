import { z } from "zod";
import { analyze } from "../../../lib/analysis/analyze.ts";
import { expiry } from "../../../lib/expiry.ts";
import { extension, TYPES } from "../../../lib/files.ts";
import { Problem } from "../../../lib/problems.ts";
import { admin, files, ownDocument, remove, visitor } from "../../../lib/supabase.ts";

export const maxDuration = 300;

const Body = z.object({ id: z.uuid() });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ problem: "failed" }, { status: 400 });
  const row = await ownDocument(body.data.id);
  if (!row) return Response.json({ problem: "failed" }, { status: 404 });
  const guest = (await visitor())?.guest ?? true;
  if (row.result) return Response.json({ id: row.id, expires_at: row.expires_at, guest, result: row.result }); // already analysed
  try {
    const { data, error } = await files().download(row.path);
    if (error) throw new Problem("failed", "download");
    const result = await analyze(new Uint8Array(await data.arrayBuffer()), TYPES[extension(row.path)], "en");
    const expires_at = expiry(row.created_at, guest);
    const saved = await admin().from("documents").update({ result, expires_at }).eq("id", row.id);
    if (saved.error) throw new Problem("failed", "save");
    return Response.json({ id: row.id, expires_at, guest, result });
  } catch (e) {
    // Only our own short codes are logged; other errors can contain document text (NFR-4).
    console.error("analysis failed:", e instanceof Problem ? e.message : (e as Error).name);
    await remove(row).catch((x: Error) => console.error("delete failed:", x.message)); // the daily job retries
    return Response.json({ problem: e instanceof Problem ? e.code : "failed" }, { status: 502 });
  }
}
