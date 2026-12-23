import en from "../messages/en.json" with { type: "json" };
import hi from "../messages/hi.json" with { type: "json" };

export type Language = "en" | "hi";
export const MESSAGES: Record<Language, typeof en> = { en, hi };
export const COOKIE = "language"; // remembers the visitor's choice; without it the site opens in English
