"use client";

import { useTranslations } from "next-intl";
import { When } from "./deleting.tsx";

// The words of the home page. They are client components so that the language button changes them at once.
export function Intro({ gone }: { gone?: boolean }) {
  const t = useTranslations();
  return <><h1>{t(gone ? "upload.goneTitle" : "home.title")}</h1><p className="lead">{t(gone ? "upload.goneLead" : "home.lead")}</p></>;
}

export function SavedNote({ expires_at, guest, count, total }: { expires_at: string; guest: boolean; count: number; total: number }) {
  const t = useTranslations("home");
  return <div className="saved"><When expires_at={expires_at} guest={guest} count={count} /><a className="linkish" href="/documents">{t("see", { count: total })}</a></div>;
}

export function Below() {
  const t = useTranslations("home");
  return (
    <>
      <section className="finds">
        <div className="wrap">
          <h2>{t("foundTitle")}</h2>
          <p className="lead">{t("foundLead")}</p>
          <div className="find"><h3>{t("moneyTitle")}</h3><p>{t.rich("money", { pen: (words) => <span className="pen high">{words}</span> })}</p></div>
          <div className="find"><h3>{t("doTitle")}</h3><p>{t.rich("do", { pen: (words) => <span className="pen check">{words}</span> })}</p></div>
          <div className="find"><h3>{t("missingTitle")}</h3><p>{t("missing")}</p></div>
          <div className="row"><a className="second" href="/sample">{t("openSample")}</a></div>
        </div>
      </section>
      <section className="care">
        <div className="wrap">
          <h2>{t("fileTitle")}</h2>
          <div><p>{t("fileDeletes")}</p><p>{t("fileAi")}</p></div>
        </div>
      </section>
    </>
  );
}
