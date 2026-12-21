import { createCanvas, loadImage } from "@napi-rs/canvas";
import mammoth from "mammoth";
import { extractText, getDocumentProxy, renderPageAsImage } from "unpdf";
import { TYPES } from "../files.ts";
import { Problem } from "../problems.ts";

const MAX_SCANNED_PAGES = 20;

export type Part = { text: string } | { mimeType: string; data: string };

const document = (text: string): Part => ({ text: `The document:\n\n${text}` });
const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

// Turns an uploaded file into what the model can read: text for DOCX and PDF, the image itself for photos,
// and page images for scanned PDFs, which have no text inside. No outside service reads the file first.
export async function read(file: Uint8Array, mimeType: string): Promise<Part[]> {
  if (mimeType === TYPES.docx) {
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(file) }).catch(() => ({ value: "" }));
    if (!value.trim()) throw new Problem("unreadable", "no text in DOCX");
    return [document(value)];
  }
  if (mimeType !== TYPES.pdf) return [{ mimeType, data: base64(file) }];

  const pdf = await getDocumentProxy(file.slice()).catch((e: Error) => {
    throw new Problem(e.name === "PasswordException" ? "password" : "unreadable", `PDF reader: ${e.name}`);
  });
  const { text } = await extractText(pdf, { mergePages: true });
  // ponytail: a mostly scanned PDF with a little real text counts as text; check per page if that turns up
  if (text.trim().length > 100) return [document(text)];
  if (pdf.numPages > MAX_SCANNED_PAGES) throw new Problem("long-scan");

  const pages: Part[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const png = await renderPageAsImage(file.slice(), n, { canvasImport: () => import("@napi-rs/canvas"), scale: 2 });
    const image = await loadImage(Buffer.from(png));
    const canvas = createCanvas(image.width, image.height);
    canvas.getContext("2d").drawImage(image, 0, 0);
    pages.push({ mimeType: "image/jpeg", data: base64(await canvas.encode("jpeg", 75)) }); // about 10x smaller than PNG
  }
  return pages;
}
