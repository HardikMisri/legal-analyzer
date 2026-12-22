import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const font = Instrument_Sans({ subsets: ["latin", "latin-ext"], variable: "--font" }); // latin-ext has the rupee sign

export const metadata: Metadata = {
  title: "Legal Analyzer",
  description: "Upload a contract or notice and see what it says in plain language, with the risky clauses marked.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={font.variable}><body>{children}</body></html>;
}
