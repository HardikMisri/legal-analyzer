// Run once per Supabase project: node scripts/setup-storage.ts
// Creates the private bucket uploads go to. Size and type limits are enforced by Supabase, not only by the page.
import { createClient } from "@supabase/supabase-js";
import { BUCKET, MAX_BYTES, TYPES } from "../lib/files.ts";

for (const f of [".env.local", ".env"]) try { process.loadEnvFile(f); } catch {}
const { storage } = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const options = { public: false, fileSizeLimit: MAX_BYTES, allowedMimeTypes: Object.values(TYPES) };

const created = await storage.createBucket(BUCKET, options);
const { error } = created.error ? await storage.updateBucket(BUCKET, options) : created;
if (error) throw error;
console.log(`Private bucket "${BUCKET}" is ready`);
