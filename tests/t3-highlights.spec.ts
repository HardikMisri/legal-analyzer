// AC-3: tapping a highlight scrolls to its explanation. Results are saved ones, so no AI requests or uploads are made.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { Analysis } from "../lib/analysis/schema.ts";
import { locate } from "../lib/locate.ts";

const ID = "00000000-0000-4000-8000-000000000000"; // no such document

const load = (path: string): Analysis => JSON.parse(readFileSync(path, "utf8"));
const flagged = (r: Analysis) => r.clauses.filter((c) => c.risk !== "standard").length;
const highlights = (page: Page) => page.locator(".doc [data-clause]");
// waits until scrolling and the sheet have stopped moving
const settled = (page: Page) => page.evaluate(async () => {
  const now = () => [".scroll", ".doc"].map((s) => document.querySelector(s)!.scrollTop).concat(document.querySelector(".panel")!.getBoundingClientRect().top).join();
  for (let last = "", still = 0; still < 4; ) { await new Promise((r) => setTimeout(r, 60)); still = now() === last ? still + 1 : 0; last = now(); }
});

async function analyse(page: Page, file: string, result: Analysis) {
  await page.route("**/api/upload", (r) => r.fulfill({ json: { id: ID, url: "/fake-storage" } }));
  await page.route("**/fake-storage", (r) => r.fulfill({ status: 200 }));
  await page.route("**/api/analyze", (r) => r.fulfill({ json: { id: ID, guest: true, expires_at: new Date(Date.now() + 3 * 86_400_000).toISOString(), result } }));
  await page.goto("/");
  await page.locator("input[type=file]").first().setInputFiles(file);
  await expect(page.getByRole("tab", { name: "Summary" })).toBeVisible();
}

async function expectExplained(page: Page, clause: number) {
  await expect(page.getByRole("tab", { name: "Clauses" })).toHaveAttribute("aria-selected", "true");
  await settled(page);
  const at = await page.evaluate((n) => {
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    return { item: box(`#clause-${n}`).top, area: box(".scroll").top, mark: box(`.doc [data-clause="${n}"]`).top, doc: box(".doc").top, sheet: innerWidth <= 860 ? box(".panel").top : innerHeight };
  }, clause);
  expect(at.item - at.area, "the explanation is at the top of its panel").toBeGreaterThan(-3);
  expect(at.item, "the explanation is on screen").toBeLessThan(page.viewportSize()!.height - 60);
  expect(at.mark, "the highlight is still visible").toBeGreaterThanOrEqual(at.doc);
  expect(at.mark, "the highlight is not under the sheet").toBeLessThan(at.sheet);
}

test("tapping any highlight in the sample PDF opens its explanation", async ({ page, isMobile }) => {
  const result = load("samples/employment-contract.result.json");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/sample");
  await expect(highlights(page)).toHaveCount(flagged(result));
  for (const clause of [0, 5, 14, 2]) { // first page, middle, last page, and back
    const mark = page.locator(`.doc [data-clause="${clause}"]`);
    await mark.scrollIntoViewIfNeeded();
    if (isMobile) { await page.getByRole("button", { name: /Press to resize/ }).focus(); await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); await settled(page); await mark.tap(); }
    else await mark.click();
    await expectExplained(page, clause);
    await expect(page.locator(`#clause-${clause}`)).toContainText(result.clauses[clause].meaning);
  }
  expect(errors).toEqual([]);
});

test("risk is shown by colour and by a text label", async ({ page }) => {
  await page.goto("/sample");
  await expect(highlights(page).first()).toHaveAttribute("aria-label", /^(High risk|Check carefully|Legal term): /);
  await expect(page.locator(".doc .tag")).toHaveCount(await highlights(page).count());
  await page.getByRole("tab", { name: "Clauses" }).click();
  for (const label of ["High risk", "Check carefully", "Legal term", "Standard"]) await expect(page.locator(".clause .label", { hasText: label }).first()).toBeVisible();
});

test("Show in document and the summary's links lead to the highlight", async ({ page }) => {
  await page.goto("/sample");
  await expect(highlights(page).first()).toBeAttached();
  await page.locator(".links a").nth(4).click();
  await settled(page);
  await expect(page.locator(".clause.on")).toHaveCount(1);
  const last = page.locator(".clause", { hasText: "Legal term" }).getByRole("button", { name: "Show in document" });
  await last.click();
  await settled(page);
  await expect(page.locator(".doc [data-clause='15']")).toBeInViewport();
});

test("keyboard: Enter on a highlight opens its explanation", async ({ page }) => {
  await page.goto("/sample");
  await page.locator('.doc [data-clause="5"]').focus();
  await page.keyboard.press("Enter");
  await expectExplained(page, 5);
});

test("a PDF with narrow margins keeps its labels off the text and on the page", async ({ page }) => {
  const result = load("tests/fixtures/loan-agreement.result.json");
  await analyse(page, "samples/loan-agreement.pdf", result);
  await expect(highlights(page)).toHaveCount(flagged(result));
  const bad = await page.evaluate(() => [...document.querySelectorAll(".page")].flatMap((p) => {
    const sheet = p.getBoundingClientRect();
    const text = Math.min(...[...p.querySelectorAll(".hl")].map((h) => h.getBoundingClientRect().left));
    return [...p.querySelectorAll(".tag")].map((t) => t.getBoundingClientRect()).filter((t) => t.left < sheet.left || t.right > text + 1).map((t) => [t.left - sheet.left, t.right - text]);
  }));
  expect(bad).toEqual([]);
});

test("a DOCX is shown as text with highlights", async ({ page }) => {
  const result = load("tests/fixtures/vendor-msa.result.json");
  await analyse(page, "tests/fixtures/vendor-msa.docx", result);
  await expect(page.locator(".paper")).toContainText("Kestrel IT Services LLP");
  const found = new Set(await highlights(page).evaluateAll((all) => all.map((m) => m.getAttribute("data-clause"))));
  expect(found.size).toBe(flagged(result));
  await highlights(page).first().click();
  await expectExplained(page, Number(await highlights(page).first().getAttribute("data-clause")));
});

test("Hindi explanations still highlight the English document", async ({ page }) => {
  const result = load("tests/fixtures/legal-notice.hi.result.json");
  await analyse(page, "samples/legal-notice.pdf", result);
  await expect.poll(async () => new Set(await highlights(page).evaluateAll((all) => all.map((m) => m.getAttribute("data-clause")))).size).toBe(flagged(result));
});

test("a Hindi PDF is highlighted although letters are missing from its text", async ({ page }) => {
  const result = load("tests/fixtures/hindi-legal-notice.result.json"); // a real answer from the model
  await analyse(page, "samples/hindi-legal-notice.pdf", result);
  await expect.poll(async () => new Set(await highlights(page).evaluateAll((all) => all.map((m) => m.getAttribute("data-clause")))).size).toBe(flagged(result));
  await highlights(page).nth(2).click();
  await expectExplained(page, 2);
});

test("a Hindi quote needs a close match with the same amounts", () => {
  const text = ["बकाया रा श पर 4 प्र तशत शुल्क द य होगा।", "नो टस का खच  5,500 रुपये आपको वहन करना होगा।"];
  const found = (quote: string) => locate([quote], text)[0]?.map((p) => p.run) ?? null;
  expect(found("नोटिस का खर्च 5,500 रुपये आपको वहन करना होगा।")).toEqual([1]);
  expect(found("नोटिस का खर्च 6,500 रुपये आपको वहन करना होगा।")).toBeNull();
  expect(found("कंपनी आपके गिरवी रखे वाहन को बेच सकती है।")).toBeNull();
  expect(locate(["The Company may keep the deposit"], ["The Company may keep a deposit"])[0]).toBeNull(); // English must match exactly
});

test("a clause that can't be found is still listed, with its wording", async ({ page }) => {
  const result = load("samples/employment-contract.result.json");
  result.clauses[2].quote = "This sentence is not in the document.";
  await analyse(page, "samples/employment-contract.pdf", result);
  await expect(highlights(page)).toHaveCount(flagged(result) - 1);
  await page.getByRole("tab", { name: "Clauses" }).click();
  const item = page.locator("#clause-2");
  await expect(item).toContainText("Not located in the document.");
  await item.getByRole("button", { name: "Show original wording" }).click();
  await expect(item.locator("blockquote")).toHaveText(result.clauses[2].quote);
});

for (const file of ["tests/fixtures/legal-notice-photo.jpg", "tests/fixtures/legal-notice-scan.pdf"])
  test(`no highlights, but every clause: ${file.split("/").pop()}`, async ({ page }) => {
    const result = load("tests/fixtures/legal-notice.hi.result.json");
    await analyse(page, file, result);
    await expect(page.getByText("Highlights aren't available for photos and scans.")).toBeVisible();
    await expect(highlights(page)).toHaveCount(0);
    await page.getByRole("tab", { name: "Clauses" }).click();
    await expect(page.getByRole("button", { name: "Show original wording" })).toHaveCount(result.clauses.length);
    await expect(page.locator(file.endsWith("pdf") ? ".page canvas" : ".photo").first()).toBeVisible();
  });

test("a document without clauses, such as a resume, has no empty sections", async ({ page }) => {
  await analyse(page, "samples/legal-notice.pdf", { overview: { document_type: "Resume", parties: ["Asha Verma"], purpose: "This is a resume.", overall_risk: "low" }, asks_of_you: [], key_dates: [], clauses: [], legal_terms: [], missing_or_unusual: [] });
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Summary", "Document details"]);
  await page.getByRole("tab", { name: "Clauses" }).click();
  await expect(page.getByText("There are no contract clauses in this document.")).toBeVisible();
});

test("the phone sheet drags between three heights, and is a side panel on a computer", async ({ page, isMobile }) => {
  await page.goto("/sample");
  await settled(page);
  const top = () => page.locator(".panel").evaluate((p) => Math.round(innerHeight - p.getBoundingClientRect().top));
  const { width, height } = page.viewportSize()!;
  if (!isMobile) {
    const [doc, panel] = [await page.locator(".doc").boundingBox(), await page.locator(".panel").boundingBox()];
    expect(panel!.x).toBeGreaterThanOrEqual(doc!.x + doc!.width - 1);
    return;
  }
  const drag = async (to: number) => {
    await page.mouse.move(width / 2, height - (await top()) + 14);
    await page.mouse.down();
    await page.mouse.move(width / 2, to, { steps: 8 });
    await page.waitForTimeout(150); // a slow drag, not a flick
    await page.mouse.up();
    await settled(page);
  };
  expect(Math.abs((await top()) - height / 2)).toBeLessThan(2);
  await drag(90);
  expect(await top()).toBe(height - 64);
  await drag(height - 30);
  expect(await top()).toBe(92);
  await highlights(page).first().tap();
  await settled(page);
  expect(Math.abs((await top()) - height / 2)).toBeLessThan(2);
  const end = page.locator(".scroll .end");
  await end.scrollIntoViewIfNeeded();
  await settled(page);
  await expect(end).toBeInViewport({ ratio: 0.9 });
});

test("locate ignores spacing, hyphens, quote marks and case, and spans pieces", () => {
  test.skip(test.info().project.name !== "desktop", "no browser needed");
  const runs = ["The Em-", "ployee’s  notice ", "period is 90 days. Pay on time. Pay on time."];
  expect(locate(["the employee's notice period"], runs)[0]).toEqual([{ run: 0, from: 0, to: 6 }, { run: 1, from: 0, to: 16 }, { run: 2, from: 0, to: 6 }]);
  const [a, b] = locate(["Pay on time.", "Pay on time."], runs);
  expect([a![0].from, b![0].from]).toEqual([19, 32]);
  expect(locate(["not here", ""], runs)).toEqual([null, null]);
});
