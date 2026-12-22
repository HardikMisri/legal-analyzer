// Typesets samples/employment-contract.txt as the PDF shown at /sample. Run: node scripts/sample-pdf.ts
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const lines = readFileSync("samples/employment-contract.txt", "utf8").trim().split(/\n+/).map((l) => l.replace(/&/g, "&amp;").replace(/</g, "&lt;"));
const html = lines.map((l, i) => (i === 0 ? `<h1>${l}</h1>` : /^\d+\. [A-Z ,-]+$/.test(l) ? `<h2>${l}</h2>` : `<p>${l}</p>`)).join("");
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Source+Serif+4:wght@400;600&display=swap">
<style>body{font:11.5pt/1.55 "Source Serif 4";color:#1c2320} h1{font-size:18pt;margin:0 0 16pt} h2{font-size:11pt;margin:16pt 0 5pt;break-after:avoid} p{margin:0 0 7pt;break-inside:avoid}</style>${html}`, { waitUntil: "networkidle" });
if (!(await page.evaluate(() => document.fonts.check('12px "Source Serif 4"')))) throw new Error("the font did not load");
await page.pdf({ path: "samples/employment-contract.pdf", format: "A4", margin: { top: "24mm", bottom: "24mm", left: "26mm", right: "24mm" } });
await browser.close();
