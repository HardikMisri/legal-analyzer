"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { post } from "../lib/post.ts";
import { Problem, type ProblemCode } from "../lib/problems.ts";
import type { Asked } from "../lib/supabase.ts";
import { useLanguage } from "./language.tsx";

const LIMIT = 3; // FR-6; the server and the database hold to it too

export function Ask({ id, asked }: { id: string; asked: Asked[] }) {
  const t = useTranslations("ask");
  const problem = useTranslations("problems");
  const language = useLanguage();
  const [list, setList] = useState(asked);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<ProblemCode>();
  const [demo, setDemo] = useState(false);
  const more = useRef<HTMLDialogElement>(null);
  const left = LIMIT - list.length;

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setFailed(undefined);
    try {
      const { questions, limit } = await post("/api/ask", { id, question: text, language });
      setList(questions);
      if (limit) more.current?.showModal(); // the last one was asked in another tab
      else setText("");
    } catch (e) { setFailed(e instanceof Problem ? e.code : "failed"); }
    setBusy(false);
  }
  return (
    <>
      <div className="block"><h2>{t("title")}</h2><p className="soft">{t("note")}</p></div>
      {list.map((a) => <article key={a.n} className="qa"><h3>{a.question}</h3><p>{a.answer}</p></article>)}
      {left > 0 ? (
        <form className="askform" onSubmit={send}>
          <label htmlFor="question">{t("yours")}</label>
          <textarea id="question" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} required readOnly={busy} />
          {failed && <p className="problem" role="alert">{problem(`${failed}.title`)}</p>}
          <div className="row"><span className="soft" role="status">{busy ? t("busy") : t("left", { n: left })}</span><button className="primary" disabled={busy}>{t("send")}</button></div>
        </form>
      ) : (
        <div className="askform"><div className="row"><span className="soft" role="status">{t("left", { n: 0 })}</span><button className="primary" onClick={() => { setDemo(false); more.current?.showModal(); }}>{t("another")}</button></div></div>
      )}
      <dialog ref={more} className="more" aria-labelledby="more">
        <h2 id="more">{t("usedTitle")}</h2>
        <p>{t("used")}</p>
        {(["subscribe", "lawyer"] as const).map((k) => <div key={k} className="option"><h3>{t(k)}</h3><p className="soft">{t(`${k}What`)}</p><button className="second" onClick={() => setDemo(true)}>{t(`${k}Button`)}</button></div>)}
        <div role="status">{demo && <p className="demo">{t("demo")}</p>}</div>
        <div className="row"><button className="second" onClick={() => more.current?.close()}>{t("close")}</button></div>
      </dialog>
    </>
  );
}
