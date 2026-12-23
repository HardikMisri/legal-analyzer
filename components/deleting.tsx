"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { deleteDocument } from "../app/actions.ts";
import { deletes, reminder } from "../lib/expiry.ts";
import { Clock, Tick } from "./icons.tsx";

export type Saved = { id: string; expires_at: string; guest: boolean };

// The deletion date: red for guests, blue for people with an account. The clock keeps it apart from the risk colours.
export const When = ({ expires_at, guest, count }: Pick<Saved, "expires_at" | "guest"> & { count?: number }) => (
  <span className={`when ${guest ? "guest" : "user"}`}><Clock />{count ? reminder(expires_at, count) : deletes(expires_at, guest)}</span>
);

export function DeleteButton({ id, name, onDeleted, children }: { id: string; name: string; onDeleted: () => void; children: ReactNode }) {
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
      <button className="second" aria-label={children === "Delete" ? `Delete ${name}` : undefined} onClick={() => { setFailed(false); dialog.current?.showModal(); }}>{children}</button>
      <dialog ref={dialog} aria-labelledby={`ask-${id}`}>
        <h2 id={`ask-${id}`}>Delete this document?</h2>
        <p><strong>{name}</strong> and its explanation will be deleted now. This can&apos;t be undone.</p>
        {failed && <p className="problem" role="alert">It wasn&apos;t deleted. Check your connection and try again.</p>}
        <div className="row">
          <button className="second" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="danger" disabled={busy} onClick={confirm}>{busy ? "Deleting…" : "Delete"}</button>
        </div>
      </dialog>
    </>
  );
}

// The message after deleting. Give it a new key to show it again.
export function Deleted({ name }: { name: string }) {
  const [shown, setShown] = useState(true);
  useEffect(() => { const t = setTimeout(() => setShown(false), 6000); return () => clearTimeout(t); }, []);
  return shown && <div className="toast" role="status"><Tick /><span><strong>{name}</strong> and its explanation were deleted. We kept no copy.</span></div>;
}
