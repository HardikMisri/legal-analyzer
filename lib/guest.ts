import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { Saved, type SavedAnalysis } from "./analysis/schema.ts";
import { expiry, today } from "./expiry.ts";

// A guest's analysis is kept only in their browser (FR-9). It comes back to us for the Hindi explanation or to be saved
// after signing in, so the server seals it: a result that we didn't write, or that was changed, is refused.
export const Sealed = z.object({ result: Saved, at: z.number(), seal: z.string() });
export type Sealed = z.infer<typeof Sealed>;

const mark = (result: SavedAnalysis, at: number) =>
  createHmac("sha256", process.env.SUPABASE_SECRET_KEY!).update(`guest-result\n${at}\n${JSON.stringify(Saved.parse(result))}`).digest();

export const seal = (result: SavedAnalysis, at = Date.now()): Sealed => ({ result, at, seal: mark(result, at).toString("hex") });

export function genuine({ result, at, seal }: Sealed) {
  const [ours, theirs] = [mark(result, at), Buffer.from(seal, "hex")];
  return ours.length === theirs.length && timingSafeEqual(ours, theirs) && expiry(at) > new Date().toISOString();
}

// FR-8: 1 document a day. The cookie holds only the day, so nothing about guests is stored on our side.
// ponytail: clearing cookies gets around it; counting on the server would mean keeping something about each guest
const COOKIE = "guest_day";
export const usedToday = async () => (await cookies()).get(COOKIE)?.value === today();
export const countToday = async () => { (await cookies()).set(COOKIE, today(), { httpOnly: true, secure: !!process.env.VERCEL, sameSite: "lax", path: "/", maxAge: 86_400 }); };
