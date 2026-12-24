// FR-7, FR-9, FR-10 in the browser, with temporary accounts. No AI requests and no emails.
import { expect, test as base, type Page } from "@playwright/test";
import { fileExists, makeUser } from "../scripts/test-users.ts";

type User = Awaited<ReturnType<typeof makeUser>>;
const test = base.extend<{ user: User }>({ user: async ({}, use) => { const u = await makeUser(); await use(u); await u.cleanUp(); } });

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
  await expect(page.getByText(/^Expires on \d+ \w+ \d{4}$/)).toBeVisible();
  await expect(page.locator(".reader")).toBeVisible({ visible: !isMobile });
  expect(await fits(page)).toBe(true);

  await page.goto("/");
  await expect(page.getByRole("link", { name: "See your document" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);

  await page.goto("/documents");
  await page.getByRole("link", { name: "Open Offer letter.pdf" }).click();
  await expect(page.getByText(/^Expires on /)).toBeVisible();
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
