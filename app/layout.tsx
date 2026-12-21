import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { Scales } from "../components/icons.tsx";
import "./globals.css";

const font = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600"], variable: "--font" }); // latin-ext has the rupee sign

export const metadata: Metadata = {
  title: "Legal Analyzer",
  description: "Upload a contract or notice and see what it says in plain language, with the risky clauses marked.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body>
        <header className="site"><div className="wrap"><a className="brand" href="/"><Scales />Legal Analyzer</a></div></header>
        <main className="wrap">{children}</main>
        <footer><div className="wrap"><span>© 2026 Legal Analyzer. Built by Hardik.</span><span>Not legal advice. <a href="/privacy">Privacy</a></span></div></footer>
      </body>
    </html>
  );
}
