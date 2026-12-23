// FR-7, FR-9, FR-10 in the browser, with temporary accounts. No AI requests and no emails.
import { expect, test as base, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { BUCKET } from "../lib/files.ts";
import { admin, fileExists, makeUser } from "../scripts/test-users.ts";

type User = Awaited<ReturnType<typeof makeUser>>;
const test = base.extend<{ user: User }>({ user: async ({}, use) => { const u = await makeUser(); await use(u); await u.cleanUp(); } });
const result = JSON.parse(readFileSync("samples/employment-contract.result.json", "utf8"));

async function signIn(page: Page, user: User, password = user.password) {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("form").getByRole("button", { name: "Sign in" }).click();
}
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test("sign in, open a saved document, delete it, sign out", async ({ page, user, isMobile }) => {
  const doc = await user.addDocument("Offer letter.pdf");
  await signIn(page, user, "not the password");
  await expect(page.getByRole("alert").filter({ hasText: "don't match" })).toBeVisible();
  await signIn(page, user);
  await expect(page).toHaveURL(/\/documents$/);
  await expect(page.getByText(/^Deletes in 7 days, on \d+ \w+ \d{4}$/)).toBeVisible();
  await expect(page.locator(".reader")).toBeVisible({ visible: !isMobile });
  expect(await fits(page)).toBe(true);

  await page.goto("/");
  await expect(page.getByRole("link", { name: "See your document" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);

  await page.goto("/documents");
  await page.getByRole("link", { name: "Open Offer letter.pdf" }).click();
  await expect(page.getByText("Deletes in 7 days")).toBeVisible();
  await expect(page.locator("canvas").first()).toBeAttached({ timeout: 20_000 }); // the file itself is shown too

  await page.goto("/documents");
  await page.getByRole("button", { name: "Delete Offer letter.pdf" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  expect(await fileExists(doc.path)).toBe(true);
  await page.getByRole("button", { name: "Delete Offer letter.pdf" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("status")).toContainText("Offer letter.pdf and its explanation were deleted. We kept no copy.");
  await expect(page.getByText("Nothing here yet")).toBeVisible();
  expect(await fileExists(doc.path)).toBe(false);

  await page.getByRole("button", { name: "Your account" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("deleting an open document while signed in shows the stick man", async ({ page, user, isMobile }) => {
  const doc = await user.addDocument("Offer letter.pdf");
  await signIn(page, user);
  await expect(page).toHaveURL(/\/documents$/);
  await page.goto(`/documents/${doc.id}`);
  await page.getByRole("button", { name: "Delete now" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("heading", { name: "Document deleted" })).toBeVisible();
  await expect(page.locator(".reader.bye")).toBeVisible({ visible: !isMobile });
});

test("somebody else's or an expired document can't be opened", async ({ page, user }) => {
  const other = await makeUser();
  try {
    const [theirs, old] = [await other.addDocument("theirs.pdf"), await user.addDocument("old.pdf", -0.01)];
    for (const id of [theirs.id, "nonsense"]) { // without signing in
      await page.goto(`/documents/${id}`);
      await expect(page.getByRole("heading", { name: "This document isn't available" })).toBeVisible();
    }
    expect((await page.request.post("/api/analyze", { data: { id: theirs.id } })).status()).toBe(404);
    await signIn(page, user);
    await expect(page.getByText("Nothing here yet")).toBeVisible();
    for (const id of [theirs.id, old.id]) {
      await page.goto(`/documents/${id}`);
      await expect(page.getByRole("heading", { name: "This document isn't available" })).toBeVisible();
      expect((await page.request.post("/api/analyze", { data: { id } })).status()).toBe(404);
    }
    expect(await fits(page)).toBe(true);
  } finally { await other.cleanUp(); }
});

test("a guest sees a red date and can delete now or sign in to keep it", async ({ page }) => {
  await page.route("**/api/upload", (r) => r.fulfill({ json: { id: "00000000-0000-4000-8000-000000000000", url: "/fake-storage" } }));
  await page.route("**/fake-storage", (r) => r.fulfill({ status: 200 }));
  await page.route("**/api/analyze", (r) => r.fulfill({ json: { id: "00000000-0000-4000-8000-000000000000", guest: true, expires_at: new Date(Date.now() + 3 * 86_400_000).toISOString(), result } }));
  await page.goto("/");
  await page.locator("input[type=file]").first().setInputFiles("samples/employment-contract.pdf");
  const date = page.locator(".when");
  await expect(date).toHaveText(/^Deletes on \d+ \w+ \d{4}$/);
  await expect(date).toHaveCSS("color", "rgb(179, 38, 26)");
  await expect(page.getByRole("link", { name: "Keep for 7 days" })).toHaveAttribute("href", "/signin");
  await page.getByRole("button", { name: "Delete now" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("heading", { name: "Document deleted" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("employment-contract.pdf and its explanation were deleted");
  await expect(page.getByRole("button", { name: "Choose file" })).toBeVisible();
  await expect(page.locator(".reader")).toHaveCount(0); // the stick man is only for people who are signed in
  expect(await fits(page)).toBe(true);
});

test("the sign-in page explains problems and fits the screen", async ({ page }) => {
  await page.goto("/password"); // only opens from an email link
  await expect(page.getByText("That link didn't work here")).toBeVisible();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Email").fill("someone@example.com");
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.locator("form").getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible(); // refused, nothing sent
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Sign in" }).first().click();
  await page.getByRole("button", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  expect(await fits(page)).toBe(true);
});

test("a guest's document moves into their account when they sign in", async ({ page, user }) => { // needs guest mode switched on in Supabase
  test.skip(test.info().project.name !== "desktop", "once is enough");
  const upload = await page.request.post("/api/upload", { data: { name: "guest.pdf", size: 1000 } });
  expect(upload.status(), "guest mode is switched on").toBe(200);
  const { id } = await upload.json();
  const { data: row } = await admin.from("documents").select().eq("id", id).single();
  try { // stand in for the analysis, so no AI request is used
    await admin.storage.from(BUCKET).upload(row.path, readFileSync("samples/employment-contract.pdf"), { contentType: "application/pdf" });
    await admin.from("documents").update({ result, expires_at: new Date(Date.parse(row.created_at) + 3 * 86_400_000).toISOString() }).eq("id", id);
    await page.goto("/documents");
    await expect(page.getByText(/^Deletes on \d+ \w+ \d{4}$/)).toBeVisible();
    await signIn(page, user);
    await expect(page.getByRole("heading", { name: "guest.pdf" })).toBeVisible();
    await expect(page.getByText("Deletes in 7 days")).toBeVisible();
    const { data: moved } = await admin.from("documents").select("user_id").eq("id", id).single();
    expect(moved!.user_id).toBe(user.id);
  } finally {
    await admin.storage.from(BUCKET).remove([row.path]);
    await admin.auth.admin.deleteUser(row.user_id);
  }
});
