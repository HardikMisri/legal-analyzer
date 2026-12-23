import { randomUUID } from "node:crypto";
import { z } from "zod";
import { extension, MAX_BYTES, TYPES } from "../../../lib/files.ts";
import type { ProblemCode } from "../../../lib/problems.ts";
import { admin, asVisitor, files } from "../../../lib/supabase.ts";

const Body = z.object({ name: z.string().min(1), size: z.number() });
const problem = (code: ProblemCode, status: number) => Response.json({ problem: code }, { status });

// Gives the browser a one-time link to upload straight to private storage (Vercel itself accepts only about 4.5 MB).
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return problem("failed", 400);
  const type = extension(body.data.name);
  if (!Object.hasOwn(TYPES, type)) return problem("wrong-type", 415);
  if (body.data.size > MAX_BYTES) return problem("too-large", 413);

  const { auth } = await asVisitor();
  let { data: { user } } = await auth.getUser();
  if (!user) { // a first upload starts guest mode
    const guest = await auth.signInAnonymously();
    if (guest.error) { console.error("guest mode failed:", guest.error.code); return problem("failed", 502); }
    user = guest.data.user!;
  }

  const id = randomUUID();
  const path = `${user.id}/${id}.${type}`;
  // Kept for 3 hours until the analysis is done (the upload link lasts 2), so an abandoned upload is cleaned up too.
  const row = await admin().from("documents").insert({ id, user_id: user.id, name: body.data.name.slice(-255), path, expires_at: new Date(Date.now() + 3 * 3_600_000).toISOString() });
  if (row.error) { console.error("save failed:", row.error.code); return problem("failed", 502); }
  const { data, error } = await files().createSignedUploadUrl(path);
  if (error) { console.error("upload link failed:", error.name); return problem("failed", 502); }
  return Response.json({ id, url: data.signedUrl });
}
