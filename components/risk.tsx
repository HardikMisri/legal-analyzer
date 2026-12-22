import type { Analysis } from "../lib/analysis/schema.ts";

export type Clause = Analysis["clauses"][number];
export type Risk = Clause["risk"];
export const RISKS: Risk[] = ["high", "check", "term", "standard"];
export const LABEL: Record<Risk, string> = { high: "High risk", check: "Check carefully", term: "Legal term", standard: "Standard" };
export const TAG: Record<Risk, string> = { high: "High", check: "Check", term: "Term", standard: "" }; // short form for the page margin

export const Label = ({ risk }: { risk: Risk }) => <span className={`pen label ${risk}`}>{LABEL[risk]}</span>;
