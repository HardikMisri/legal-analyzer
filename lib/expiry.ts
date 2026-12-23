import type { useTranslations } from "next-intl";
import type { Language } from "./language.ts";

type Words = ReturnType<typeof useTranslations<"when">>;

// FR-10: guest documents are kept for 3 days after upload, signed-in documents for 7.
export const DAYS = { guest: 3, account: 7 };
const DAY = 86_400_000;

export const expiry = (created: string, guest: boolean) => new Date(Date.parse(created) + (guest ? DAYS.guest : DAYS.account) * DAY).toISOString();

// ponytail: dates are shown in Indian time for everyone; use the visitor's zone if people outside India use this
const ZONE = "Asia/Kolkata";
export const date = (iso: string, language: Language = "en") => new Date(iso).toLocaleDateString(language === "hi" ? "hi-IN-u-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: ZONE });

// Calendar days from today until the date: 0 is today, 1 is tomorrow.
export function daysLeft(iso: string, now = Date.now()) {
  const day = (t: number) => Date.parse(new Date(t).toLocaleDateString("en-CA", { timeZone: ZONE }));
  return Math.round((day(Date.parse(iso)) - day(now)) / DAY);
}

// For the home page: "1 document deletes tomorrow".
export function reminder(t: Words, iso: string, count: number, now = Date.now()) {
  const days = daysLeft(iso, now);
  return days <= 0 ? t("countToday", { count }) : days === 1 ? t("countTomorrow", { count }) : t("countInDays", { count, days });
}

export function deletes(t: Words, language: Language, iso: string, guest: boolean, now = Date.now()) {
  const days = daysLeft(iso, now);
  return t(days <= 0 ? "today" : days === 1 ? "tomorrow" : guest ? "on" : "inDays", { date: date(iso, language), days });
}
