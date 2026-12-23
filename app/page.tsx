import { Analyzer } from "../components/analyzer.tsx";
import { Example } from "../components/example.tsx";
import { Below, Intro, SavedNote } from "../components/home.tsx";
import { daysLeft } from "../lib/expiry.ts";
import { asVisitor, visitor } from "../lib/supabase.ts";

export default async function Home() {
  const who = await visitor();
  const { data } = who ? await (await asVisitor()).from("documents").select("expires_at").not("result", "is", null).order("expires_at") : { data: null };
  const first = data?.[0]?.expires_at;
  return (
    <Analyzer
      who={who}
      saved={first && <SavedNote expires_at={first} guest={who!.guest} count={data!.filter((d) => daysLeft(d.expires_at) === daysLeft(first)).length} total={data!.length} />}
      intro={<Intro />}
      example={<Example />}
    >
      <Below />
    </Analyzer>
  );
}
