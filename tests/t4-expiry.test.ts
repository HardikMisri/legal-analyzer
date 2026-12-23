// FR-10: documents expire after 3 or 7 days, can't be opened after that, and the daily job erases the file and its row.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createTranslator } from "next-intl";
import { daysLeft, deletes, expiry, reminder } from "../lib/expiry.ts";
import { MESSAGES } from "../lib/language.ts";
import { admin, fileExists, makeUser } from "../scripts/test-users.ts";

const t = createTranslator({ locale: "en", messages: MESSAGES.en, namespace: "when" });
let user: Awaited<ReturnType<typeof makeUser>>;
before(async () => { user = await makeUser(); });
after(() => user?.cleanUp());

test("guests get 3 days and accounts 7, counted from upload", () => {
  assert.equal(expiry("2026-12-22T10:00:00Z", true), "2026-12-25T10:00:00.000Z");
  assert.equal(expiry("2026-12-22T10:00:00Z", false), "2026-12-29T10:00:00.000Z");
});

test("the date is shown with its year, in Indian time", () => {
  const now = Date.parse("2026-12-22T10:00:00Z");
  assert.equal(deletes(t, "en", "2026-12-25T10:00:00Z", true, now), "Deletes on 25 December 2026");
  assert.equal(deletes(t, "en", "2026-12-29T10:00:00Z", false, now), "Deletes in 7 days, on 29 December 2026");
  assert.equal(deletes(t, "en", "2026-12-23T10:00:00Z", true, now), "Deletes tomorrow, on 23 December 2026");
  assert.equal(deletes(t, "en", "2026-12-22T12:00:00Z", false, now), "Deletes today, on 22 December 2026");
  assert.equal(reminder(t, "2026-12-23T10:00:00Z", 1, now), "1 document deletes tomorrow");
  assert.equal(daysLeft("2026-12-22T19:00:00Z", now), 1); // already the 23rd in India
});

test("an expired document can't be read, then the daily job erases it and keeps the others", { timeout: 60_000 }, async () => {
  const old = await user.addDocument("old.pdf", -0.01);
  const live = await user.addDocument("live.pdf", 1);
  const { data } = await user.client.from("documents").select("id");
  assert.deepEqual(data, [{ id: live.id }]);

  const { error } = await admin.rpc("run_purge"); // exactly what the schedule runs
  assert.equal(error, null);
  for (let i = 0; i < 40 && (await fileExists(old.path)); i++) await new Promise((r) => setTimeout(r, 1000));
  assert.equal(await fileExists(old.path), false, "expired file erased");
  await new Promise((r) => setTimeout(r, 1000)); // the row goes right after the file
  const rows = await admin.from("documents").select("id").in("id", [old.id, live.id]);
  assert.deepEqual(rows.data, [{ id: live.id }]);
  assert.equal(await fileExists(live.path), true, "live file kept");
});

test("the clean-up function refuses callers without its token", async () => {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/purge`, { method: "POST", headers: { "x-purge-token": "wrong" } });
  assert.equal(res.status, 401);
});
