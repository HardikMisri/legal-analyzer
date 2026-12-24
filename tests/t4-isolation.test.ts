// NFR-4, AC-4: nobody can read, change, add or delete another person's documents, even when calling the database directly.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { BUCKET } from "../lib/files.ts";
import { admin, fileExists, makeUser, visitor } from "../scripts/test-users.ts";

let guestFile: string; // a guest's file while it is being read: a row without an owner
let a: Awaited<ReturnType<typeof makeUser>>, b: typeof a, doc: Awaited<ReturnType<typeof a.addDocument>>;
before(async () => { [a, b] = await Promise.all([makeUser(true), makeUser(true)]); doc = await b.addDocument("private.pdf");
  guestFile = randomUUID();
  const { error } = await admin.from("documents").insert({ id: guestFile, user_id: null, name: "guest", path: `guest/${guestFile}.pdf`, expires_at: new Date(Date.now() + 6e5).toISOString() });
  if (error) throw error;
  const asked = await admin.from("questions").insert({ document_id: doc.id, n: 1, question: "private?", answer: "yes" });
  if (asked.error) throw asked.error;
});
after(() => Promise.all([a?.cleanUp(), b?.cleanUp(), guestFile && admin.from("documents").delete().eq("id", guestFile)]));

test("the owner can read their document", async () => {
  const { data } = await b.client.from("documents").select("id, name");
  assert.deepEqual(data, [{ id: doc.id, name: "private.pdf" }]);
});

test("another signed-in person sees nothing, not even a guest's file", async () => {
  assert.deepEqual((await a.client.from("documents").select()).data, []);
  for (const id of [doc.id, guestFile]) assert.deepEqual((await a.client.from("documents").select().eq("id", id)).data, []);
});

test("questions can't be read or added directly, a 4th can't be stored, and they go with their document", async () => {
  for (const client of [visitor(), a.client, b.client]) {
    assert.equal((await client.from("questions").select()).error?.code, "42501");
    assert.equal((await client.from("questions").insert({ document_id: doc.id, n: 2, question: "x" })).error?.code, "42501");
  }
  const add = async (id: string, n: number) => (await admin.from("questions").insert({ document_id: id, n, question: "x" })).error?.code;
  assert.equal(await add(doc.id, 4), "23514");
  assert.equal(await add(doc.id, 1), "23505");
  const other = await b.addDocument("short-lived.pdf");
  assert.equal(await add(other.id, 1), undefined);
  await admin.from("documents").delete().eq("id", other.id);
  assert.deepEqual((await admin.from("questions").select().eq("document_id", other.id)).data, []);
});

test("someone without a session is refused", async () => {
  assert.equal((await visitor().from("documents").select()).error?.code, "42501");
});

test("nobody can add, change or delete rows directly, not even the owner", async () => {
  const row = { id: randomUUID(), user_id: b.id, name: "x", path: randomUUID(), expires_at: new Date(Date.now() + 1e9).toISOString() };
  for (const client of [a.client, b.client]) {
    assert.equal((await client.from("documents").insert(row)).error?.code, "42501");
    assert.equal((await client.from("documents").update({ user_id: a.id }).eq("id", doc.id)).error?.code, "42501");
    assert.equal((await client.from("documents").delete().eq("id", doc.id)).error?.code, "42501");
  }
  const { data } = await admin.from("documents").select("user_id").eq("id", doc.id);
  assert.deepEqual(data, [{ user_id: b.id }]);
});

test("stored files can't be listed, downloaded, linked, replaced or deleted directly", async () => {
  for (const client of [visitor(), a.client]) {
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
  for (const client of [visitor(), a.client]) {
    assert.ok((await client.rpc("run_purge")).error);
    assert.ok((await client.rpc("purge_token_ok", { token: "x" })).error);
  }
});
