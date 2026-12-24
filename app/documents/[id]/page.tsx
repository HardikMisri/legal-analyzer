import { Analyzer } from "../../../components/analyzer.tsx";
import { Intro } from "../../../components/home.tsx";
import { Saved } from "../../../lib/analysis/schema.ts";
import { files, ownDocument, questionsOf, visitor } from "../../../lib/supabase.ts";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const who = await visitor();
  const row = who && (await ownDocument((await params).id));
  if (!who || !row?.result) return <Analyzer who={who} intro={<Intro gone />} />;
  const { data, error } = await files().createSignedUrl(row.path, 600);
  if (error) throw new Error("file not opened");
  return <Analyzer who={who} opened={{ file: data.signedUrl, name: row.name, result: Saved.parse(row.result), saved: { id: row.id, expires_at: row.expires_at }, asked: await questionsOf(row.id) }} />;
}
