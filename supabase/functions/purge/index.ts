// Deletes every expired document: the file first, then its row. Called daily by the database (public.run_purge).
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")!)["default"], { auth: { persistSession: false } });

Deno.serve(async (request: Request) => {
  const { data: ok } = await admin.rpc("purge_token_ok", { token: request.headers.get("x-purge-token") ?? "" });
  if (ok !== true) return new Response("not allowed", { status: 401 });

  let deleted = 0;
  for (;;) {
    const { data, error } = await admin.from("documents").select("id, path").lt("expires_at", new Date().toISOString()).limit(100);
    if (error) return Response.json({ deleted, error: "list" }, { status: 500 });
    if (!data.length) return Response.json({ deleted });
    const files = await admin.storage.from("documents").remove(data.map((d) => d.path));
    if (files.error) return Response.json({ deleted, error: "files" }, { status: 500 }); // rows stay, so the next run tries again
    const rows = await admin.from("documents").delete().in("id", data.map((d) => d.id));
    if (rows.error) return Response.json({ deleted, error: "rows" }, { status: 500 });
    deleted += data.length;
  }
});
