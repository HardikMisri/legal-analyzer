// FR-10: documents expire after 7 days, can't be opened after that, and the daily job erases the file and its row.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { date, daysLeft, expiry, today } from "../lib/expiry.ts";
import { admin, fileExists, makeUser } from "../scripts/test-users.ts";

let user: Awaited<ReturnType<typeof makeUser>>;
before(async () => { user = await makeUser(true); });
after(() => user?.cleanUp());

test("documents get 7 days, counted from upload", () => {
  assert.equal(expiry("2026-12-22T10:00:00Z"), "2026-12-29T10:00:00.000Z");
});

test("dates and days are Indian ones", () => {
  const now = Date.parse("2026-12-22T10:00:00Z");
  assert.equal(date("2026-12-29T19:00:00Z"), "30 December 2026");
  assert.deepEqual(["2026-12-22T12:00:00Z", "2026-12-22T19:00:00Z", "2026-12-24T10:00:00Z"].map((d) => daysLeft(d, now)), [0, 1, 2]); // 19:00 is already the 23rd in India
  assert.equal(today(Date.parse("2026-12-22T19:00:00Z")), "2026-12-23");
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
