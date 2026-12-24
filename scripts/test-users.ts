// Temporary accounts and documents for the tests. No AI requests, no emails; everything is removed afterwards.
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { BUCKET } from "../lib/files.ts";
import { PUBLISHABLE_KEY } from "../lib/keys.ts";

for (const f of [".env.local", ".env"]) try { process.loadEnvFile(f); } catch {}
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const admin = createClient(URL, process.env.SUPABASE_SECRET_KEY!, options);
export const visitor = () => createClient(URL, PUBLISHABLE_KEY, options); // not signed in
const RESULT = JSON.parse(readFileSync("samples/employment-contract.result.json", "utf8"));
const DAY = 86_400_000;

// signedIn: also a database client acting as this person. Supabase limits sign-ins, so only ask for it when it is used.
export async function makeUser(signedIn = false) {
  const email = `t4-${randomUUID()}@example.com`;
  const password = randomBytes(18).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const id = data.user.id;
  const client = visitor();
  if (signedIn) {
    const signed = await client.auth.signInWithPassword({ email, password });
    if (signed.error) throw signed.error;
  }
  return {
    id, email, password, client,
    async addDocument(name: string, days = 7) {
      const doc = { id: randomUUID(), user_id: id, name, result: RESULT, expires_at: new Date(Date.now() + days * DAY).toISOString(), path: "" };
      doc.path = `${id}/${doc.id}.pdf`;
      const file = await admin.storage.from(BUCKET).upload(doc.path, readFileSync("samples/employment-contract.pdf"), { contentType: "application/pdf" });
      if (file.error) throw file.error;
      const row = await admin.from("documents").insert(doc);
      if (row.error) throw row.error;
      return doc;
    },
    async cleanUp() {
      const { data } = await admin.storage.from(BUCKET).list(id);
      if (data?.length) await admin.storage.from(BUCKET).remove(data.map((f) => `${id}/${f.name}`));
      const { error } = await admin.auth.admin.deleteUser(id); // removes the rows too
      if (error) throw error;
    },
  };
}
export const fileExists = async (path: string) => {
  const [folder, name] = path.split("/");
  const { data, error } = await admin.storage.from(BUCKET).list(folder, { search: name });
  if (error) throw error;
  return data.length > 0;
};
