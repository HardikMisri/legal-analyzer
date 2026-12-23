import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { BUCKET } from "./files.ts";
import { expiry } from "./expiry.ts";
import { COOKIES, PUBLISHABLE_KEY } from "./keys.ts";

export type Who = { id: string; guest: boolean; email?: string } | null;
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
  return data ? { id: data.claims.sub, guest: data.claims.is_anonymous === true, email: data.claims.email } : null;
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

// Moves a guest's documents into the account they just signed in to. Both ids must come from verified sessions.
export async function claim(guest: Who, account: string) {
  if (!guest?.guest || guest.id === account) return;
  const db = admin();
  const { data } = await db.from("documents").select("id, created_at, result").eq("user_id", guest.id).gt("expires_at", new Date().toISOString());
  for (const d of data ?? []) {
    const { error } = await db.from("documents").update({ user_id: account, ...(d.result ? { expires_at: expiry(d.created_at, false) } : {}) }).eq("id", d.id);
    if (error) console.error("guest document not moved:", error.code);
  }
}
