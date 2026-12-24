"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { Sealed } from "../lib/guest.ts";
import { hold, letGo } from "../lib/waiting.ts";

const Save = createContext(() => {});

// Around a guest's open document, which exists only on this page (FR-9): shows that, and asks before a link leaves it.
// Closing or refreshing can only show the browser's own message; browsers don't allow our words or a button there.
export function Unsaved({ file, name, sealed, children }: { file: Blob; name: string; sealed: Sealed; children: (notice: ReactNode) => ReactNode }) {
  const t = useTranslations("unsaved");
  const leaving = useRef(false);
  const to = useRef("/");
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (!leaving.current) e.preventDefault(); };
    const back = (e: PageTransitionEvent) => { if (e.persisted) { leaving.current = false; letGo(); } }; // the browser's Back button brought this page back as it was
    addEventListener("beforeunload", warn);
    addEventListener("pageshow", back);
    return () => { removeEventListener("beforeunload", warn); removeEventListener("pageshow", back); };
  }, []);

  async function save() {
    dialog.current?.close();
    try { await hold({ file, name, sealed }); } catch { return setFailed(true); } // stay: leaving now would lose it
    leaving.current = true;
    history.replaceState(null, "", "/?back"); // so that Back from the sign-in page opens it again
    location.assign("/signin");
  }
  function check(e: MouseEvent) {
    const link = (e.target as Element).closest("a");
    if (!link || link.target || link.getAttribute("href")!.startsWith("#") || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    to.current = link.href;
    dialog.current?.showModal();
  }
  return (
    <Save value={save}>
      <div onClickCapture={check}>
        {children(
          <div className="unsaved" role="note">
            {failed ? <p role="alert">{t("cantHold")}</p> : <p><strong>{t("title")}</strong> <span className="wide">{t("long")}</span><span className="narrow">{t("short")}</span></p>}
            <SaveButton />
          </div>,
        )}
      </div>
      <dialog ref={dialog} className="leave" aria-labelledby="leave">
        <h2 id="leave">{t("leaveTitle")}</h2>
        <p>{t("lost")}</p>
        <p>{t("offer")}</p>
        <div className="row">
          <SaveButton primary />
          <button className="second" onClick={() => { leaving.current = true; location.assign(to.current); }}>{t("leave")}</button>
          <button onClick={() => dialog.current?.close()}>{t("stay")}</button>
        </div>
      </dialog>
    </Save>
  );
}

export function SaveButton({ primary, children }: { primary?: boolean; children?: ReactNode }) {
  const t = useTranslations("unsaved");
  return <button className={primary ? "primary" : undefined} onClick={useContext(Save)}>{children ?? t("save")}</button>;
}
