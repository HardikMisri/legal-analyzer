// AC-5: every screen switches between English and Hindi. Saved results and temporary accounts only; no AI requests or emails.
import { readFileSync } from "node:fs";
import { expect, test as base, type Page } from "@playwright/test";
import { admin, makeUser } from "../scripts/test-users.ts";

type User = Awaited<ReturnType<typeof makeUser>>;
const test = base.extend<{ user: User }>({ user: async ({}, use) => { const u = await makeUser(); await use(u); await u.cleanUp(); } });
const english = JSON.parse(readFileSync("samples/employment-contract.result.json", "utf8"));
const hindi = JSON.parse(readFileSync("samples/employment-contract.hi.result.json", "utf8"));
const ID = "00000000-0000-4000-8000-000000000000"; // no such document

const button = (page: Page, name: "हिन्दी" | "English") => page.getByRole("button", { name, exact: true });
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

// Words of the other language, in text and in labels for screen readers. The contract keeps its own words, so it is left out.
const strays = (page: Page, looking: "en" | "hi") => page.evaluate((looking) => {
  const skip = ".sheet p,.sheet h3,.leaf,.page .sr,.paper,blockquote,.file,.lang,.brand,.docs h2,.menu .soft,.who,.terms dt,script,style,next-route-announcer,[hidden]";
  const known = /Legal Analyzer|Hardik|Google|PDF|DOCX|JPG|PNG|ESI|GST|SOW|[\w.-]+@[\w.-]+|[\w -]+\.(pdf|docx)|Northwind Softech Private Limited|Ms\. Riya Sharma/g;
  const wrong = (s: string) => looking === "hi" ? /[\u0900-\u097F]/.test(s) : /[A-Za-z]{3}/.test(s.replace(known, ""));
  const found: string[] = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode()); ) if (!n.parentElement!.closest(skip) && wrong(n.nodeValue!)) found.push(n.nodeValue!);
  for (const e of document.querySelectorAll("[aria-label]:not(.hl):not(mark)")) if (!e.closest(".leaf,.sheet,.brand") && wrong(e.getAttribute("aria-label")!)) found.push(`label: ${e.getAttribute("aria-label")}`);
  return found;
}, looking);

// The screen is in Hindi: check it, switch to English, check again, and switch back.
async function bothWays(page: Page, screen: string) {
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  expect(await strays(page, "en"), `${screen}: English left in Hindi`).toEqual([]);
  expect(await fits(page), `${screen} fits in Hindi`).toBe(true);
  await button(page, "English").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(await strays(page, "hi"), `${screen}: Hindi left in English`).toEqual([]);
  expect(await fits(page), `${screen} fits in English`).toBe(true);
  await button(page, "हिन्दी").click();
}
const inHindi = (page: Page) => page.context().addCookies([{ name: "language", value: "hi", url: process.env.BASE_URL ?? "http://localhost:3100" }]);

async function upload(page: Page, answer: (language: string | undefined, call: number) => object | number) {
  const calls: (string | undefined)[] = [];
  await page.route("**/api/upload", (r) => r.fulfill({ json: { id: ID, url: "/fake-storage" } }));
  await page.route("**/fake-storage", (r) => r.fulfill({ status: 200 }));
  await page.route("**/api/analyze", (r) => {
    const { language } = r.request().postDataJSON();
    calls.push(language);
    const result = answer(language, calls.length);
    return typeof result === "number" ? r.fulfill({ status: result, json: { problem: "busy" } }) : r.fulfill({ json: { id: ID, guest: true, expires_at: new Date(Date.now() + 3 * 86_400_000).toISOString(), result } });
  });
  await page.goto("/");
  await page.locator("input[type=file]").first().setInputFiles("samples/employment-contract.pdf");
  return calls;
}

test("the site opens in English, switches at once and remembers the choice", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Understand a document before you sign it");
  await button(page, "हिन्दी").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("साइन करने से पहले दस्तावेज़ को समझें");
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("गोपनीयता");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
});

test("every screen for guests", async ({ page }) => {
  await inHindi(page);
  for (const path of ["/", "/privacy", "/documents", "/documents/nonsense", "/signin", "/signin?problem=link"]) {
    await page.goto(path);
    await bothWays(page, path);
  }
  await page.getByRole("button", { name: "खाता बनाएँ" }).click();
  await bothWays(page, "create account");
  await page.getByRole("button", { name: "साइन इन" }).first().click();
  await page.getByRole("button", { name: "पासवर्ड भूल गए?" }).click();
  await bothWays(page, "forgot password");
  await page.goto("/sample");
  await expect(page.locator(".doc [data-clause]").first()).toBeVisible();
  await bothWays(page, "sample summary");
  await page.getByRole("tab", { name: "शर्तें" }).click();
  await bothWays(page, "sample clauses");
});

test("every problem message", async ({ page }) => {
  await inHindi(page);
  for (const problem of ["busy", "images-down", "daily-limit", "unreadable", "failed"]) {
    await page.unrouteAll();
    await page.route("**/api/upload", (r) => r.fulfill({ status: 502, json: { problem } }));
    await page.goto("/");
    await page.locator("input[type=file]").first().setInputFiles("samples/employment-contract.pdf");
    await expect(page.getByRole("alert").locator("h2")).toBeVisible();
    await bothWays(page, problem);
  }
});

test("signed in: messages, documents, deleting, and what was typed is kept", async ({ page, user, isMobile }) => {
  const doc = await user.addDocument("Offer letter.pdf");
  await admin.from("documents").update({ result: { ...english, hi: hindi } }).eq("id", doc.id);
  await inHindi(page);
  await page.goto("/signin");
  await page.getByLabel("ईमेल").fill(user.email);
  await page.getByLabel("पासवर्ड", { exact: true }).fill("not the password");
  await page.locator("form").getByRole("button", { name: "साइन इन" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "मेल नहीं खाते" })).toBeVisible();
  await page.getByLabel("ईमेल").fill(user.email);
  await bothWays(page, "wrong password");
  await expect(page.getByLabel("ईमेल")).toHaveValue(user.email);
  await page.getByLabel("पासवर्ड", { exact: true }).fill(user.password);
  await page.locator("form").getByRole("button", { name: "साइन इन" }).click();

  await expect(page).toHaveURL(/\/documents$/);
  await expect(page.getByText(hindi.overview.document_type)).toBeVisible();
  await expect(page.getByText(/^7 दिन में नष्ट होगा, \d+ \S+ \d{4} को$/)).toBeVisible();
  await bothWays(page, "my documents");
  await page.getByRole("button", { name: "आपका खाता" }).click();
  expect(await strays(page, "en"), "account menu").toEqual([]);

  await page.goto(`/documents/${doc.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(hindi.overview.document_type);
  await bothWays(page, "saved document");
  // Already explained in Hindi, so the server answers from what is saved.
  const saved = await page.request.post("/api/analyze", { data: { id: doc.id, language: "hi" } });
  expect((await saved.json()).result.hi.overview.purpose).toBe(hindi.overview.purpose);

  await page.getByRole("button", { name: "अभी नष्ट करें" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "नष्ट करें" }).click();
  await expect(page.getByRole("heading", { name: "दस्तावेज़ नष्ट कर दिया गया" })).toBeVisible();
  await expect(page.locator(".reader")).toBeVisible({ visible: !isMobile });
  await bothWays(page, "deleted");
});

test("an English result is explained in Hindi on request, once", async ({ page }) => {
  let files = 0;
  page.on("request", (r) => { if (r.url().includes("pdf.worker")) files++; });
  const calls = await upload(page, (language, call) => (language !== "hi" ? english : call === 2 ? 502 : { ...english, hi: hindi }));
  await expect(page.locator(".doc [data-clause]").first()).toBeVisible();
  const marks = await page.locator(".doc [data-clause]").count(), loaded = files;
  expect(loaded).toBeGreaterThan(0);
  await button(page, "हिन्दी").click();
  await expect(page.getByText("यह व्याख्या अंग्रेज़ी में है।")).toBeVisible();
  await page.getByRole("button", { name: "हिन्दी में समझाएँ" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "व्यस्त" })).toBeVisible(); // failed: the English one stays, try again
  await page.getByRole("button", { name: "हिन्दी में समझाएँ" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(hindi.overview.document_type);
  await expect(page.getByText("यह व्याख्या अंग्रेज़ी में है।")).toHaveCount(0);
  expect(await page.locator(".doc [data-clause]").count(), "the same highlights").toBe(marks);
  await bothWays(page, "result");
  expect(calls).toEqual([undefined, "hi", "hi"]); // switching back and forth asks for nothing
  expect(files, "the document is not loaded again").toBe(loaded);
});

test("an upload in Hindi is explained in Hindi, or in English if only that step fails", async ({ page }) => {
  await inHindi(page);
  const calls = await upload(page, (language) => (language === "hi" ? { ...english, hi: hindi } : english));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(hindi.overview.document_type);
  expect(calls).toEqual([undefined, "hi"]);
  await page.unrouteAll();
  await upload(page, (language) => (language === "hi" ? 502 : english));
  await expect(page.getByRole("button", { name: "हिन्दी में समझाएँ" })).toBeVisible();
});
