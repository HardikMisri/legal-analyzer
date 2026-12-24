import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { BUCKET } from "./files.ts";
import { expiry } from "./expiry.ts";
import { COOKIES, PUBLISHABLE_KEY } from "./keys.ts";
import { Problem } from "./problems.ts";

export type Who = { id: string; email?: string } | null; // null is a guest
export type Row = { id: string; name: string; path: string; result: unknown; created_at: string; expires_at: string };

// Acts as the visitor: the database only shows their own documents (row-level security).
export async function asVisitor() {
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, PUBLISHABLE_KEY, {
    cookieOptions: COOKIES,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (all) => { try { for (const { name, value, options } of all) jar.set(name, value, options); } catch { /* pages can't set cookies; proxy.ts refreshes them */ } },
    },
  });
}

// Uses the secret key and skips those rules, so only use it for a row that asVisitor() has returned.
export const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
export const files = () => admin().storage.from(BUCKET);

export async function visitor(): Promise<Who> {
  const { data } = await (await asVisitor()).auth.getClaims();
  return data && !data.claims.is_anonymous ? { id: data.claims.sub, email: data.claims.email } : null;
}

// The visitor's own document, or null when it is missing, expired or somebody else's.
export async function ownDocument(id: string): Promise<Row | null> {
  const { data } = await (await asVisitor()).from("documents").select().eq("id", id).maybeSingle();
  return data;
}

export async function remove({ id, path }: Pick<Row, "id" | "path">) {
  const file = await files().remove([path]);
  if (file.error) throw new Error("file not deleted"); // the row stays, so it can be tried again
  const row = await admin().from("documents").delete().eq("id", id);
  if (row.error) throw new Error("row not deleted");
}

// A guest's file while it is being read. It has no owner, so the database shows it to nobody; only the browser that uploaded it knows the id.
export async function guestFile(id: string): Promise<Row | null> {
  const { data } = await admin().from("documents").select().eq("id", id).is("user_id", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  return data;
}

export type Asked = { n: number; question: string; answer: string };
// The answered questions about a document. Only for a row that ownDocument() has returned.
export async function questionsOf(id: string): Promise<Asked[]> {
  const { data, error } = await admin().from("questions").select("n, question, answer").eq("document_id", id).not("answer", "is", null).order("asked_at");
  if (error) throw new Problem("failed", "questions");
  return data;
}

export async function download(row: Row) {
  const { data, error } = await files().download(row.path);
  if (error) throw new Problem("failed", "download");
  return new Uint8Array(await data.arrayBuffer());
}

export function refuse(e: unknown) {
  // Only our own short codes are logged; other errors can contain document text (NFR-4).
  console.error("AI request failed:", e instanceof Problem ? e.message : (e as Error).name);
  return Response.json({ problem: e instanceof Problem ? e.code : "failed" }, { status: 502 });
}

// Before T6, guests were anonymous users with saved documents. Signing in still moves those into the account.
// Remove both functions once that old guest data has been deleted.
export async function oldGuest(): Promise<string | null> {
  const { data } = await (await asVisitor()).auth.getClaims();
  return data?.claims.is_anonymous ? data.claims.sub : null;
}
export async function claim(guest: string | null, account: string) {
  if (!guest) return;
  const db = admin();
  const { data } = await db.from("documents").select("id, created_at, result").eq("user_id", guest).gt("expires_at", new Date().toISOString());
  for (const d of data ?? []) {
    const { error } = await db.from("documents").update({ user_id: account, ...(d.result ? { expires_at: expiry(d.created_at) } : {}) }).eq("id", d.id);
    if (error) console.error("guest document not moved:", error.code);
  }
}
