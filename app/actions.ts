"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { PUBLISHABLE_KEY } from "../lib/keys.ts";
import { asVisitor, claim, ownDocument, remove, visitor } from "../lib/supabase.ts";

export type Reply = { error?: string; sent?: string };

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Try again, or reset your password.",
  email_not_confirmed: "Confirm your email first. Open the link we sent you, then sign in.",
  user_already_exists: "You already have an account with this email. Sign in instead.",
  weak_password: "Choose a longer password that is harder to guess.",
  same_password: "Choose a password that is different from your old one.",
  email_address_invalid: "Check the email address and try again.",
  email_address_not_authorized: "We can't send email to this address yet. Use Google, or continue as a guest.",
  over_email_send_rate_limit: "We can't send more emails right now. Try again in an hour, or use Google.",
  over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
};
const say = (error: { code?: string }): Reply => {
  if (!error.code || !(error.code in MESSAGES)) console.error("sign-in problem:", error.code);
  return { error: MESSAGES[error.code ?? ""] ?? "Something went wrong. Try again in a minute." };
};

const Email = z.email().max(254);
const Password = z.string().min(10).max(72); // Supabase stores at most 72 characters
const back = async (next: string) => `${(await headers()).get("origin")}/auth/callback?next=${next}`;

export async function signIn(_: Reply, form: FormData): Promise<Reply> {
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { error: MESSAGES.email_address_invalid };
  const guest = await visitor();
  const { data, error } = await (await asVisitor()).auth.signInWithPassword({ email: email.data, password: String(form.get("password")) });
  if (error) return say(error);
  await claim(guest, data.user.id);
  redirect("/documents");
}

export async function createAccount(_: Reply, form: FormData): Promise<Reply> {
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { error: MESSAGES.email_address_invalid };
  const password = Password.safeParse(form.get("password"));
  if (!password.success) return { error: "Use a password of 10 to 72 characters." };
  const { error } = await (await asVisitor()).auth.signUp({ email: email.data, password: password.data, options: { emailRedirectTo: await back("/documents") } });
  return error ? say(error) : { sent: email.data };
}

export async function forgotPassword(_: Reply, form: FormData): Promise<Reply> {
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { error: MESSAGES.email_address_invalid };
  const { error } = await (await asVisitor()).auth.resetPasswordForEmail(email.data, { redirectTo: await back("/password") });
  return error ? say(error) : { sent: email.data };
}

export async function setPassword(_: Reply, form: FormData): Promise<Reply> {
  const password = Password.safeParse(form.get("password"));
  if (!password.success) return { error: "Use a password of 10 to 72 characters." };
  const who = await visitor();
  if (!who || who.guest) return { error: "This link has expired. Ask for a new one from the sign-in page." };
  const { error } = await (await asVisitor()).auth.updateUser({ password: password.data });
  if (error) return say(error);
  redirect("/documents");
}

export async function google(_: Reply): Promise<Reply> {
  // Supabase only shows a raw error page when Google isn't set up, so check first.
  const settings = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings?apikey=${PUBLISHABLE_KEY}`).then((r) => r.json()).catch(() => null);
  if (!settings?.external?.google) return { error: "Google sign-in isn't switched on yet. Use your email instead." };
  const { data, error } = await (await asVisitor()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: await back("/documents") } });
  if (error) return say(error);
  redirect(data.url);
}

export async function signOut() {
  await (await asVisitor()).auth.signOut({ scope: "local" });
  redirect("/");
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
