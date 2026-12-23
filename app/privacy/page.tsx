import { Privacy } from "../../components/privacy.tsx";
import { visitor } from "../../lib/supabase.ts";

export default async function Page() {
  return <Privacy who={await visitor()} />;
}
