import { useTranslations } from "next-intl";
import { signOut } from "../app/actions.ts";
import { Scales } from "./icons.tsx";
import { LanguageButton } from "./language.tsx";

export type Who = { id: string; guest: boolean; email?: string } | null | undefined;

// The round button for people who are signed in. Guests get "Sign in" from the header instead.
export function Account({ who }: { who: Who }) {
  const t = useTranslations("nav");
  if (!who || who.guest) return null;
  return (
    <>
      <button className="avatar" popoverTarget="account" aria-label={t("account")}>{(who.email ?? "?")[0].toUpperCase()}</button>
      <div className="menu" id="account" popover="auto">
        <p className="small soft">{who.email}</p>
        <a href="/documents">{t("myDocuments")}</a>
        <form action={signOut}><button>{t("signOut")}</button></form>
      </div>
    </>
  );
}

export function SiteHeader({ who }: { who: Who }) {
  const t = useTranslations("nav");
  return <header className="wrap nav"><a className="brand" href="/"><Scales />Legal Analyzer</a><nav><LanguageButton />{who && !who.guest ? <Account who={who} /> : <a className="second" href="/signin">{t("signIn")}</a>}</nav></header>;
}

export function SiteFooter({ reader, bye }: { reader?: "documents" | "deleted"; bye?: string }) {
  const t = useTranslations("foot");
  return <footer className="foot"><div className="wrap"><span>{t("copyright")}</span><span>{t("notAdvice")} <a href="/privacy">{t("privacy")}</a></span></div>{reader && <Reader key={bye} place={reader} bye={reader === "deleted" || !!bye} />}</footer>;
}

// The stick man who sits on the footer: he looks up at the documents, watches a deleted page fall, then waves. Decoration only.
function Reader({ place, bye }: { place: "documents" | "deleted"; bye: boolean }) {
  return (
    <svg className={`reader${bye ? " bye" : ""}${place === "documents" ? " left" : ""}`} style={{ "--x": place === "documents" ? "58%" : "45%" } as React.CSSProperties} viewBox="0 0 120 150" aria-hidden="true">
      <rect className="paper1" width="20" height="26" rx="2" />
      <path d="M46 57V98" /><path d="M46 68 28 82 24 99" /><path d="M46 98H74M48 98H62" />
      <g className="shin s2 low"><path d="M62 102V130l8 1" /></g><g className="shin s1 low"><path d="M74 102V132l9 1" /></g>
      <g className="arm"><path d="M46 68 60 82 72 92" /></g>
      <g className="headg"><circle className="face" cx="46" cy="40" r="16" /><circle className="dot" cx="50" cy="37" r="2.1" /><circle className="dot" cx="58" cy="37" r="2.1" /><path d="M51 46q3 2.5 6 0" strokeWidth="2.6" /></g>
    </svg>
  );
}
