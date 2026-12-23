"use client";

import { useState } from "react";
import { DAYS } from "../lib/expiry.ts";
import { Deleted, DeleteButton, When } from "./deleting.tsx";
import { SiteFooter, SiteHeader, type Who } from "./site.tsx";

export type Item = { id: string; name: string; expires_at: string; type: string; risk: "high" | "medium" | "low" };
const RISK = { high: ["high", "High risk"], medium: ["check", "Medium risk"], low: ["standard", "Low risk"] };

export function DocumentList({ who, items }: { who: Who; items: Item[] }) {
  const [list, setList] = useState(items);
  const [leaving, setLeaving] = useState<Item>();
  const [gone, setGone] = useState<Item>();
  const guest = !who || who.guest;

  function leave(item: Item) {
    setLeaving(item); // the row slides away first
    setTimeout(() => { setList((l) => l.filter((d) => d.id !== item.id)); setGone(item); }, 280);
  }
  return (
    <div className="home plainpage">
      <SiteHeader who={who} />
      {gone && <Deleted key={gone.id} name={gone.name} />}
      <main className="wrap">
        <h1>My documents</h1>
        {guest
          ? list.length > 0 && <div className="tip"><p>You&apos;re using the site as a guest. Your documents open only in this browser.</p><a className="primary" href="/signin">Keep them for {DAYS.account} days</a></div>
          : <p className="who">Signed in as {who.email}</p>}
        {list.length > 0
          ? (
            <ul className="docs">
              {list.map((d) => (
                <li key={d.id} className={leaving?.id === d.id ? "bye" : undefined}>
                  <div><h2>{d.name}</h2><p className="soft">{d.type}</p></div>
                  <div><span className={`pen label ${RISK[d.risk][0]}`}>{RISK[d.risk][1]}</span></div>
                  <div><When expires_at={d.expires_at} guest={guest} /></div>
                  <div className="acts"><a className="second" href={`/documents/${d.id}`} aria-label={`Open ${d.name}`}>Open</a><DeleteButton id={d.id} name={d.name} onDeleted={() => leave(d)}>Delete</DeleteButton></div>
                </li>
              ))}
            </ul>
          )
          : <p className="lead">Nothing here yet. Upload a document and it stays here until it deletes itself.</p>}
        <div className="row"><a className="primary" href="/">Upload a document</a></div>
      </main>
      <SiteFooter reader={guest ? undefined : "documents"} bye={gone?.id} />
    </div>
  );
}
