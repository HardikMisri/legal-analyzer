"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { keepDocument } from "../app/actions.ts";
import { upload } from "../lib/upload.ts";
import { letGo, waiting } from "../lib/waiting.ts";
import { Analyzer, Marks, type Opened } from "./analyzer.tsx";
import { Toast } from "./deleting.tsx";
import { SiteFooter, SiteHeader, type Who } from "./site.tsx";

type State = { step: "none" } | { step: "saving" | "failed"; name: string } | { step: "saved"; opened: Opened };

// My documents, right after signing in: a document that waited in this browser is saved to the account and opened.
export function Saving({ who, children }: { who: Who; children: ReactNode }) {
  const t = useTranslations("saving");
  const again = useTranslations("upload");
  const [state, setState] = useState<State>({ step: "none" });

  // The lock lets only one tab save it, for example when the link from the email opened a second one.
  const save = () => navigator.locks.request("waiting", async () => {
    const found = await waiting();
    if (!found) return setState({ step: "none" });
    const { file, name, sealed } = found;
    setState({ step: "saving", name });
    try {
      const id = await upload(file, name);
      const { expires_at } = await keepDocument(id, sealed);
      if (!expires_at) throw new Error("not saved");
      await letGo();
      history.replaceState(null, "", `/documents/${id}`);
      setState({ step: "saved", opened: { file, name, result: sealed.result, saved: { id, expires_at } } });
    } catch { setState({ step: "failed", name }); }
  });
  useEffect(() => { save(); }, []);

  if (state.step === "none") return children;
  if (state.step === "saved") return <><Toast>{t.rich("done", { name: state.opened.name, b: (words) => <strong>{words}</strong> })}</Toast><Analyzer who={who} opened={state.opened} /></>;
  const failed = state.step === "failed";
  return (
    <div className="home plainpage">
      <SiteHeader who={who} />
      <main className="wrap">
        <h1>{t(failed ? "failedTitle" : "title")}</h1>
        <p className="lead">{t(failed ? "failed" : "lead")}</p>
        <div className="drop solid narrowbox" role={failed ? "alert" : "status"}>
          {failed
            ? <><h2>{state.name}</h2><div className="row"><button className="primary" onClick={save}>{again("retry")}</button></div></>
            : <div className="work"><Marks /><div><h2>{state.name}</h2><p className="soft">{t("moving")}</p></div></div>}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
