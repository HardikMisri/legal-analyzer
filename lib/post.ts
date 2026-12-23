import { Problem, PROBLEMS } from "./problems.ts";

export async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new Problem(json?.problem in PROBLEMS ? json.problem : res.status === 504 ? "busy" : "failed");
  return json;
}
