import { Analyzer } from "../components/analyzer.tsx";
import { When } from "../components/deleting.tsx";
import { Example } from "../components/example.tsx";
import { Analysis } from "../lib/analysis/schema.ts";
import { daysLeft } from "../lib/expiry.ts";
import { asVisitor, visitor } from "../lib/supabase.ts";
import saved from "../samples/employment-contract.result.json";

const { clauses } = Analysis.parse(saved);
const parts = [
  ["4. TRAINING BOND", "If the Employee resigns"],
  ["7. NON-COMPETE AND NON-SOLICITATION", "The Employee shall not, for a period of two (2) years"],
  ["8. TERMINATION", "The Company may withhold"],
].map(([heading, start]) => ({ heading, clause: clauses.find((c) => c.quote.startsWith(start))! }));

export default async function Home() {
  const who = await visitor();
  const { data } = who ? await (await asVisitor()).from("documents").select("expires_at").not("result", "is", null).order("expires_at") : { data: null };
  return (
    <Analyzer
      who={who}
      saved={data?.length ? <div className="saved"><When expires_at={data[0].expires_at} guest={who!.guest} count={data.filter((d) => daysLeft(d.expires_at) === daysLeft(data[0].expires_at)).length} /><a className="linkish" href="/documents">See your {data.length === 1 ? "document" : `${data.length} documents`}</a></div> : null}
      intro={<><h1>Understand a document before you sign it</h1><p className="lead">Upload a contract or notice. See what it says in plain language, what it asks of you, and which clauses need care.</p></>}
      example={<Example parts={parts} />}
    >
      <section className="finds">
        <div className="wrap">
          <h2>What it found in the sample contract</h2>
          <p className="lead">An ordinary-looking job offer, read clause by clause.</p>
          <div className="find"><h3>What could cost you money</h3><p>Leave or get fired within two years and you <span className="pen high">must pay Rs. 2,00,000</span>.</p></div>
          <div className="find"><h3>What you have to do</h3><p>Give <span className="pen check">90 days&apos; notice</span> to resign. The company gives 30.</p></div>
          <div className="find"><h3>What is missing</h3><p>Nothing mentions Provident Fund, ESI, gratuity or other statutory benefits.</p></div>
          <div className="row"><a className="second" href="/sample">Open the sample</a></div>
        </div>
      </section>
      <section className="care">
        <div className="wrap">
          <h2>What happens to your file</h2>
          <div>
            <p>It deletes itself 3 days after upload, or 7 days if you sign in. You can delete it sooner at any time. Other visitors can&apos;t open it.</p>
            <p>Your document is sent to a free outside AI service, which may keep it or train on it. Please don&apos;t upload anything sensitive.</p>
          </div>
        </div>
      </section>
    </Analyzer>
  );
}
