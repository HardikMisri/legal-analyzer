-- Saved documents. A row is created with each upload; it stays unfinished (result is null) until the analysis is done.
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 255),
  path text not null unique,
  result jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on public.documents (user_id);
create index on public.documents (expires_at);

-- People can only read, and only their own documents that have not expired (NFR-4, AC-4).
-- Guests are Supabase anonymous users, so the same rule covers them. All writes go through our server.
alter table public.documents enable row level security;
revoke all on public.documents from anon, authenticated;
grant select on public.documents to authenticated;
grant select, insert, update, delete on public.documents to service_role;
create policy "read own documents until they expire" on public.documents
  for select to authenticated using (user_id = (select auth.uid()) and expires_at > now());

-- Daily clean-up (FR-10). Files can only be deleted through the Storage API, so the database calls the "purge" function.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'purge_token');

create function public.purge_token_ok(token text) returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from vault.decrypted_secrets where name = 'purge_token' and decrypted_secret = token) $$;

create function public.run_purge() returns bigint
  language sql security definer set search_path = ''
  as $$ select net.http_post(
    url := 'https://smhvdcgtlwyavogahwow.supabase.co/functions/v1/purge',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-purge-token', (select decrypted_secret from vault.decrypted_secrets where name = 'purge_token')),
    timeout_milliseconds := 30000) $$;

revoke execute on function public.purge_token_ok(text), public.run_purge() from public, anon, authenticated;
grant execute on function public.purge_token_ok(text), public.run_purge() to service_role;

select cron.schedule('delete-expired-documents', '30 18 * * *', 'select public.run_purge()'); -- midnight in India
-- Guests who have nothing saved any more.
select cron.schedule('delete-old-guests', '45 18 * * *', $$
  delete from auth.users u where u.is_anonymous and u.created_at < now() - interval '4 days'
    and not exists (select 1 from public.documents d where d.user_id = u.id) $$);
