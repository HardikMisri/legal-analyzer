import type { Language } from "./language.ts";

// FR-10: signed-in documents are kept for 7 days after upload. Guests' documents are not saved.
const DAY = 86_400_000;
export const expiry = (created: string | number) => new Date(new Date(created).getTime() + 7 * DAY).toISOString();

// ponytail: dates are shown in Indian time for everyone; use the visitor's zone if people outside India use this
const ZONE = "Asia/Kolkata";
export const date = (iso: string, language: Language = "en") => new Date(iso).toLocaleDateString(language === "hi" ? "hi-IN-u-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: ZONE });

// The calendar day in India, such as 2026-12-24.
export const today = (now = Date.now()) => new Date(now).toLocaleDateString("en-CA", { timeZone: ZONE });

// Calendar days from today until the date: 0 is today, 1 is tomorrow.
export const daysLeft = (iso: string, now = Date.now()) => Math.round((Date.parse(today(Date.parse(iso))) - Date.parse(today(now))) / DAY);
