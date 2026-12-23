// NFR-4, AC-4: nobody can read, change, add or delete another person's documents, even when calling the database directly.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { BUCKET } from "../lib/files.ts";
import { admin, fileExists, makeUser, visitor } from "../scripts/test-users.ts";

const guest = visitor(); // a real guest session
let guestId: string;
let a: Awaited<ReturnType<typeof makeUser>>, b: typeof a, doc: Awaited<ReturnType<typeof a.addDocument>>;
before(async () => { [a, b] = await Promise.all([makeUser(), makeUser()]); doc = await b.addDocument("private.pdf");
  const { data, error } = await guest.auth.signInAnonymously();
  if (error) throw error;
  guestId = data.user!.id;
});
after(() => Promise.all([a?.cleanUp(), b?.cleanUp(), guestId && admin.auth.admin.deleteUser(guestId)]));

test("the owner can read their document", async () => {
  const { data } = await b.client.from("documents").select("id, name");
  assert.deepEqual(data, [{ id: doc.id, name: "private.pdf" }]);
});

test("another signed-in person or a guest sees nothing", async () => {
  for (const client of [a.client, guest]) {
    assert.deepEqual((await client.from("documents").select()).data, []);
    assert.deepEqual((await client.from("documents").select().eq("id", doc.id)).data, []);
  }
});

test("someone without a session is refused", async () => {
  assert.equal((await visitor().from("documents").select()).error?.code, "42501");
});

test("nobody can add, change or delete rows directly, not even the owner", async () => {
  const row = { id: randomUUID(), user_id: b.id, name: "x", path: randomUUID(), expires_at: new Date(Date.now() + 1e9).toISOString() };
  for (const client of [a.client, b.client, guest]) {
    assert.equal((await client.from("documents").insert(row)).error?.code, "42501");
    assert.equal((await client.from("documents").update({ user_id: a.id }).eq("id", doc.id)).error?.code, "42501");
    assert.equal((await client.from("documents").delete().eq("id", doc.id)).error?.code, "42501");
  }
  const { data } = await admin.from("documents").select("user_id").eq("id", doc.id);
  assert.deepEqual(data, [{ user_id: b.id }]);
});

test("stored files can't be listed, downloaded, linked, replaced or deleted directly", async () => {
  for (const client of [visitor(), a.client, guest]) {
    const store = client.storage.from(BUCKET);
    assert.deepEqual((await store.list(b.id)).data ?? [], []);
    assert.ok((await store.download(doc.path)).error);
    assert.ok((await store.createSignedUrl(doc.path, 60)).error);
    assert.ok((await store.upload(doc.path, "x", { upsert: true, contentType: "application/pdf" })).error);
    await store.remove([doc.path]);
  }
  assert.equal(await fileExists(doc.path), true);
});

test("the clean-up functions are closed to visitors", async () => {
  for (const client of [visitor(), a.client, guest]) {
    assert.ok((await client.rpc("run_purge")).error);
    assert.ok((await client.rpc("purge_token_ok", { token: "x" })).error);
  }
});
