import { randomUUID } from "node:crypto";
import { z } from "zod";
import { extension, MAX_BYTES, TYPES } from "../../../lib/files.ts";
import type { ProblemCode } from "../../../lib/problems.ts";
import { usedToday } from "../../../lib/guest.ts";
import { admin, files, visitor } from "../../../lib/supabase.ts";

const Body = z.object({ name: z.string().min(1), size: z.number(), again: z.boolean().optional() });
const problem = (code: ProblemCode, status: number) => Response.json({ problem: code }, { status });

// Gives the browser a one-time link to upload straight to private storage (Vercel itself accepts only about 4.5 MB).
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return problem("failed", 400);
  const type = extension(body.data.name);
  if (!Object.hasOwn(TYPES, type)) return problem("wrong-type", 415);
  if (body.data.size > MAX_BYTES) return problem("too-large", 413);

  // "again" is a guest's file coming back for its Hindi explanation; /api/analyze checks that this is true.
  const who = await visitor();
  if (!who && !body.data.again && (await usedToday())) return problem("guest-limit", 429);

  const id = randomUUID();
  const path = `${who?.id ?? "guest"}/${id}.${type}`;
  // Kept for 3 hours until the analysis is done (the upload link lasts 2), so an abandoned upload is cleaned up too.
  const row = await admin().from("documents").insert({ id, user_id: who?.id ?? null, name: who ? body.data.name.slice(-255) : "guest", path, expires_at: new Date(Date.now() + 3 * 3_600_000).toISOString() });
  if (row.error) { console.error("save failed:", row.error.code); return problem("failed", 502); }
  const { data, error } = await files().createSignedUploadUrl(path);
  if (error) { console.error("upload link failed:", error.name); return problem("failed", 502); }
  return Response.json({ id, url: data.signedUrl });
}
