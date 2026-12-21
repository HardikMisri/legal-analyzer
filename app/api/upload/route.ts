import { randomUUID } from "node:crypto";
import { z } from "zod";
import { extension, MAX_BYTES, TYPES } from "../../../lib/files.ts";
import type { ProblemCode } from "../../../lib/problems.ts";
import { documents } from "../../../lib/storage.ts";

const Body = z.object({ name: z.string(), size: z.number() });
const problem = (code: ProblemCode, status: number) => Response.json({ problem: code }, { status });

// Gives the browser a one-time link to upload straight to private storage (Vercel itself accepts only about 4.5 MB).
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return problem("failed", 400);
  const type = extension(body.data.name);
  if (!Object.hasOwn(TYPES, type)) return problem("wrong-type", 415);
  if (body.data.size > MAX_BYTES) return problem("too-large", 413);

  const store = documents();
  await removeAbandoned(store);
  const path = `${randomUUID()}.${type}`;
  const { data, error } = await store.createSignedUploadUrl(path);
  if (error) {
    console.error("upload link failed:", error.name);
    return problem("failed", 502);
  }
  return Response.json({ path, url: data.signedUrl });
}

// Files are deleted right after analysis. This catches uploads whose analysis never ran.
// ponytail: runs on each upload; the daily job in T4 replaces it
async function removeAbandoned(store: ReturnType<typeof documents>) {
  const { data } = await store.list("", { limit: 100, sortBy: { column: "created_at", order: "asc" } });
  const old = (data ?? []).filter((f) => f.created_at && Date.parse(f.created_at) < Date.now() - 3_600_000);
  if (old.length) await store.remove(old.map((f) => f.name));
}
