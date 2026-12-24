import type { Sealed } from "./guest.ts";

// The guest's open document, kept in this browser while they sign in (FR-7). It is put here only when they choose to
// sign in, for at most an hour, so closing or refreshing the page still loses it. IndexedDB, because it can hold a 50 MB file.
export type Waiting = { file: Blob; name: string; sealed: Sealed; since: number };
const HOUR = 3_600_000;

function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const opening = indexedDB.open("legal-analyzer", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("waiting");
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction("waiting", mode);
      const request = act(tx.objectStore("waiting"));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

export const hold = (w: Omit<Waiting, "since">) => run("readwrite", (s) => s.put({ ...w, since: Date.now() }, "document"));
export const letGo = () => run("readwrite", (s) => s.delete("document")).catch(() => {});

// Every page that could show it calls this, which also clears one that has waited too long.
export async function waiting(): Promise<Waiting | null> {
  const found = await run<Waiting | undefined>("readonly", (s) => s.get("document")).catch(() => undefined);
  if (!found) return null;
  if (Date.now() - found.since < HOUR) return found;
  await letGo();
  return null;
}
