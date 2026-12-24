"use client";

import { useTranslations } from "next-intl";
import { SiteFooter, SiteHeader, type Who } from "./site.tsx";

export function Privacy({ who }: { who: Who }) {
  const t = useTranslations("privacy");
  return (
    <div className="privacy">
      <SiteHeader who={who} />
      <main className="wrap">
        <h1>{t("title")}</h1>
        {(["keep", "sooner", "who", "account", "browser", "ai"] as const).map((k) => <section key={k} className="find"><h2>{t(`${k}Title`)}</h2><p>{t(k)}</p></section>)}
      </main>
      <SiteFooter />
    </div>
  );
}
