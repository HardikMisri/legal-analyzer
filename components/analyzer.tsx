"use client";

import { useEffect, useRef, useState } from "react";
import type { Analysis } from "../lib/analysis/schema.ts";
import { extension, MAX_BYTES, TYPES } from "../lib/files.ts";
import { Problem, PROBLEMS, type ProblemCode } from "../lib/problems.ts";
import { Upload } from "./icons.tsx";
import { Results } from "./results.tsx";

type State =
  | { step: "upload" }
  | { step: "waiting"; file: File }
  | { step: "error"; file: File; code: ProblemCode }
  | { step: "results"; result: Analysis };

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

export function Analyzer() {
  const [state, setState] = useState<State>({ step: "upload" });
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  useEffect(() => { if (state.step === "results") scrollTo(0, 0); }, [state.step]);

  async function start(file: File | undefined) {
    if (!file) return;
    setState({ step: "waiting", file });
    try {
      setState({ step: "results", result: await analyse(file) });
    } catch (e) {
      setState({ step: "error", file, code: e instanceof Problem ? e.code : "failed" });
    }
  }

  if (state.step === "results") return <Results result={state.result} />;

  const input = (ref: typeof picker, accept: string, capture?: "environment") => (
    <input ref={ref} type="file" hidden accept={accept} capture={capture} onChange={(e) => { start(e.target.files?.[0]); e.target.value = ""; }} />
  );
  return (
    <div className="two">
      <div>
        <h1>Understand a document before you sign it</h1>
        <p>Upload a contract or notice. You&apos;ll see what it says in plain language, what it asks of you, and which clauses to be careful with.</p>
        <p className="small soft">This is not legal advice.</p>
      </div>
      <div>
        {input(picker, ".pdf,.docx,.jpg,.jpeg,.png")}
        {input(camera, "image/jpeg,image/png", "environment")}
        {state.step === "upload" && (
          <>
            <div
              className={`panel drop${over ? " over" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); start(e.dataTransfer.files[0]); }}
            >
              <h2>Drop a file here</h2>
              <p className="soft">PDF, DOCX, JPG or PNG, up to 50 MB</p>
              <div className="row">
                <button className="main" onClick={() => picker.current?.click()}><Upload />Choose file</button>
                <button className="phone" onClick={() => camera.current?.click()}>Take photo</button>
              </div>
            </div>
            <p className="small soft under">This is a demo. Use sample or non-sensitive documents only. <a href="/sample">Try a sample</a></p>
          </>
        )}
        {state.step === "waiting" && (
          <div className="panel" role="status">
            <h2>Working on {state.file.name}</h2>
            <div className="track"><i /></div>
            <p className="soft">This usually takes 2 to 3 minutes. Keep this page open.</p>
          </div>
        )}
        {state.step === "error" && (
          <div className="panel" role="alert">
            <h2>{PROBLEMS[state.code].title}</h2>
            <p className="soft">{PROBLEMS[state.code].advice}</p>
            <div className="row">
              {PROBLEMS[state.code].next === "retry" && <button className="main" onClick={() => start(state.file)}>Try again</button>}
              {PROBLEMS[state.code].next === "choose" && <button className="main" onClick={() => picker.current?.click()}><Upload />Choose another file</button>}
              {PROBLEMS[state.code].next === "sample" && <a className="button main" href="/sample">See a sample</a>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
