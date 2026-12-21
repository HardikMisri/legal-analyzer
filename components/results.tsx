import type { ReactNode } from "react";
import type { Analysis } from "../lib/analysis/schema.ts";
import { Chevron, Upload } from "./icons.tsx";

type Clause = Analysis["clauses"][number];
const LABEL = { high: "High risk", check: "Check carefully", term: "Legal term", standard: "Standard" };
const ORDER = ["check", "term", "standard"];
const OVERALL = { high: "high", medium: "check", low: "" }; // risk level to text colour

export function Results({ result }: { result: Analysis }) {
  const { overview } = result;
  const high = result.clauses.filter((c) => c.risk === "high");
  const other = result.clauses.filter((c) => c.risk !== "high").sort((a, b) => ORDER.indexOf(a.risk) - ORDER.indexOf(b.risk));
  return (
    <>
      <div className="top">
        <h1>{overview.document_type}</h1>
        <p><span className={`risk ${OVERALL[overview.overall_risk]}`}>Overall: {overview.overall_risk} risk</span></p>
        <p className="soft">This is not legal advice. Check with a lawyer before you act.</p>
        <div className="row"><a className="button" href="/"><Upload />Upload another document</a></div>
      </div>
      <Row title="Summary"><p>{overview.purpose}</p></Row>
      {high.length > 0 && <Row title="High-risk clauses">{high.map((c) => <ClauseItem key={c.quote} clause={c} />)}</Row>}
      {result.asks_of_you.length > 0 && (
        <Row title="What it asks of you">
          <List items={result.asks_of_you.slice(0, 5)} />
          {result.asks_of_you.length > 5 && (
            <More show={`Show ${result.asks_of_you.length - 5} more`} hide="Show fewer"><List items={result.asks_of_you.slice(5)} /></More>
          )}
        </Row>
      )}
      {other.length > 0 && <Row title="Other clauses">{other.map((c) => <ClauseItem key={c.quote} clause={c} />)}</Row>}
      {result.missing_or_unusual.length > 0 && <Row title="Missing or unusual"><List items={result.missing_or_unusual} /></Row>}
      {result.legal_terms.length > 0 && <Row title="Legal terms"><Pairs items={result.legal_terms.map((t) => [t.term, t.meaning])} /></Row>}
      <Row title="Document details">
        <Pairs items={[["Parties", overview.parties.join(" and ")], ...result.key_dates.map((d): [string, string] => [d.label, d.value])]} />
      </Row>
    </>
  );
}

const Row = ({ title, children }: { title: string; children: ReactNode }) => <section><h2>{title}</h2><div>{children}</div></section>;

const List = ({ items }: { items: string[] }) => <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>;

const Pairs = ({ items }: { items: [string, string][] }) => (
  <ul>{items.map(([name, value], i) => <li key={i}><strong>{name}:</strong> {value}</li>)}</ul>
);

const More = ({ show, hide, children }: { show: string; hide: string; children: ReactNode }) => (
  <details><summary><span className="show">{show}</span><span className="hide">{hide}</span><Chevron /></summary>{children}</details>
);

const ClauseItem = ({ clause }: { clause: Clause }) => (
  <article className="clause">
    <span className={`risk ${clause.risk}`}>{LABEL[clause.risk]}</span>
    <p>{clause.meaning}</p>
    <p className="soft">{clause.ask_or_check}</p>
    <More show="Show original wording" hide="Hide original wording"><blockquote>{clause.quote}</blockquote></More>
  </article>
);
