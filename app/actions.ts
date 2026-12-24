"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { PUBLISHABLE_KEY } from "../lib/keys.ts";
import type en from "../messages/en.json";
import { expiry } from "../lib/expiry.ts";
import { genuine, Sealed } from "../lib/guest.ts";
import { admin, asVisitor, claim, oldGuest, ownDocument, remove, visitor } from "../lib/supabase.ts";

// Errors are codes; the page shows the words, so they follow the language button too.
export type GateProblem = keyof typeof en.gateProblems;
export type Reply = { error?: GateProblem; sent?: string };

const KNOWN: readonly string[] = ["invalid_credentials", "email_not_confirmed", "user_already_exists", "weak_password", "same_password", "email_address_invalid", "email_address_not_authorized", "over_email_send_rate_limit", "over_request_rate_limit"] satisfies GateProblem[];
const say = ({ code = "" }: { code?: string }): Reply => {
  if (KNOWN.includes(code)) return { error: code as GateProblem };
  console.error("sign-in problem:", code);
  return { error: "unknown" };
};

const Email = z.email().max(254);
const Password = z.string().min(10).max(72); // Supabase stores at most 72 characters
const back = async (next: string) => `${(await headers()).get("origin")}/auth/callback?next=${next}`;

export async function signIn(_: Reply, form: FormData): Promise<Reply> {
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { error: "email_address_invalid" };
  const guest = await oldGuest();
  const { data, error } = await (await asVisitor()).auth.signInWithPassword({ email: email.data, password: String(form.get("password")) });
  if (error) return say(error);
  await claim(guest, data.user.id);
  redirect("/documents");
}

export async function createAccount(_: Reply, form: FormData): Promise<Reply> {
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { error: "email_address_invalid" };
  const password = Password.safeParse(form.get("password"));
  if (!password.success) return { error: "password_length" };
  const { error } = await (await asVisitor()).auth.signUp({ email: email.data, password: password.data, options: { emailRedirectTo: await back("/documents") } });
  return error ? say(error) : { sent: email.data };
}

export async function forgotPassword(_: Reply, form: FormData): Promise<Reply> {
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { error: "email_address_invalid" };
  const { error } = await (await asVisitor()).auth.resetPasswordForEmail(email.data, { redirectTo: await back("/password") });
  return error ? say(error) : { sent: email.data };
}

export async function setPassword(_: Reply, form: FormData): Promise<Reply> {
  const password = Password.safeParse(form.get("password"));
  if (!password.success) return { error: "password_length" };
  const who = await visitor();
  if (!who) return { error: "link_expired" };
  const { error } = await (await asVisitor()).auth.updateUser({ password: password.data });
  if (error) return say(error);
  redirect("/documents");
}

export async function google(_: Reply): Promise<Reply> {
  // Supabase only shows a raw error page when Google isn't set up, so check first.
  const settings = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings?apikey=${PUBLISHABLE_KEY}`).then((r) => r.json()).catch(() => null);
  if (!settings?.external?.google) return { error: "google_off" };
  const { data, error } = await (await asVisitor()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: await back("/documents") } });
  if (error) return say(error);
  redirect(data.url);
}

export async function signOut() {
  await (await asVisitor()).auth.signOut({ scope: "local" });
  redirect("/");
}

// After a guest signs in: their browser has uploaded the file again, and this adds the analysis it kept.
export async function keepDocument(id: string, kept: Sealed): Promise<{ expires_at?: string }> {
  const sealed = Sealed.safeParse(kept);
  if (!z.uuid().safeParse(id).success || !sealed.success || !genuine(sealed.data) || !(await visitor())) return {};
  const row = await ownDocument(id);
  if (!row || row.result) return {};
  const expires_at = expiry(sealed.data.at);
  const { error } = await admin().from("documents").update({ result: sealed.data.result, expires_at }).eq("id", id);
  if (error) { console.error("save failed:", error.code); return {}; }
  return { expires_at };
}

export async function deleteDocument(id: string): Promise<{ ok: boolean }> {
  if (!z.uuid().safeParse(id).success) return { ok: false };
  try {
    const row = await ownDocument(id);
    if (row) await remove(row);
    return { ok: true }; // not found means it is already gone
  } catch (e) {
    console.error("delete failed:", (e as Error).message);
    return { ok: false };
  }
}
