"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteDocument } from "../app/actions.ts";
import { deletes, reminder } from "../lib/expiry.ts";
import { Clock, Tick } from "./icons.tsx";
import { useLanguage } from "./language.tsx";

export type Saved = { id: string; expires_at: string; guest: boolean };

// The deletion date: red for guests, blue for people with an account. The clock keeps it apart from the risk colours.
export function When({ expires_at, guest, count }: Pick<Saved, "expires_at" | "guest"> & { count?: number }) {
  const t = useTranslations("when");
  const language = useLanguage();
  return <span className={`when ${guest ? "guest" : "user"}`}><Clock />{count ? reminder(t, expires_at, count) : deletes(t, language, expires_at, guest)}</span>;
}

export function DeleteButton({ id, name, onDeleted, short }: { id: string; name: string; onDeleted: () => void; short?: boolean }) {
  const t = useTranslations("delete");
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  const confirm = () => start(async () => {
    const { ok } = await deleteDocument(id).catch(() => ({ ok: false }));
    setFailed(!ok);
    if (ok) { dialog.current?.close(); onDeleted(); }
  });
  return (
    <>
      <button className="second" aria-label={short ? t("named", { name }) : undefined} onClick={() => { setFailed(false); dialog.current?.showModal(); }}>{t(short ? "short" : "now")}</button>
      <dialog ref={dialog} aria-labelledby={`ask-${id}`}>
        <h2 id={`ask-${id}`}>{t("ask")}</h2>
        <p>{t.rich("warn", { name, b: (words) => <strong>{words}</strong> })}</p>
        {failed && <p className="problem" role="alert">{t("failed")}</p>}
        <div className="row">
          <button className="second" disabled={busy} onClick={() => dialog.current?.close()}>{t("cancel")}</button>
          <button className="danger" disabled={busy} onClick={confirm}>{t(busy ? "busy" : "short")}</button>
        </div>
      </dialog>
    </>
  );
}

// The message after deleting. Give it a new key to show it again.
export function Deleted({ name }: { name: string }) {
  const t = useTranslations("delete");
  const [shown, setShown] = useState(true);
  useEffect(() => { const t = setTimeout(() => setShown(false), 6000); return () => clearTimeout(t); }, []);
  return shown && <div className="toast" role="status"><Tick /><span>{t.rich("done", { name, b: (words) => <strong>{words}</strong> })}</span></div>;
}
