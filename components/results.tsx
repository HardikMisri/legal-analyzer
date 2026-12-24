"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SavedAnalysis } from "../lib/analysis/schema.ts";
import type { Sealed } from "../lib/guest.ts";
import { post } from "../lib/post.ts";
import { Problem, type ProblemCode } from "../lib/problems.ts";
import { explained } from "../lib/sample.ts";
import type { Asked } from "../lib/supabase.ts";
import { guestInHindi } from "../lib/upload.ts";
import { Ask } from "./ask.tsx";
import { DeleteButton, Expires, type Saved } from "./deleting.tsx";
import { DocumentView } from "./document-view.tsx";
import { Chevron, Plus, Scales } from "./icons.tsx";
import { LanguageButton, useLanguage } from "./language.tsx";
import { Label, RISKS, type Clause } from "./risk.tsx";
import { isPhone, useSheet } from "./sheet.ts";
import { Account, type Who } from "./site.tsx";
import { SaveButton, Unsaved } from "./unsaved.tsx";

type Tab = "summary" | "clauses" | "questions";
const OVERALL = { high: "high", medium: "check", low: "" }; // risk level to text colour

type Props = { result: SavedAnalysis; file: Blob | string; name: string; who?: Who; saved?: Saved; asked?: Asked[]; guest?: Sealed; onDeleted?: () => void }; // the sample is neither saved nor a guest's

export function Results({ result: first, file, name, who, saved, asked, guest, onDeleted }: Props) {
  const t = useTranslations("results");
  const nav = useTranslations("nav");
  const foot = useTranslations("foot");
  const language = useLanguage();
  const [hi, setHi] = useState(first.hi);
  const [sealed, setSealed] = useState(guest);
  const TABS: Tab[] = saved || sealed ? ["summary", "clauses", "questions"] : ["summary", "clauses"];
  const result = explained({ ...first, hi }, language);
  const { overview, clauses } = result;
  const [tab, setTab] = useState<Tab>("summary");
  const [goal, setGoal] = useState<{ clause: number; explain: boolean } | null>(null); // the chosen clause; explain = also bring its explanation into view
  const [found, setFound] = useState<boolean[] | null>();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const sheet = useSheet(panel, scroll);

  const all = clauses.map((clause, i) => ({ clause, i }));
  const high = all.filter(({ clause }) => clause.risk === "high");
  const other = all.filter(({ clause }) => clause.risk !== "high").sort((a, b) => RISKS.indexOf(a.clause.risk) - RISKS.indexOf(b.clause.risk));
  const title = overview.document_type.replace(/_/g, " ").replace(/^./u, (c) => c.toUpperCase());

  function explain(clause: number) { setTab("clauses"); if (sheet.now.current === "peek") sheet.go("half"); setGoal({ clause, explain: true }); }
  function show(clause: number) { if (sheet.now.current === "full") sheet.go("half"); setGoal({ clause, explain: false }); }
  function open(t: Tab) { setTab(t); scroll.current?.scrollTo({ top: 0, behavior: "instant" }); if (sheet.now.current === "peek") sheet.go("half"); }

  useEffect(() => {
    if (!goal) return;
    const top = (el: Element, box: Element) => el.getBoundingClientRect().top - box.getBoundingClientRect().top;
    const text = scroll.current!;
    if (goal.explain) text.scrollTop += top(text.querySelector(`#clause-${goal.clause}`)!, text);
    const mark = root.current!.querySelector(`.doc [data-clause="${goal.clause}"]`);
    const doc = root.current!.querySelector(".doc")!;
    if (mark) doc.scrollTop += top(mark, doc) - doc.clientHeight * (isPhone() ? 0.12 : 0.3);
  }, [goal]);

  const item = ({ clause, i }: { clause: Clause; i: number }) => (
    <ClauseItem key={i} id={`clause-${i}`} clause={clause} on={goal?.clause === i} place={found === undefined ? "looking" : found === null ? "none" : found[i] ? "found" : "missing"} onShow={() => show(i)} />
  );
  // The Hindi explanation, when only the English one was made. A guest's file has to be sent again.
  async function makeHindi() {
    const made = sealed ? await guestInHindi(file as Blob, name, sealed) : await post("/api/analyze", { id: saved!.id, language: "hi" });
    if (!made.result.hi) throw new Problem("failed");
    if (sealed) setSealed(made);
    setHi(made.result.hi);
  }
  const page = (notice?: ReactNode) => (
    <div className="shell" ref={root}>
      <header className="bar"><a className="brand" href="/" aria-label={nav("home")}><Scales /><span>Legal Analyzer</span></a><span className="file">{name}</span><nav><LanguageButton /><a className="second again" href="/" aria-label={nav("uploadAnother")}><Plus /><span>{nav("uploadAnother")}</span></a><Account who={who} /></nav></header>
      {notice}
      <DocumentView file={file} name={name} clauses={first.clauses /* always the English ones: same quotes and risks, so switching doesn't reload the file */} current={goal?.clause ?? null} onPick={explain} onFound={setFound} />
      <aside className="panel" ref={panel} aria-label={t("explanation")}>
        <button className="grab" aria-label={t("resize", { height: sheet.height })} {...sheet.handle}
          onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); sheet.step(e.key === "ArrowUp" ? -1 : 1); } }}
          onClick={(e) => { if (e.detail === 0) sheet.go(({ peek: "half", half: "full", full: "peek" } as const)[sheet.now.current]); /* keyboard and screen readers; touch is handled above */ }}><i /></button>
        <div className="head" {...sheet.handle}>
          <h1>{title}</h1>
          <p><b className={OVERALL[overview.overall_risk]}>{t("overall", { risk: overview.overall_risk })}</b>{clauses.length > 0 && <span className="soft"> {t("highCount", { high: high.length, all: clauses.length })}</span>}</p>
        </div>
        <div className="tabs" role="tablist" style={{ "--tabs": TABS.length, "--on": TABS.indexOf(tab) } as React.CSSProperties}>
          {TABS.map((name, i) => (
            <button key={name} role="tab" id={`t-${name}`} aria-controls={name} aria-selected={tab === name} tabIndex={tab === name ? 0 : -1} onClick={() => open(name)}
              onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { const to = TABS.at((i + (e.key === "ArrowRight" ? 1 : -1)) % TABS.length)!; open(to); document.getElementById(`t-${to}`)?.focus(); } }}>{t(name)}</button>
          ))}
        </div>
        <div className="scroll" ref={scroll}>
          {language === "hi" && !hi && (saved || sealed) && tab !== "questions" && <MakeHindi make={makeHindi} />}
          {saved && tab !== "questions" && <div className="life"><Expires on={saved.expires_at} /><div className="row"><DeleteButton id={saved.id} name={name} onDeleted={onDeleted!} /></div></div>}
          <div id="summary" role="tabpanel" aria-labelledby="t-summary" hidden={tab !== "summary"}>
            <Block title={t("summary")}>
              <p>{overview.purpose}</p>
              {clauses.length > 0 && <Mix clauses={clauses} />}
            </Block>
            {high.length > 0 && (
              <Block title={t("highRisk")}>
                <ul className="links">{high.map(({ clause, i }) => <li key={i}><a href={`#clause-${i}`} onClick={(e) => { e.preventDefault(); explain(i); }}><span>{clause.meaning}</span><Chevron /></a></li>)}</ul>
                <button className="second" onClick={() => open("clauses")}>{t("seeAll", { count: clauses.length })}</button>
              </Block>
            )}
            {result.asks_of_you.length > 0 && <Block title={t("asks")}><List items={result.asks_of_you} /></Block>}
            {result.missing_or_unusual.length > 0 && <Block title={t("missing")}><List items={result.missing_or_unusual} /></Block>}
            {result.legal_terms.length > 0 && <Block title={t("terms")}><Pairs className="terms" items={result.legal_terms.map((x) => [x.term, x.meaning])} /></Block>}
            <Block title={t("details")}>
              <Pairs items={[...(overview.parties.length ? [[t("parties"), overview.parties.reduce((first, second) => t("and", { first, second }))] as [string, string]] : []), ...result.key_dates.map((d): [string, string] => [d.label, d.value])]} />
            </Block>
          </div>
          <div id="clauses" role="tabpanel" aria-labelledby="t-clauses" hidden={tab !== "clauses"}>
            {high.length > 0 && <><h2 className="group">{t("highRisk")}</h2>{high.map(item)}</>}
            {other.length > 0 && <><h2 className="group">{t("other")}</h2>{other.map(item)}</>}
            {clauses.length === 0 && <p className="end">{t("none")}</p>}
          </div>
          {TABS.length > 2 && (
            <div id="questions" role="tabpanel" aria-labelledby="t-questions" hidden={tab !== "questions"}>
              {saved ? <Ask id={saved.id} asked={asked ?? []} /> : <Block title={t("askSignIn")}><p>{t("askWhy")}</p><div className="row"><SaveButton primary>{nav("signIn")}</SaveButton></div></Block>}
            </div>
          )}
          <p className="end small soft">{t("notAdvice")}<br />{foot("copyright")} <a href="/privacy" target={sealed && "_blank" /* so the open document isn't lost */}>{foot("privacy")}</a></p>
        </div>
      </aside>
    </div>
  );
  return sealed ? <Unsaved file={file as Blob} name={name} sealed={sealed}>{page}</Unsaved> : page();
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => <section className="block"><h2>{title}</h2>{children}</section>;

const List = ({ items }: { items: string[] }) => <ul className="plain">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>;

const Pairs = ({ items, className }: { items: [string, string][]; className?: string }) => (
  <dl className={className}>{items.flatMap(([name, value], i) => [<dt key={`${i}n`}>{name}</dt>, <dd key={`${i}v`}>{value}</dd>])}</dl>
);

// Shown in Hindi when the document has only been explained in English so far.
function MakeHindi({ make: ask }: { make: () => Promise<void> }) {
  const t = useTranslations("results");
  const problem = useTranslations("problems");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<ProblemCode>();
  async function make() {
    setBusy(true); setFailed(undefined);
    try { await ask(); } catch (e) { setFailed(e instanceof Problem ? e.code : "failed"); setBusy(false); }
  }
  return (
    <div className="other">
      <p><strong>{t("onlyEnglish")}</strong></p>
      <p className="soft small">{t("makeHindi")}</p>
      {failed && <p className="problem" role="alert">{problem(`${failed}.title`)}</p>}
      <div className="row" aria-live="polite"><button className="primary" disabled={busy} onClick={make}>{t(busy ? "making" : "explainHindi")}</button></div>
    </div>
  );
}

function Mix({ clauses }: { clauses: Clause[] }) {
  const t = useTranslations("count");
  const counts = RISKS.map((risk) => ({ risk, count: clauses.filter((c) => c.risk === risk).length })).filter((r) => r.count);
  return (
    <>
      <div className="mix" aria-hidden="true">{counts.map(({ risk, count }) => <i key={risk} style={{ "--n": count, "--c": `var(--${risk}-pen)` } as React.CSSProperties} />)}</div>
      <div className="keys">{counts.map(({ risk, count }) => <span key={risk} className={`pen label ${risk}`}>{t(risk, { n: count })}</span>)}</div>
    </>
  );
}

function ClauseItem({ id, clause, on, place, onShow }: { id: string; clause: Clause; on: boolean; place: "looking" | "found" | "missing" | "none"; onShow: () => void }) {
  const t = useTranslations("results");
  const [quote, setQuote] = useState(false);
  const here = place === "found" || place === "looking";
  return (
    <article className={`clause${on ? " on" : ""}`} id={id}>
      <Label risk={clause.risk} />
      <p className="say">{clause.meaning}</p>
      <p className="soft">{clause.ask_or_check}</p>
      {place === "missing" && <p className="lost"><strong>{t("lost")}</strong> <span className="soft">{t("compare")}</span></p>}
      {here
        ? <button className="second" disabled={place === "looking"} onClick={onShow}>{t("show")}</button>
        : <button className="second" aria-expanded={quote} onClick={() => setQuote(!quote)}>{t(quote ? "hideWording" : "showWording")}</button>}
      {!here && quote && <blockquote>{clause.quote}</blockquote>}
    </article>
  );
}
