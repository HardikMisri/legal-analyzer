import { Analyzer } from "../../../components/analyzer.tsx";
import { Analysis } from "../../../lib/analysis/schema.ts";
import { files, ownDocument, visitor } from "../../../lib/supabase.ts";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const who = await visitor();
  const row = who && (await ownDocument((await params).id));
  if (!who || !row?.result) return (
    <Analyzer who={who} intro={<><h1>This document isn&apos;t available</h1><p className="lead">It may have been deleted on time: 3 days after upload for guests, or 7 days with an account. You can upload the file again.</p></>} />
  );
  const { data, error } = await files().createSignedUrl(row.path, 600);
  if (error) throw new Error("file not opened");
  return <Analyzer who={who} opened={{ file: data.signedUrl, name: row.name, result: Analysis.parse(row.result), saved: { id: row.id, expires_at: row.expires_at, guest: who.guest } }} />;
}
