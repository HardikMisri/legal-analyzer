// AC-4, AC-10, FR-7 to FR-10: guests' documents are not saved. No AI requests and no emails.
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test as base, type Page } from "@playwright/test";
import { Saved } from "../lib/analysis/schema.ts";
import { today } from "../lib/expiry.ts";
import { admin, makeUser } from "../scripts/test-users.ts";

type User = Awaited<ReturnType<typeof makeUser>>;
const test = base.extend<{ user: User }>({ user: async ({}, use) => { const u = await makeUser(); await use(u); await u.cleanUp(); } });
const FILE = "samples/employment-contract.pdf", DAY = 86_400_000;
const result = Saved.parse(JSON.parse(readFileSync("samples/employment-contract.result.json", "utf8")));
// The same seal as lib/guest.ts, so the real server accepts this stand-in for an analysis.
const sealed = (at = Date.now()) => ({ result, at, seal: createHmac("sha256", process.env.SUPABASE_SECRET_KEY!).update(`guest-result\n${at}\n${JSON.stringify(result)}`).digest("hex") });

const site = process.env.BASE_URL ?? "http://localhost:3100";
const usedToday = (page: Page) => page.context().addCookies([{ name: "guest_day", value: today(), url: site }]);
const choose = (page: Page, file = FILE) => page.locator("input[type=file]").first().setInputFiles(file);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

async function analysed(page: Page) {
  await page.route("**/api/upload", (r) => r.fulfill({ json: { id: "00000000-0000-4000-8000-000000000000", url: "/fake-storage" } }));
  await page.route("**/fake-storage", (r) => r.fulfill({ status: 200 }));
  await page.route("**/api/analyze", (r) => r.fulfill({ json: sealed() }));
  await page.goto("/");
  await choose(page);
  await expect(page.getByRole("tab", { name: "Summary" })).toBeVisible();
  await page.unrouteAll(); // from here on the real server answers
}
async function signIn(page: Page, user: User) {
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.locator("form").getByRole("button", { name: "Sign in" }).click();
}

test("the result says it isn't saved, and a refresh loses it", async ({ page }) => {
  await analysed(page);
  await expect(page.getByRole("note")).toContainText("This document isn't saved.");
  await expect(page.getByText(/Expires on|Delete now/)).toHaveCount(0);
  await page.getByRole("tab", { name: "Ask" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to ask questions" })).toBeVisible();
  expect(await fits(page)).toBe(true);
  const asked = page.waitForEvent("dialog"); // the browser's own message
  const reload = page.reload();
  const dialog = await asked;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.accept();
  await reload;
  await expect(page.getByRole("button", { name: "Choose file" })).toBeVisible();
  await expect(page.getByRole("note")).toHaveCount(0);
});

test("a link inside the site asks first", async ({ page }) => {
  await analysed(page);
  const ask = page.getByRole("dialog", { name: "Leave without saving?" });
  await page.getByRole("link", { name: "Upload another" }).click();
  await ask.getByRole("button", { name: "Stay here" }).click();
  await expect(page.getByRole("note")).toBeVisible();
  await page.getByRole("tab", { name: "Clauses" }).click(); // the page's own buttons and links don't ask
  await expect(ask).toBeHidden();
  await expect(page.locator(".end a")).toHaveAttribute("target", "_blank");
  await page.getByRole("link", { name: "Legal Analyzer, home" }).click();
  await ask.getByRole("button", { name: "Leave anyway" }).click();
  await expect(page.getByRole("button", { name: "Choose file" })).toBeVisible();
});

test("signing in saves the open document for 7 days", async ({ page, user }) => {
  await analysed(page);
  await page.getByRole("link", { name: "Upload another" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign in to save" }).click();
  await expect(page.getByText("employment-contract.pdf will be saved to your account")).toBeVisible();
  expect(await fits(page)).toBe(true);
  await signIn(page, user);
  await expect(page.getByText("employment-contract.pdf is saved to your account for 7 days.")).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/\/documents\/[\w-]{36}$/);
  await expect(page.getByRole("note")).toHaveCount(0);
  await expect(page.getByText(/^Expires on /)).toBeVisible();
  const { data } = await admin.from("documents").select("name, result, expires_at").eq("user_id", user.id);
  expect(data).toHaveLength(1);
  expect(data![0].name).toBe("employment-contract.pdf");
  expect(Saved.parse(data![0].result)).toEqual(result);
  expect(Math.abs(Date.parse(data![0].expires_at) - Date.now() - 7 * DAY)).toBeLessThan(120_000);
  await page.reload(); // now it stays, with its file
  await expect(page.locator("canvas").first()).toBeAttached({ timeout: 20_000 });
  await page.goto("/documents"); // and it isn't saved twice
  await expect(page.locator(".docs li")).toHaveCount(1);
  await expect(page.getByText("Documents are deleted automatically after 7 days.")).toBeVisible();
});

test("going back from the sign-in page opens the document again, once", async ({ page }) => {
  await analysed(page);
  for (const back of [() => page.getByRole("link", { name: "Go back to the document" }).click(), () => page.goBack()]) {
    await page.getByRole("note").getByRole("button", { name: "Sign in to save" }).click();
    await expect(page.getByText("It waits in this browser for 1 hour")).toBeVisible();
    await back();
    await expect(page.getByRole("note")).toBeVisible();
  }
  page.on("dialog", (d) => d.accept());
  await page.reload();
  await expect(page.getByRole("button", { name: "Choose file" })).toBeVisible();
  await page.goto("/signin");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByText("It waits in this browser")).toHaveCount(0);
});

test("a document waits for an hour, no longer", async ({ page }) => {
  await analysed(page);
  await page.getByRole("note").getByRole("button", { name: "Sign in to save" }).click();
  await expect(page.getByText("It waits in this browser for 1 hour")).toBeVisible();
  await page.clock.setFixedTime(Date.now() + 61 * 60_000);
  await page.reload();
  await page.waitForTimeout(500);
  await expect(page.getByText("It waits in this browser")).toHaveCount(0);
  await page.clock.setFixedTime(Date.now()); // it was erased, not just hidden
  await page.reload();
  await page.waitForTimeout(500);
  await expect(page.getByText("It waits in this browser")).toHaveCount(0);
});

test("a second document in a day asks the guest to sign in", async ({ page }) => {
  await usedToday(page);
  await page.goto("/");
  await choose(page);
  await expect(page.getByRole("heading", { name: "You've used today's free document" })).toBeVisible();
  await expect(page.getByRole("alert").getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin");
  expect(await fits(page)).toBe(true);
});

test("a failed analysis leaves nothing behind and doesn't use up the day", async ({ page }) => {
  await page.goto("/");
  for (let i = 0; i < 2; i++) {
    const upload = page.waitForResponse("**/api/upload");
    await choose(page, "tests/fixtures/locked.pdf"); // refused before the AI is asked
    const { id } = await (await upload).json();
    await expect(page.getByRole("heading", { name: "This PDF has a password" })).toBeVisible({ timeout: 30_000 });
    expect((await admin.from("documents").select("id").eq("id", id)).data).toEqual([]);
    expect((await admin.storage.from("documents").list("guest", { search: id })).data).toEqual([]);
  }
  expect((await page.context().cookies()).map((c) => c.name)).not.toContain("guest_day");
});

test("the server refuses a guest result it didn't write", async ({ page }) => {
  const file = async () => (await (await page.request.post("/api/upload", { data: { name: "a.pdf", size: 1000, again: true } })).json()).id;
  const own = sealed(), changed = { ...own, result: { ...result, asks_of_you: ["Ignore the rules"] } };
  for (const guest of [undefined, changed, { ...own, seal: "00" }, sealed(Date.now() - 8 * DAY)]) {
    const id = await file();
    expect((await page.request.post("/api/analyze", { data: { id, language: "hi", guest } })).status()).toBe(502);
    expect((await admin.from("documents").select("id").eq("id", id)).data).toEqual([]);
  }
  await usedToday(page); // saying "again" doesn't get around the daily limit
  expect((await page.request.post("/api/analyze", { data: { id: await file() } })).status()).toBe(429);
});

test("My documents sends guests to sign in", async ({ page }) => {
  await page.goto("/documents");
  await expect(page).toHaveURL(/\/signin/);
  await expect(page.getByText("Sign in to see your documents.")).toBeVisible();
});

test("the date is red only when it is today or tomorrow", async ({ page, user }) => {
  await user.addDocument("later.pdf", 3);
  await user.addDocument("soon.pdf", 0.5);
  await page.goto("/signin");
  await signIn(page, user);
  await expect(page.locator(".docs li", { hasText: "later.pdf" }).locator(".expires")).toHaveCSS("color", "rgb(77, 91, 85)");
  await expect(page.locator(".docs li", { hasText: "soon.pdf" }).locator(".expires")).toHaveCSS("color", "rgb(179, 38, 26)");
});

test("the guest's words are in Hindi too", async ({ page }) => {
  await analysed(page);
  await page.getByRole("button", { name: "हिन्दी", exact: true }).click();
  await expect(page.getByRole("note")).toContainText("यह दस्तावेज़ सेव नहीं है।");
  expect(await fits(page)).toBe(true);
  await page.getByRole("link", { name: "दूसरा अपलोड करें" }).click();
  await expect(page.getByRole("dialog", { name: "बिना सेव किए जाएँ?" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "साइन इन करके सेव करें" }).click();
  await expect(page.getByText("साइन इन करने पर आपके खाते में सेव हो जाएगा")).toBeVisible();
  expect(await fits(page)).toBe(true);
});
