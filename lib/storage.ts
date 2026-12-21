import "server-only";
import { createClient } from "@supabase/supabase-js";
import { BUCKET } from "./files.ts";

// Uses the secret key, so it must only ever run on the server.
export const documents = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } }).storage.from(BUCKET);
