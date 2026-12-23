"use client";

import { useState } from "react";
import { explained, PARTS, SAMPLE } from "../lib/sample.ts";
import { useLanguage } from "./language.tsx";

// A stack of contract pages. Picking a clause highlights it and explains it on the note; the top page follows the mouse a little.
export function Papers() {
  const [on, setOn] = useState(0);
  const { clauses } = explained(SAMPLE, useLanguage());
  const clause = clauses[PARTS[on].n];
  return (
    <>
      <div className="stack" onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--tx", String(((e.clientX - box.left) / box.width - 0.5) * 2));
        e.currentTarget.style.setProperty("--ty", String(((e.clientY - box.top) / box.height - 0.5) * 2));
      }}>
        <div className="leaf back b1" />
        <div className="leaf back b2" />
        <div className="leaf top">
          {PARTS.map((p, i) => (
            <div key={p.heading} className={i ? "rest" : undefined}>
              <h3>{p.heading.replace(" AND NON-SOLICITATION", "")}</h3>
              <p><span className={`pen ${clauses[p.n].risk}`} role="button" tabIndex={0} aria-pressed={i === on} onClick={() => setOn(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOn(i); } }}>{clauses[p.n].quote}</span></p>
            </div>
          ))}
        </div>
      </div>
      <div className="sticky" key={on} aria-live="polite"><strong>{clause.meaning}</strong><p className="small">{clause.ask_or_check}</p></div>
    </>
  );
}
