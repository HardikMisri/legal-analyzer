-- FR-9: a guest's file while it is being read has no owner. It is deleted when the analysis ends, or by the daily job if something fails.
alter table public.documents alter column user_id drop not null;

-- FR-6: follow-up questions. They are deleted together with their document.
create table public.questions (
  document_id uuid not null references public.documents (id) on delete cascade,
  n smallint not null check (n between 1 and 3), -- a 4th question can't be stored
  question text not null check (char_length(question) between 1 and 300),
  answer text,
  asked_at timestamptz not null default now(),
  primary key (document_id, n)
);
-- Only the server reads and writes them.
alter table public.questions enable row level security;
revoke all on public.questions from anon, authenticated;
grant select, insert, update, delete on public.questions to service_role;
