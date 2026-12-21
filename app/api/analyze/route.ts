import { z } from "zod";
import { analyze } from "../../../lib/analysis/analyze.ts";
import { extension, TYPES } from "../../../lib/files.ts";
import { Problem } from "../../../lib/problems.ts";
import { documents } from "../../../lib/storage.ts";

export const maxDuration = 300;

const Body = z.object({ path: z.string().regex(/^[0-9a-f-]{36}\.(pdf|docx|jpe?g|png)$/) });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ problem: "failed" }, { status: 400 });
  const { path } = body.data;
  const store = documents();
  try {
    const { data, error } = await store.download(path);
    if (error) throw new Problem("failed", "download");
    return Response.json(await analyze(new Uint8Array(await data.arrayBuffer()), TYPES[extension(path)], "en"));
  } catch (e) {
    // Only our own short codes are logged; other errors can contain document text (NFR-4).
    console.error("analysis failed:", e instanceof Problem ? e.message : (e as Error).name);
    return Response.json({ problem: e instanceof Problem ? e.code : "failed" }, { status: 502 });
  } finally {
    const { error } = await store.remove([path]);
    if (error) console.error("delete failed:", error.name);
  }
}
