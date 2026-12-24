import { redirect } from "next/navigation";
import { DocumentList } from "../../components/document-list.tsx";
import { Saving } from "../../components/saving.tsx";
import { Saved } from "../../lib/analysis/schema.ts";
import { asVisitor, visitor, type Row } from "../../lib/supabase.ts";

export default async function Page() {
  const who = await visitor();
  if (!who) redirect("/signin?documents");
  const { data, error } = await (await asVisitor()).from("documents").select().not("result", "is", null).order("created_at", { ascending: false });
  if (error) throw new Error("documents not loaded");
  const items = (data as Row[]).map(({ id, name, expires_at, result }) => {
    const { overview, hi } = Saved.parse(result);
    return { id, name, expires_at, type: { en: title(overview.document_type), hi: hi?.overview.document_type }, risk: overview.overall_risk };
  });
  return <Saving who={who}><DocumentList who={who} items={items} /></Saving>;
}

const title = (s: string) => s.replace(/_/g, " ").replace(/^./u, (c) => c.toUpperCase());
