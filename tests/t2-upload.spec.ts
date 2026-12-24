// AC-2: uploads work. The "live" tests use real storage and 4 real AI requests; the rest use none.
import { closeSync, ftruncateSync, openSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { BUCKET, MAX_BYTES } from "../lib/files.ts";

for (const f of [".env.local", ".env"]) try { process.loadEnvFile(f); } catch {}
const { storage } = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);

const choose = (page: Page, file: string) => page.locator("input[type=file]").first().setInputFiles(file);
const stored = async (url: string) => {
  const [folder, name] = new URL(url).pathname.split("/").slice(-2);
  return (await storage.from(BUCKET).list(folder, { search: name })).data;
};
const desktopOnly = () => test.skip(test.info().project.name !== "desktop", "once is enough");

test.describe("live", () => {
  const cases = [
    { file: "samples/legal-notice.pdf", expected: /1,28,000/ },
    { file: "tests/fixtures/vendor-msa.docx", expected: /unlimited|your liability[^.]{0,40} no (financial )?(cap|limit)/i },
    { file: "tests/fixtures/legal-notice-scan.pdf", expected: /vacate|possession/i, image: true }, // on page 2, so both pages must be read
    { file: "tests/fixtures/legal-notice-photo.jpg", expected: /32,000|1,28,000/, image: true },
  ];
  for (const { file, expected, image } of cases) {
    test(file, async ({ page }) => {
      desktopOnly();
      test.setTimeout(330_000);
      await page.goto("/");
      const upload = page.waitForResponse("**/api/upload");
      await choose(page, file);
      await expect(page.getByRole("status")).toContainText(`Working on ${file.split("/").pop()}`);
      const { url } = await (await upload).json();

      await expect(page.getByRole("tab", { name: "Summary" }).or(page.getByRole("alert").locator("h2"))).toBeVisible({ timeout: 300_000 });
      // Hardik, 2026-12-21: while NVIDIA's image service is down, telling the visitor so is the accepted result.
      const down = image && (await page.getByRole("heading", { name: "The image service is down" }).isVisible());
      if (down) test.info().annotations.push({ type: "not read", description: "image service down" });
      else {
        await expect(page.getByRole("alert").locator("h2")).toHaveCount(0);
        await expect(page.getByText("This is not legal advice")).toBeVisible();
        await expect(page.locator(".panel")).toContainText(expected);
      }
      console.log(`${file}: ${down ? "image service down, visitor told" : "analysed"}`);

      expect(await stored(url), "a guest's file is deleted straight away").toEqual([]);
      expect((await page.context().cookies()).some((c) => c.name === "guest_day"), "only a finished analysis uses up the day").toBe(!down);
    });
  }
});

test("a locked PDF is explained and deleted without using an AI request", async ({ page }) => {
  desktopOnly();
  await page.goto("/");
  const upload = page.waitForResponse("**/api/upload");
  await choose(page, "tests/fixtures/locked.pdf");
  await expect(page.getByRole("heading", { name: "This PDF has a password" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Choose another file" })).toBeVisible();
  expect(await stored((await (await upload).json()).url)).toEqual([]);
});

test("wrong type and too large are refused by the page and the server", async ({ page, request }) => {
  await page.goto("/");
  await choose(page, "samples/legal-notice.txt");
  await expect(page.getByRole("heading", { name: "We can't open this type of file" })).toBeVisible();

  const big = test.info().outputPath("big.pdf");
  const fd = openSync(big, "w");
  ftruncateSync(fd, MAX_BYTES + 1);
  closeSync(fd);
  await choose(page, big);
  await expect(page.getByRole("heading", { name: "This file is larger than 50 MB" })).toBeVisible();

  expect((await request.post("/api/upload", { data: { name: "a.exe", size: 1 } })).status()).toBe(415);
  expect((await request.post("/api/upload", { data: { name: "a.pdf", size: MAX_BYTES + 1 } })).status()).toBe(413);
  expect((await request.post("/api/analyze", { data: { path: "../secret.pdf" } })).status()).toBe(400);
});

test("busy offers Try again, and the daily limit offers a sample", async ({ page }) => {
  let problem = "busy";
  let calls = 0;
  await page.route("**/api/upload", (route) => { calls++; return route.fulfill({ status: 502, json: { problem } }); });
  await page.goto("/");
  await choose(page, "samples/legal-notice.pdf");
  await expect(page.getByRole("heading", { name: "The analysis service is busy" })).toBeVisible();
  problem = "daily-limit";
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Today's free limit is used up" })).toBeVisible();
  expect(calls).toBe(2);
  await page.getByRole("link", { name: "See a sample" }).click();
  await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();
});

test("visitors are told when the image service is down", async ({ page }) => {
  await page.route("**/api/upload", (route) => route.fulfill({ status: 502, json: { problem: "images-down" } }));
  await page.goto("/");
  await choose(page, "tests/fixtures/legal-notice-photo.jpg");
  await expect(page.getByRole("heading", { name: "The image service is down" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose another file" })).toBeVisible();
});

test("the sample shows sections in the approved order", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try a sample" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Summary", "High-risk clauses", "What it asks of you", "Missing or unusual", "Legal terms", "Document details"]);
  await page.getByRole("tab", { name: "Clauses" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["High-risk clauses", "Other clauses"]);
});

test("every page fits the screen and shows the disclaimers", async ({ page, isMobile }) => {
  for (const path of ["/", "/sample", "/privacy"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
    await expect(page.getByText(/not legal advice/i).first()).toBeVisible();
  }
  await page.goto("/");
  await expect(page.getByText("Use sample or non-sensitive documents only")).toBeVisible();
  await expect(page.getByRole("button", { name: "Take photo" })).toBeVisible({ visible: isMobile });
});

test("uploads go to a private bucket", async () => {
  const { data } = await storage.getBucket(BUCKET);
  expect(data?.public).toBe(false);
});
