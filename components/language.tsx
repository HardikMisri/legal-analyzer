"use client";

import { NextIntlClientProvider } from "next-intl";
import { createContext, useContext, useState, type ReactNode } from "react";
import { COOKIE, MESSAGES, type Language } from "../lib/language.ts";
import { Languages } from "./icons.tsx";

const Choice = createContext<{ language: Language; choose: (l: Language) => void }>({ language: "en", choose: () => {} });
export const useLanguage = () => useContext(Choice).language;

// Both languages are in the page, so switching is instant and keeps an open document, a half-filled form or a running upload.
export function LanguageProvider({ start, children }: { start: Language; children: ReactNode }) {
  const [language, setLanguage] = useState(start);
  function choose(l: Language) {
    document.cookie = `${COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = l;
    setLanguage(l);
  }
  return (
    <Choice value={{ language, choose }}>
      <NextIntlClientProvider locale={language} messages={MESSAGES[language]} timeZone="Asia/Kolkata">{children}</NextIntlClientProvider>
    </Choice>
  );
}

// Shows the other language, in its own script.
export function LanguageButton() {
  const { language, choose } = useContext(Choice);
  const other = language === "en" ? "hi" : "en";
  return <button type="button" className="lang" lang={other} onClick={() => choose(other)}><Languages />{other === "hi" ? "हिन्दी" : "English"}</button>;
}
