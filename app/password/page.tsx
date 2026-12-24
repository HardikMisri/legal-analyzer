import { redirect } from "next/navigation";
import { Gate } from "../../components/gate.tsx";
import { visitor } from "../../lib/supabase.ts";

export default async function Page() {
  const who = await visitor();
  if (!who) redirect("/signin?problem=link");
  return <Gate start="password" />;
}
