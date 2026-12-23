import { redirect } from "next/navigation";
import { Gate } from "../../components/gate.tsx";
import { visitor } from "../../lib/supabase.ts";

export default async function Page() {
  const who = await visitor();
  if (!who || who.guest) redirect("/signin?problem=link");
  return <Gate start="password" />;
}
