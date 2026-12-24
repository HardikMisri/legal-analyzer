import { extension, TYPES } from "./files.ts";
import type { Sealed } from "./guest.ts";
import { post } from "./post.ts";
import { Problem } from "./problems.ts";

// Sends a file straight to private storage and returns its id.
export async function upload(file: Blob, name: string, again?: true): Promise<string> {
  const { id, url } = await post("/api/upload", { name, size: file.size, again });
  const sent = await fetch(url, { method: "PUT", headers: { "Content-Type": TYPES[extension(name)] }, body: file });
  if (!sent.ok) throw new Problem("failed");
  return id;
}

// We don't keep a guest's file, so their browser sends it again for the Hindi explanation.
export const guestInHindi = async (file: Blob, name: string, guest: Sealed): Promise<Sealed> =>
  post("/api/analyze", { id: await upload(file, name, true), language: "hi", guest });
