"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { createAccount, forgotPassword, google, setPassword, signIn, type GateProblem, type Reply } from "../app/actions.ts";
import { waiting } from "../lib/waiting.ts";
import { Google, Scales } from "./icons.tsx";
import { LanguageButton } from "./language.tsx";
import { Papers } from "./papers.tsx";

type Mode = "signin" | "create" | "forgot" | "password";

// Sign in, create an account, or reset a password.
export function Gate({ start, notice, documents }: { start: Mode; notice?: GateProblem; documents?: boolean }) {
  const [mode, setMode] = useState(start);
  const [doc, setDoc] = useState<string>(); // the name of a guest's document that waits to be saved
  useEffect(() => { waiting().then((w) => setDoc(w?.name)); }, []);
  return (
    <div className="gate">
      <div className="desk"><a className="brand" href="/"><Scales />Legal Analyzer</a><Papers /></div>
      <main className="door"><LanguageButton /><Door key={mode} mode={mode} go={setMode} notice={mode === start ? notice : undefined} doc={doc} documents={documents} /></main>
    </div>
  );
}

function Door({ mode, go, notice, doc, documents }: { mode: Mode; go: (m: Mode) => void; notice?: GateProblem; doc?: string; documents?: boolean }) {
  const t = useTranslations("gate");
  const problem = useTranslations("gateProblems");
  const [reply, act, busy] = useActionState({ signin: signIn, create: createAccount, forgot: forgotPassword, password: setPassword }[mode], {} as Reply);
  const [googled, withGoogle, leaving] = useActionState(google, {} as Reply);
  const error = reply.error ?? googled.error ?? notice;
  const form = (fields: ReactNode, button: string) => (
    <form action={act}>
      {error && <p className="problem" role="alert">{problem(error)}</p>}
      {fields}
      <button className="primary wide" disabled={busy || leaving}>{busy ? t("wait") : button}</button>
    </form>
  );
  const email = <div className="field"><label htmlFor="email">{t("email")}</label><input id="email" name="email" type="email" autoComplete="email" required /></div>;

  if (reply.sent) return (
    <div>
      <h1>{t("sentTitle")}</h1>
      <p className="soft">{t.rich(mode === "create" ? "sentCreate" : "sent", { email: reply.sent, b: (words) => <strong>{words}</strong> })}</p>
      {doc && mode === "create" && <div className="other"><p><strong>{t("sentWaiting")}</strong></p><p>{t("sentSaved")}</p></div>}
      <div className="row"><button className="second" onClick={() => go("signin")}>{t("back")}</button></div>
    </div>
  );
  if (mode === "forgot") return (
    <div>
      <h1>{t("resetTitle")}</h1>
      <p className="soft">{t("resetLead")}</p><br />
      {form(email, t("resetButton"))}
      <div className="row"><button className="linkish" onClick={() => go("signin")}>{t("back")}</button></div>
    </div>
  );
  if (mode === "password") return <div><h1>{t("newTitle")}</h1>{form(<Password fresh />, t("newButton"))}</div>;

  const fresh = mode === "create";
  return (
    <div>
      <h1>{t(fresh ? "createTitle" : "welcome")}</h1>
      <div className="swap"><button aria-pressed={!fresh} onClick={() => go("signin")}>{t("signIn")}</button><button aria-pressed={fresh} onClick={() => go("create")}>{t("create")}</button></div>
      {doc
        ? <div className="other"><p>{t.rich("waiting", { name: doc, b: (words) => <strong>{words}</strong> })}</p><a href="/?back">{t("toDocument")}</a></div>
        : documents && <div className="other"><p>{t("documents")}</p></div>}
      <form action={withGoogle}><button className="google wide" disabled={busy || leaving}><Google />{t("google")}</button></form>
      <div className="or">{t("or")}</div>
      {form(<>{email}<Password fresh={fresh} /></>, t(fresh ? "create" : "signIn"))}
      {fresh
        ? <p className="small soft under">{t("moves")}</p>
        : <p className="under"><button className="linkish small" onClick={() => go("forgot")}>{t("forgot")}</button></p>}
    </div>
  );
}

function Password({ fresh }: { fresh: boolean }) {
  const t = useTranslations("gate");
  const [shown, setShown] = useState(false);
  return (
    <>
      <div className="field pw">
        <label htmlFor="password">{t("password")}</label>
        <input id="password" name="password" type={shown ? "text" : "password"} autoComplete={fresh ? "new-password" : "current-password"} required minLength={fresh ? 10 : undefined} maxLength={72} aria-describedby={fresh ? "hint" : undefined} />
        <button type="button" className="eye" aria-label={t(shown ? "hidePassword" : "showPassword")} onClick={() => setShown(!shown)}>{t(shown ? "hide" : "show")}</button>
      </div>
      {fresh && <p className="small soft hint" id="hint">{t("hint")}</p>}
    </>
  );
}
