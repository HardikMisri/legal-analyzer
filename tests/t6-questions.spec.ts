// AC-6, FR-6: 3 questions per document for people who are signed in. Only the test named "live" uses the AI (1 request).
import { readFileSync } from "node:fs";
import { expect, test as base, type Page } from "@playwright/test";
import { BUCKET } from "../lib/files.ts";
import { admin, makeUser } from "../scripts/test-users.ts";

type User = Awaited<ReturnType<typeof makeUser>>;
const test = base.extend<{ user: User }>({ user: async ({}, use) => { const u = await makeUser(); await use(u); await u.cleanUp(); } });
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const add = async (id: string, count: number) => { for (let n = 1; n <= count; n++) expect((await admin.from("questions").insert({ document_id: id, n, question: `Question ${n}?`, answer: `Answer ${n}.` })).error).toBeNull(); };
const stored = async (id: string) => (await admin.from("questions").select("n, question, answer").eq("document_id", id).order("n")).data!;
const askTab = (page: Page) => page.getByRole("tab", { name: "Ask" }).click();

async function signIn(page: Page, user: User) {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.locator("form").getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/documents$/);
}

test("the 4th question shows the demo screen, and another document still has its own 3", async ({ page, user }) => {
  const [full, fresh] = [await user.addDocument("full.pdf"), await user.addDocument("fresh.pdf")];
  await add(full.id, 3);
  await signIn(page, user);
  await page.goto(`/documents/${full.id}`);
  await askTab(page);
  await expect(page.getByText("Answer 3.")).toBeVisible(); // kept with the document
  await expect(page.getByText("0 questions left")).toBeVisible();
  await expect(page.getByLabel("Your question")).toHaveCount(0);
  await page.getByRole("button", { name: "Ask another question" }).click();
  const more = page.getByRole("dialog", { name: "You've used your 3 questions" });
  await expect(more.getByRole("heading", { name: "Talk to a lawyer" })).toBeVisible();
  await more.getByRole("button", { name: "See subscription" }).click();
  await expect(more.getByText("This is a demo. Nothing was bought or booked")).toBeVisible();
  expect(await fits(page)).toBe(true);
  await more.getByRole("button", { name: "Close" }).click();
  // The server refuses a 4th as well, without asking the AI.
  const fourth = await page.request.post("/api/ask", { data: { id: full.id, question: "One more?", language: "en" } });
  expect((await fourth.json()).limit).toBe(true);
  expect(await stored(full.id)).toHaveLength(3);

  await page.goto(`/documents/${fresh.id}`);
  await askTab(page);
  await expect(page.getByText("3 questions left")).toBeVisible();
  await expect(page.getByLabel("Your question")).toBeVisible();
});

test("asking shows the answer, and a failure keeps the question", async ({ page, user }) => {
  const doc = await user.addDocument("Offer letter.pdf");
  await signIn(page, user);
  await page.goto(`/documents/${doc.id}`);
  await askTab(page);
  let sent: unknown;
  await page.route("**/api/ask", (r) => { sent = r.request().postDataJSON(); return r.fulfill({ status: 502, json: { problem: "busy" } }); });
  const box = page.getByLabel("Your question");
  await box.fill("Can I leave early?");
  await page.locator("form").getByRole("button", { name: "Ask" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "The analysis service is busy" })).toBeVisible();
  await expect(box).toHaveValue("Can I leave early?");
  await expect(page.getByText("3 questions left")).toBeVisible();
  expect(sent).toEqual({ id: doc.id, question: "Can I leave early?", language: "en" });
  await page.unrouteAll();
  await page.route("**/api/ask", (r) => r.fulfill({ json: { questions: [{ n: 1, question: "Can I leave early?", answer: "Yes, with 90 days' notice." }] } }));
  await page.locator("form").getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText("Yes, with 90 days' notice.")).toBeVisible();
  await expect(page.getByText("2 questions left")).toBeVisible();
  await expect(box).toHaveValue("");
  await page.getByRole("tab", { name: "Ask" }).press("ArrowRight"); // the three tabs go round
  await expect(page.getByRole("tab", { name: "Summary" })).toHaveAttribute("aria-selected", "true");
});

test("a question that fails on the server doesn't count", async ({ page, user }) => {
  const doc = await user.addDocument("locked.pdf");
  await admin.storage.from(BUCKET).upload(doc.path, readFileSync("tests/fixtures/locked.pdf"), { contentType: "application/pdf", upsert: true });
  await signIn(page, user);
  const failed = await page.request.post("/api/ask", { data: { id: doc.id, question: "Why?", language: "en" } }); // refused before the AI is asked
  expect(failed.status()).toBe(502);
  expect(await stored(doc.id)).toEqual([]);
});

test("only the owner can ask, and only a proper question", async ({ page, user }) => {
  const other = await makeUser();
  try {
    const theirs = await other.addDocument("theirs.pdf"), mine = await user.addDocument("mine.pdf");
    const ask = async (id: string, question: string) => (await page.request.post("/api/ask", { data: { id, question, language: "en" } })).status();
    expect(await ask(theirs.id, "What is this?")).toBe(404); // a guest
    await signIn(page, user);
    expect(await ask(theirs.id, "What is this?")).toBe(404);
    expect(await ask(mine.id, "   ")).toBe(400);
    expect(await ask(mine.id, "x".repeat(301))).toBe(400);
    expect(await stored(theirs.id)).toEqual([]);
  } finally { await other.cleanUp(); }
});

test("the Ask tab is in Hindi too, and the sample has none", async ({ page, user }) => {
  const doc = await user.addDocument("Offer letter.pdf");
  await add(doc.id, 1);
  await signIn(page, user);
  await page.goto(`/documents/${doc.id}`);
  await page.getByRole("button", { name: "हिन्दी", exact: true }).click();
  await page.getByRole("tab", { name: "पूछें" }).click();
  await expect(page.getByText("2 सवाल बचे हैं")).toBeVisible();
  await expect(page.getByText("Answer 1.")).toBeVisible(); // stays in the language it was asked in
  expect(await fits(page)).toBe(true);
  await page.goto("/sample");
  await expect(page.getByRole("tab")).toHaveCount(2);
});

test("live: a question about the sample contract", async ({ page, user }) => {
  test.skip(test.info().project.name !== "desktop", "once is enough");
  test.setTimeout(330_000);
  const doc = await user.addDocument("employment-contract.pdf");
  await signIn(page, user);
  const res = await page.request.post("/api/ask", { data: { id: doc.id, question: "What do I pay if I leave before two years?", language: "hi" }, timeout: 300_000 });
  const reply = await res.json();
  console.log(res.status(), JSON.stringify(reply.questions?.map((q: { answer: string }) => q.answer) ?? reply));
  expect(res.status()).toBe(200);
  expect(reply.questions[0].answer).toMatch(/2,00,000|दो लाख|2 लाख/);
  expect(reply.questions[0].answer).toMatch(/[\u0900-\u097F]/);
});
