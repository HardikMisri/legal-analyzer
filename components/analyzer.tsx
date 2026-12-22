"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Analysis } from "../lib/analysis/schema.ts";
import { extension, MAX_BYTES, TYPES } from "../lib/files.ts";
import { Problem, PROBLEMS, type ProblemCode } from "../lib/problems.ts";
import { Results } from "./results.tsx";
import { SiteFooter, SiteHeader } from "./site.tsx";

type State =
  | { step: "upload" }
  | { step: "waiting"; file: File }
  | { step: "error"; file: File; code: ProblemCode }
  | { step: "results"; file: File; result: Analysis };

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new Problem(json?.problem in PROBLEMS ? json.problem : res.status === 504 ? "busy" : "failed");
  return json;
}

async function analyse(file: File): Promise<Analysis> {
  const type = TYPES[extension(file.name)];
  if (!type) throw new Problem("wrong-type");
  if (file.size > MAX_BYTES) throw new Problem("too-large");
  const { path, url } = await post("/api/upload", { name: file.name, size: file.size });
  const upload = await fetch(url, { method: "PUT", headers: { "Content-Type": type }, body: file });
  if (!upload.ok) throw new Problem("failed");
  return post("/api/analyze", { path });
}

// The whole home page: once a result is ready it takes over the screen. The file stays in the browser; nothing is stored.
export function Analyzer({ intro, example, children }: { intro: ReactNode; example: ReactNode; children: ReactNode }) {
  const [state, setState] = useState<State>({ step: "upload" });
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  useEffect(() => { if (state.step === "results") scrollTo({ top: 0, behavior: "instant" }); }, [state.step]);

  async function start(file: File | undefined) {
    if (!file) return;
    setState({ step: "waiting", file });
    try {
      setState({ step: "results", file, result: await analyse(file) });
    } catch (e) {
      setState({ step: "error", file, code: e instanceof Problem ? e.code : "failed" });
    }
  }

  if (state.step === "results") return <Results result={state.result} file={state.file} name={state.file.name} />;

  const input = (ref: typeof picker, accept: string, capture?: "environment") => (
    <input ref={ref} type="file" hidden accept={accept} capture={capture} onChange={(e) => { start(e.target.files?.[0]); e.target.value = ""; }} />
  );
  return (
    <div className="home">
      <SiteHeader />
      <main>
        <div className="wrap hero">
          <div>
            {intro}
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
                  <h2>Drop a file here</h2>
                  <p className="soft">PDF, DOCX, JPG or PNG, up to 50 MB</p>
                  <div className="row">
                    <button className="primary" onClick={() => picker.current?.click()}>Choose file</button>
                    <button className="second camera" onClick={() => camera.current?.click()}>Take photo</button>
                    <a className="quiet" href="/sample">Try a sample</a>
                  </div>
                </div>
              )}
              {state.step === "waiting" && (
                <div key="waiting" className="drop solid" role="status">
                  <div className="work">
                    <div className="mini" aria-hidden="true">{["high", "standard", "check", "standard", "term", "high"].map((c, n) => <i key={n} style={{ "--c": `var(--${c}-pen)`, "--n": n } as React.CSSProperties} />)}</div>
                    <div><h2>Working on {state.file.name}</h2><p className="soft">This can take up to 2 minutes. Keep this page open.</p></div>
                  </div>
                </div>
              )}
              {state.step === "error" && (
                <div key="error" className="drop solid" role="alert">
                  <h2>{PROBLEMS[state.code].title}</h2>
                  <p className="soft">{PROBLEMS[state.code].advice}</p>
                  <div className="row">
                    {PROBLEMS[state.code].next === "retry" && <button className="primary" onClick={() => start(state.file)}>Try again</button>}
                    {PROBLEMS[state.code].next === "choose" && <button className="primary" onClick={() => picker.current?.click()}>Choose another file</button>}
                    {PROBLEMS[state.code].next === "sample" && <a className="primary" href="/sample">See a sample</a>}
                  </div>
                </div>
              )}
            </div>
            <p className="small soft under">This is a demo and not legal advice. Use sample or non-sensitive documents only.</p>
          </div>
          {example}
        </div>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
