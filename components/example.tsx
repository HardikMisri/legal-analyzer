"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { explained, PARTS, SAMPLE } from "../lib/sample.ts";
import { useLanguage } from "./language.tsx";
import { Label } from "./risk.tsx";

// The contract on the home page. Picking a highlighted clause shows its explanation.
export function Example() {
  const t = useTranslations("home");
  const { clauses } = explained(SAMPLE, useLanguage());
  const [on, setOn] = useState(0);
  const [touched, setTouched] = useState(false); // the opening animation plays once
  const answer = useRef<HTMLDivElement>(null);
  const clause = clauses[PARTS[on].n];

  useEffect(() => {
    if (!touched) return;
    const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
    for (const el of answer.current!.children) el.animate([{ opacity: 0, transform: calm ? "none" : "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "cubic-bezier(.23,1,.32,1)" });
  }, [on, touched]);

  const pick = (i: number) => { setTouched(true); setOn(i); };
  return (
    <figure className={`example${touched ? "" : " intro"}`} aria-label={t("example")}>
      <div className="sheet">
        {PARTS.map((p, i) => (
          <div key={p.heading}>
            <h3>{p.heading}</h3>
            <p><span className={`pen ${clauses[p.n].risk}`} role="button" tabIndex={0} aria-pressed={i === on} onClick={() => pick(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(i); } }}>{clauses[p.n].quote}</span></p>
          </div>
        ))}
      </div>
      <div className="answer" ref={answer} aria-live="polite"><Label risk={clause.risk} /><p>{clause.meaning}</p><p className="small">{clause.ask_or_check}</p></div>
    </figure>
  );
}
