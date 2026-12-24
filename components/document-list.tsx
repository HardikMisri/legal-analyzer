"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Deleted, DeleteButton, Expires } from "./deleting.tsx";
import { useLanguage } from "./language.tsx";
import { SiteFooter, SiteHeader, type Who } from "./site.tsx";

export type Item = { id: string; name: string; expires_at: string; type: { en: string; hi?: string }; risk: "high" | "medium" | "low" };
const PEN = { high: "high", medium: "check", low: "standard" };

export function DocumentList({ who, items }: { who: Who; items: Item[] }) {
  const t = useTranslations("documents");
  const risk = useTranslations("risk");
  const language = useLanguage();
  const [list, setList] = useState(items);
  const [leaving, setLeaving] = useState<Item>();
  const [gone, setGone] = useState<Item>();

  function leave(item: Item) {
    setLeaving(item); // the row slides away first
    setTimeout(() => { setList((l) => l.filter((d) => d.id !== item.id)); setGone(item); }, 280);
  }
  return (
    <div className="home plainpage">
      <SiteHeader who={who} />
      {gone && <Deleted key={gone.id} name={gone.name} />}
      <main className="wrap">
        <h1>{t("title")}</h1>
        <p className="who">{t("signedInAs", { email: who?.email ?? "" })}</p>
        <p className="soft small auto">{t("auto")}</p>
        {list.length > 0
          ? (
            <ul className="docs">
              {list.map((d) => (
                <li key={d.id} className={leaving?.id === d.id ? "bye" : undefined}>
                  <div><h2>{d.name}</h2><p className="soft">{d.type[language] ?? d.type.en}</p></div>
                  <div><span className={`pen label ${PEN[d.risk]}`}>{risk(d.risk)}</span></div>
                  <div><Expires on={d.expires_at} /></div>
                  <div className="acts"><a className="second" href={`/documents/${d.id}`} aria-label={t("openNamed", { name: d.name })}>{t("open")}</a><DeleteButton id={d.id} name={d.name} onDeleted={() => leave(d)} short /></div>
                </li>
              ))}
            </ul>
          )
          : <p className="lead">{t("empty")}</p>}
        <div className="row"><a className="primary" href="/">{t("upload")}</a></div>
      </main>
      <SiteFooter reader="documents" bye={gone?.id} />
    </div>
  );
}
