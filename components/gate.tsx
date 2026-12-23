"use client";

import { useActionState, useState, type ReactNode } from "react";
import { createAccount, forgotPassword, google, setPassword, signIn, type Reply } from "../app/actions.ts";
import { Google, Scales } from "./icons.tsx";
import { Papers } from "./papers.tsx";

type Mode = "signin" | "create" | "forgot" | "password";

// Sign in, create an account, or reset a password.
export function Gate({ start, notice }: { start: Mode; notice?: string }) {
  const [mode, setMode] = useState(start);
  return (
    <div className="gate">
      <div className="desk"><a className="brand" href="/"><Scales />Legal Analyzer</a><Papers /></div>
      <main className="door"><Door key={mode} mode={mode} go={setMode} notice={mode === start ? notice : undefined} /></main>
    </div>
  );
}

function Door({ mode, go, notice }: { mode: Mode; go: (m: Mode) => void; notice?: string }) {
  const [reply, act, busy] = useActionState({ signin: signIn, create: createAccount, forgot: forgotPassword, password: setPassword }[mode], {} as Reply);
  const [googled, withGoogle, leaving] = useActionState(google, {} as Reply);
  const error = reply.error ?? googled.error ?? notice;
  const form = (fields: ReactNode, button: string) => (
    <form action={act}>
      {error && <p className="problem" role="alert">{error}</p>}
      {fields}
      <button className="primary wide" disabled={busy || leaving}>{busy ? "One moment…" : button}</button>
    </form>
  );
  const email = <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /></div>;

  if (reply.sent) return (
    <div>
      <h1>Check your email</h1>
      <p className="soft">We sent a link to <strong>{reply.sent}</strong>. Open it in this browser to finish. If it isn&apos;t there in a few minutes, look in your spam folder{mode === "create" ? ", or sign in if you already have an account" : ""}.</p>
      <div className="row"><button className="second" onClick={() => go("signin")}>Back to sign in</button></div>
    </div>
  );
  if (mode === "forgot") return (
    <div>
      <h1>Reset your password</h1>
      <p className="soft">Enter your email and we&apos;ll send you a link to choose a new one.</p><br />
      {form(email, "Send reset link")}
      <div className="row"><button className="linkish" onClick={() => go("signin")}>Back to sign in</button></div>
    </div>
  );
  if (mode === "password") return <div><h1>Choose a new password</h1>{form(<Password fresh />, "Save password")}</div>;

  const fresh = mode === "create";
  return (
    <div>
      <h1>{fresh ? "Create your account" : "Welcome back"}</h1>
      <div className="swap"><button aria-pressed={!fresh} onClick={() => go("signin")}>Sign in</button><button aria-pressed={fresh} onClick={() => go("create")}>Create account</button></div>
      <form action={withGoogle}><button className="google wide" disabled={busy || leaving}><Google />Continue with Google</button></form>
      <div className="or">or</div>
      {form(<>{email}<Password fresh={fresh} /></>, fresh ? "Create account" : "Sign in")}
      {fresh
        ? <p className="small soft under">Documents you added as a guest move into your account and are kept for 7 days from upload.</p>
        : <p className="under"><button className="linkish small" onClick={() => go("forgot")}>Forgot your password?</button></p>}
    </div>
  );
}

function Password({ fresh }: { fresh: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <div className="field pw">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type={shown ? "text" : "password"} autoComplete={fresh ? "new-password" : "current-password"} required minLength={fresh ? 10 : undefined} maxLength={72} aria-describedby={fresh ? "hint" : undefined} />
        <button type="button" className="eye" aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"}</button>
      </div>
      {fresh && <p className="small soft hint" id="hint">At least 10 characters.</p>}
    </>
  );
}
