import type { Metadata } from "next";
import { Anek_Devanagari, Instrument_Sans } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { LanguageProvider } from "../components/language.tsx";
import { COOKIE } from "../lib/language.ts";
import "./globals.css";

const font = Instrument_Sans({ subsets: ["latin", "latin-ext"], variable: "--font" }); // latin-ext has the rupee sign
const hindi = Anek_Devanagari({ subsets: ["devanagari"], variable: "--font-hindi", preload: false }); // only fetched when Hindi is on the page

export const metadata: Metadata = {
  title: "Legal Analyzer",
  description: "Upload a contract or notice and see what it says in plain language, with the risky clauses marked.",
};

export default async function Layout({ children }: { children: ReactNode }) {
  const language = (await cookies()).get(COOKIE)?.value === "hi" ? "hi" : "en";
  return <html lang={language} className={`${font.variable} ${hindi.variable}`}><body><LanguageProvider start={language}>{children}</LanguageProvider></body></html>;
}
