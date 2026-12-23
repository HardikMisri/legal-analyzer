import { useTranslations } from "next-intl";
import type { Analysis } from "../lib/analysis/schema.ts";

export type Clause = Analysis["clauses"][number];
export type Risk = Clause["risk"];
export const RISKS: Risk[] = ["high", "check", "term", "standard"];

export function Label({ risk }: { risk: Risk }) {
  const t = useTranslations("risk");
  return <span className={`pen label ${risk}`}>{t(risk)}</span>;
}
