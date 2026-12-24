"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SavedAnalysis } from "../lib/analysis/schema.ts";
import { extension, MAX_BYTES, TYPES } from "../lib/files.ts";
import type { Sealed } from "../lib/guest.ts";
import type { Language } from "../lib/language.ts";
import { post } from "../lib/post.ts";
import { Problem, PROBLEMS, type ProblemCode } from "../lib/problems.ts";
import { guestInHindi, upload } from "../lib/upload.ts";
import type { Asked } from "../lib/supabase.ts";
import { letGo, waiting } from "../lib/waiting.ts";
import { Deleted, type Saved } from "./deleting.tsx";
import { useLanguage } from "./language.tsx";
import { Papers } from "./papers.tsx";
import { Results } from "./results.tsx";
import { SiteFooter, SiteHeader, type Who } from "./site.tsx";

type State =
  | { step: "upload" }
  | { step: "waiting"; file: File }
  | { step: "error"; file: File; code: ProblemCode }
  | { step: "results"; opened: Opened };

// saved: in the account of someone who is signed in. guest: only on this page.
export type Opened = { file: Blob | string; name: string; result: SavedAnalysis } & ({ saved: Saved; asked?: Asked[] } | { guest: Sealed; file: Blob });

async function analyse(file: File, language: Language): Promise<Opened> {
  if (!TYPES[extension(file.name)]) throw new Problem("wrong-type");
  if (file.size > MAX_BYTES) throw new Problem("too-large");
  const id = await upload(file, file.name);
  const english = await post("/api/analyze", { id });
  // If only the Hindi step fails, the English result opens with a button to try Hindi again.
  if (english.seal) {
    const guest: Sealed = language === "hi" ? await guestInHindi(file, file.name, english).catch(() => english) : english;
    return { file, name: file.name, result: guest.result, guest };
  }
  const { result, ...saved } = language === "hi" ? await post("/api/analyze", { id, language }).catch(() => english) : english;
  return { file, name: file.name, result, saved };
}

type Props = { who: Who; intro?: ReactNode; example?: ReactNode; saved?: ReactNode; children?: ReactNode; opened?: Opened };

// Every page with an upload box, or with a document open: once a result is ready it takes over the screen.
export function Analyzer({ who, intro, example, saved, children, opened }: Props) {
  const t = useTranslations("upload");
  const problem = useTranslations("problems");
  const nav = useTranslations("nav");
  const language = useLanguage();
  const [state, setState] = useState<State>(opened ? { step: "results", opened } : { step: "upload" });
  const [deleted, setDeleted] = useState(""); // the name of a document that was just deleted
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  // A guest who came back from the sign-in page without signing in gets their document back, once.
  useEffect(() => {
    if (location.search !== "?back") return;
    history.replaceState(null, "", "/");
    waiting().then(async (w) => {
      if (!w) return;
      await letGo();
      setState({ step: "results", opened: { file: w.file, name: w.name, result: w.sealed.result, guest: w.sealed } });
    });
  }, []);
  useEffect(() => { if (state.step === "results") scrollTo({ top: 0, behavior: "instant" }); }, [state.step]);

  async function start(file: File | undefined) {
    if (!file) return;
    setState({ step: "waiting", file });
    try {
      const opened = await analyse(file, language);
      setState({ step: "results", opened });
      if ("saved" in opened) history.replaceState(null, "", `/documents/${opened.saved.id}`); // so a reload opens it again; a guest's is lost
    } catch (e) {
      setState({ step: "error", file, code: e instanceof Problem ? e.code : "failed" });
    }
  }

  if (state.step === "results") return <Results {...state.opened} who={who} onDeleted={() => { history.replaceState(null, "", "/"); setDeleted(state.opened.name); setState({ step: "upload" }); }} />;

  const input = (ref: typeof picker, accept: string, capture?: "environment") => (
    <input ref={ref} type="file" hidden accept={accept} capture={capture} onChange={(e) => { start(e.target.files?.[0]); e.target.value = ""; }} />
  );
  return (
    <div className={`home${children && !deleted ? "" : " plainpage"}`}>
      <SiteHeader who={who} />
      {deleted && <Deleted name={deleted} />}
      <main>
        <div className="wrap hero">
          <div>
            {deleted ? <><h1>{t("deletedTitle")}</h1><p className="lead">{t("deletedLead")}</p></> : intro}
            {input(picker, ".pdf,.docx,.jpg,.jpeg,.png")}
            {input(camera, "image/jpeg,image/png", "environment")}
            <div id="box">
              {state.step === "upload" && (
                <div
                  key="upload"
                  className={`drop${over ? " over" : ""}`}
                  onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                  onDragLeave={() => setOver(false)}
                  onDrop={(e) => { e.preventDefault(); setOver(false); start(e.dataTransfer.files[0]); }}
                >
                  <h2>{t("drop")}</h2>
                  <p className="soft">{t("types")}</p>
                  <div className="row">
                    <button className="primary" onClick={() => picker.current?.click()}>{t("choose")}</button>
                    <button className="second camera" onClick={() => camera.current?.click()}>{t("photo")}</button>
                    <a className="quiet" href="/sample">{t("sample")}</a>
                  </div>
                </div>
              )}
              {state.step === "waiting" && (
                <div key="waiting" className="drop solid" role="status">
                  <div className="work">
                    <Marks />
                    <div><h2>{t("working", { name: state.file.name })}</h2><p className="soft">{t("wait")}</p></div>
                  </div>
                </div>
              )}
              {state.step === "error" && (
                <div key="error" className="drop solid" role="alert">
                  <h2>{problem(`${state.code}.title`)}</h2>
                  <p className="soft">{problem(`${state.code}.advice`)}</p>
                  <div className="row">
                    {PROBLEMS[state.code] === "retry" && <button className="primary" onClick={() => start(state.file)}>{t("retry")}</button>}
                    {PROBLEMS[state.code] === "choose" && <button className="primary" onClick={() => picker.current?.click()}>{t("chooseOther")}</button>}
                    {PROBLEMS[state.code] === "signin" && <><a className="primary" href="/signin">{nav("signIn")}</a><a className="second" href="/sample">{t("seeSample")}</a></>}
                    {PROBLEMS[state.code] === "sample" && <a className="primary" href="/sample">{t("seeSample")}</a>}
                  </div>
                </div>
              )}
            </div>
            {deleted ? <div className="saved"><a className="linkish" href="/documents">{t("backToDocuments")}</a></div> : saved}
            <p className="small soft under">{t("demo")}</p>
          </div>
          {deleted || !example ? <div className="after"><div className="aside"><Papers /></div></div> : example}
        </div>
        {!deleted && children}
      </main>
      <SiteFooter reader={deleted && who ? "deleted" : undefined} />
    </div>
  );
}

// A small page being marked, shown while people wait.
export const Marks = () => <div className="mini" aria-hidden="true">{["high", "standard", "check", "standard", "term", "high"].map((c, n) => <i key={n} style={{ "--c": `var(--${c}-pen)`, "--n": n } as React.CSSProperties} />)}</div>;
