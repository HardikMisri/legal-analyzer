"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Analysis } from "../lib/analysis/schema.ts";
import { DAYS } from "../lib/expiry.ts";
import { DeleteButton, When, type Saved } from "./deleting.tsx";
import { DocumentView } from "./document-view.tsx";
import { Chevron, Scales } from "./icons.tsx";
import { Label, LABEL, RISKS, type Clause } from "./risk.tsx";
import { isPhone, useSheet } from "./sheet.ts";
import { Account, type Who } from "./site.tsx";

type Tab = "summary" | "clauses";
const OVERALL = { high: "high", medium: "check", low: "" }; // risk level to text colour

type Props = { result: Analysis; file: Blob | string; name: string; who?: Who; saved?: Saved; onDeleted?: () => void }; // the sample is not saved

export function Results({ result, file, name, who, saved, onDeleted }: Props) {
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
  return (
    <div className="shell" ref={root}>
      <header className="bar"><a className="brand" href="/" aria-label="Legal Analyzer, home"><Scales /><span>Legal Analyzer</span></a><span className="file">{name}</span><nav><a className="second" href="/">Upload another</a><Account who={who} /></nav></header>
      <DocumentView file={file} name={name} clauses={clauses} current={goal?.clause ?? null} onPick={explain} onFound={setFound} />
      <aside className="panel" ref={panel} aria-label="Explanation">
        <button className="grab" aria-label={`Explanation, ${sheet.height} height. Press to resize`} {...sheet.handle}
          onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); sheet.step(e.key === "ArrowUp" ? -1 : 1); } }}
          onClick={(e) => { if (e.detail === 0) sheet.go(({ peek: "half", half: "full", full: "peek" } as const)[sheet.now.current]); /* keyboard and screen readers; touch is handled above */ }}><i /></button>
        <div className="head" {...sheet.handle}>
          <h1>{title}</h1>
          <p><b className={OVERALL[overview.overall_risk]}>Overall: {overview.overall_risk} risk.</b>{clauses.length > 0 && <span className="soft"> {high.length} of {clauses.length} clauses are high risk.</span>}</p>
        </div>
        <div className="tabs" role="tablist">
          {(["summary", "clauses"] as const).map((t) => (
            <button key={t} role="tab" id={`t-${t}`} aria-controls={t} aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => open(t)}
              onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { const to = t === "summary" ? "clauses" : "summary"; open(to); document.getElementById(`t-${to}`)?.focus(); } }}>{t === "summary" ? "Summary" : "Clauses"}</button>
          ))}
        </div>
        <div className="scroll" ref={scroll}>
          {saved && (
            <div className="life">
              <When {...saved} />
              <p className="soft small">{saved.guest ? `Guest documents are kept for ${DAYS.guest} days and open only in this browser.` : "Other visitors can't open it."}</p>
              <div className="row">
                {saved.guest && <a className="primary" href="/signin">Keep for {DAYS.account} days</a>}
                <DeleteButton id={saved.id} name={name} onDeleted={onDeleted!}>Delete now</DeleteButton>
              </div>
              {saved.guest && <p className="small soft">Keeping it for {DAYS.account} days needs a free account.</p>}
            </div>
          )}
          <div id="summary" role="tabpanel" aria-labelledby="t-summary" hidden={tab !== "summary"}>
            <Block title="Summary">
              <p>{overview.purpose}</p>
              {clauses.length > 0 && <Mix clauses={clauses} />}
            </Block>
            {high.length > 0 && (
              <Block title="High-risk clauses">
                <ul className="links">{high.map(({ clause, i }) => <li key={i}><a href={`#clause-${i}`} onClick={(e) => { e.preventDefault(); explain(i); }}><span>{clause.meaning}</span><Chevron /></a></li>)}</ul>
                <button className="second" onClick={() => open("clauses")}>See all {clauses.length} clauses</button>
              </Block>
            )}
            {result.asks_of_you.length > 0 && <Block title="What it asks of you"><List items={result.asks_of_you} /></Block>}
            {result.missing_or_unusual.length > 0 && <Block title="Missing or unusual"><List items={result.missing_or_unusual} /></Block>}
            {result.legal_terms.length > 0 && <Block title="Legal terms"><Pairs className="terms" items={result.legal_terms.map((t) => [t.term, t.meaning])} /></Block>}
            <Block title="Document details">
              <Pairs items={[...(overview.parties.length ? [["Parties", overview.parties.join(" and ")] as [string, string]] : []), ...result.key_dates.map((d): [string, string] => [d.label, d.value])]} />
            </Block>
          </div>
          <div id="clauses" role="tabpanel" aria-labelledby="t-clauses" hidden={tab !== "clauses"}>
            {high.length > 0 && <><h2 className="group">High-risk clauses</h2>{high.map(item)}</>}
            {other.length > 0 && <><h2 className="group">Other clauses</h2>{other.map(item)}</>}
            {clauses.length === 0 && <p className="end">There are no contract clauses in this document.</p>}
          </div>
          <p className="end small soft">This is not legal advice. Check with a lawyer before you act.<br />© 2026 Legal Analyzer. Built by Hardik. <a href="/privacy">Privacy</a></p>
        </div>
      </aside>
    </div>
  );
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => <section className="block"><h2>{title}</h2>{children}</section>;

const List = ({ items }: { items: string[] }) => <ul className="plain">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>;

const Pairs = ({ items, className }: { items: [string, string][]; className?: string }) => (
  <dl className={className}>{items.flatMap(([name, value], i) => [<dt key={`${i}n`}>{name}</dt>, <dd key={`${i}v`}>{value}</dd>])}</dl>
);

function Mix({ clauses }: { clauses: Clause[] }) {
  const counts = RISKS.map((risk) => ({ risk, count: clauses.filter((c) => c.risk === risk).length })).filter((r) => r.count);
  return (
    <>
      <div className="mix" aria-hidden="true">{counts.map(({ risk, count }) => <i key={risk} style={{ "--n": count, "--c": `var(--${risk}-pen)` } as React.CSSProperties} />)}</div>
      <div className="keys">{counts.map(({ risk, count }) => <span key={risk} className={`pen label ${risk}`}>{count} {LABEL[risk].toLowerCase()}</span>)}</div>
    </>
  );
}

function ClauseItem({ id, clause, on, place, onShow }: { id: string; clause: Clause; on: boolean; place: "looking" | "found" | "missing" | "none"; onShow: () => void }) {
  const [quote, setQuote] = useState(false);
  const here = place === "found" || place === "looking";
  return (
    <article className={`clause${on ? " on" : ""}`} id={id}>
      <Label risk={clause.risk} />
      <p className="say">{clause.meaning}</p>
      <p className="soft">{clause.ask_or_check}</p>
      {place === "missing" && <p className="lost"><strong>Not located in the document.</strong> <span className="soft">Compare the wording yourself.</span></p>}
      {here
        ? <button className="second" disabled={place === "looking"} onClick={onShow}>Show in document</button>
        : <button className="second" aria-expanded={quote} onClick={() => setQuote(!quote)}>{quote ? "Hide" : "Show"} original wording</button>}
      {!here && quote && <blockquote>{clause.quote}</blockquote>}
    </article>
  );
}
