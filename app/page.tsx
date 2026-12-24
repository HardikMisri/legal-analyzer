import { Analyzer } from "../components/analyzer.tsx";
import { Example } from "../components/example.tsx";
import { Below, Intro, SavedNote } from "../components/home.tsx";
import { asVisitor, visitor } from "../lib/supabase.ts";

export default async function Home() {
  const who = await visitor();
  const { count } = who ? await (await asVisitor()).from("documents").select("id", { count: "exact", head: true }).not("result", "is", null) : { count: 0 };
  return (
    <Analyzer
      who={who}
      saved={!!count && <SavedNote count={count} />}
      intro={<Intro />}
      example={<Example />}
    >
      <Below />
    </Analyzer>
  );
}
