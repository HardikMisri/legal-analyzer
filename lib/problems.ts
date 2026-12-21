// Everything that can go wrong, in words the visitor can act on.
export const PROBLEMS = {
  busy: { title: "The analysis service is busy", advice: "Your file is fine. Wait a minute, then try again.", next: "retry" },
  "images-down": { title: "The image service is down", advice: "We can't read photos and scans right now. We'll get back to this as soon as the service returns. Until then, upload a DOCX or a PDF with text you can select.", next: "choose" },
  "daily-limit": { title: "Today's free limit is used up", advice: "This demo can only analyse a set number of documents a day. Come back tomorrow, or look at a sample.", next: "sample" },
  "too-large": { title: "This file is larger than 50 MB", advice: "Upload a smaller file, or only the pages you need.", next: "choose" },
  "wrong-type": { title: "We can't open this type of file", advice: "Upload a PDF, DOCX, JPG or PNG.", next: "choose" },
  password: { title: "This PDF has a password", advice: "Remove the password, then upload it again.", next: "choose" },
  unreadable: { title: "We couldn't read the text", advice: "The file may be damaged, or the scan or photo may be blurred. Try a clearer copy with the whole page in view.", next: "choose" },
  "long-scan": { title: "This scan is too long", advice: "Scanned PDFs can have up to 20 pages. Upload only the pages you need.", next: "choose" },
  failed: { title: "Something went wrong", advice: "Check your internet connection, then try again.", next: "retry" },
} as const;

export type ProblemCode = keyof typeof PROBLEMS;

export class Problem extends Error {
  code: ProblemCode;
  constructor(code: ProblemCode, detail = "") {
    super(`${code} ${detail}`.trim());
    this.code = code;
  }
}
