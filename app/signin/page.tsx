import { redirect } from "next/navigation";
import { Gate } from "../../components/gate.tsx";
import { visitor } from "../../lib/supabase.ts";

export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string; documents?: string }> }) {
  const who = await visitor();
  if (who) redirect("/documents");
  const { problem, documents } = await searchParams;
  return <Gate start="signin" notice={problem ? "bad_link" : undefined} documents={documents !== undefined} />;
}
