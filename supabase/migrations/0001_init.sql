-- Personal life tracker. Every table is owned by a single auth user and protected by RLS.

create table public.health_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  log_date date not null default current_date,
  weight_kg numeric(5,2),
  calories int,
  protein_g numeric(6,1),
  carbs_g numeric(6,1),
  fat_g numeric(6,1),
  sleep_hours numeric(4,2),
  exercise_hours numeric(4,2),
  move_cals int,
  steps int,
  source text not null default 'manual',
  unique (user_id, log_date)
);

create table public.mood_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  log_date date not null default current_date,
  mood int check (mood between 1 and 5),
  energy int check (energy between 1 and 5),
  note text,
  unique (user_id, log_date)
);

create table public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  log_date date not null default current_date,
  kind text not null check (kind in ('expense', 'income')),
  category text,
  amount numeric(12,2) not null check (amount >= 0),
  note text
);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  log_date date not null default current_date,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.pokemon_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  log_date date not null default current_date,
  kind text not null default 'caught' check (kind in ('caught', 'card', 'game', 'other')),
  name text not null,
  note text
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  due_date date not null default current_date,
  daily boolean not null default false,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  notify_email text,
  timezone text not null default 'Asia/Manila',
  -- Secret used by the Apple Shortcuts -> health-ingest endpoint
  ingest_token text not null default encode(gen_random_bytes(24), 'hex')
);

do $$
declare t text;
begin
  foreach t in array array['health_logs','mood_logs','finance_entries','journal_entries','pokemon_entries','tasks','settings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner only" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Works whether or not "grant API access to new tables automatically" is enabled.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Daily email reminder at 13:00 UTC (21:00 Manila). Requires pg_cron + pg_net and Vault secrets
-- 'project_url' and 'reminder_secret' (see README).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'daily-reminder',
  '0 13 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/daily-reminder',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-reminder-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'reminder_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
