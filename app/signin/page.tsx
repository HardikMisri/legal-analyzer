import { redirect } from "next/navigation";
import { Gate } from "../../components/gate.tsx";
import { visitor } from "../../lib/supabase.ts";

export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string }> }) {
  const who = await visitor();
  if (who && !who.guest) redirect("/documents");
  const { problem } = await searchParams;
  return <Gate start="signin" notice={problem ? "That link didn't work here. If you've just confirmed your email, sign in below. Otherwise ask for a new link." : undefined} />;
}
