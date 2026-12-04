-- Make it Count — core schema
-- Run via the Supabase SQL editor or `supabase db push`.

-- ---------------------------------------------------------------------------
-- profiles: one row per auth user, holds Stripe linkage.
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: select own" on public.profiles
  for select using (auth.uid() = user_id);

create policy "profiles: insert own" on public.profiles
  for insert with check (auth.uid() = user_id);

create policy "profiles: update own" on public.profiles
  for update using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- journal_entries
-- ---------------------------------------------------------------------------
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- content is application-layer encrypted (AES-256-GCM) before insert;
  -- stored as base64 ciphertext, never plaintext.
  content text not null,
  language_code text,
  audio_url text,
  is_voice boolean not null default false,
  crisis_flagged boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists journal_entries_user_created_idx
  on public.journal_entries (user_id, created_at desc);

alter table public.journal_entries enable row level security;

create policy "journal_entries: select own" on public.journal_entries
  for select using (auth.uid() = user_id);

create policy "journal_entries: insert own" on public.journal_entries
  for insert with check (auth.uid() = user_id);

create policy "journal_entries: delete own" on public.journal_entries
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- credit_ledger: append-only. Balance = sum(delta) for the user.
-- Written only by server-side code using the service-role key
-- (Stripe webhook credits, pattern-scan debits) — no client insert policy.
-- ---------------------------------------------------------------------------
create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null,
  reason text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists credit_ledger_user_created_idx
  on public.credit_ledger (user_id, created_at desc);

alter table public.credit_ledger enable row level security;

create policy "credit_ledger: select own" on public.credit_ledger
  for select using (auth.uid() = user_id);

-- Convenience view: current balance per user.
create or replace view public.credit_balances as
  select user_id, coalesce(sum(delta), 0)::bigint as balance
  from public.credit_ledger
  group by user_id;

-- ---------------------------------------------------------------------------
-- scan_results: output of a Pattern Scan run.
-- ---------------------------------------------------------------------------
create table if not exists public.scan_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- "window" is a reserved SQL keyword, so the column is named scan_window.
  scan_window text not null check (scan_window in ('30d', '90d', '1y')),
  content text not null,
  entry_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists scan_results_user_created_idx
  on public.scan_results (user_id, created_at desc);

alter table public.scan_results enable row level security;

create policy "scan_results: select own" on public.scan_results
  for select using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- stripe_checkout_sessions: log of created Checkout Sessions, for the
-- billing history page and as a cross-check against webhook events.
-- ---------------------------------------------------------------------------
create table if not exists public.stripe_checkout_sessions (
  id text primary key, -- Stripe Checkout Session id
  user_id uuid not null references auth.users(id) on delete cascade,
  price_id text not null,
  credits integer not null,
  amount_subunits integer not null,
  currency text not null,
  status text not null default 'created',
  created_at timestamptz not null default now()
);

alter table public.stripe_checkout_sessions enable row level security;

create policy "stripe_checkout_sessions: select own" on public.stripe_checkout_sessions
  for select using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- stripe_webhook_events: dedupe table for idempotent webhook processing.
-- ---------------------------------------------------------------------------
create table if not exists public.stripe_webhook_events (
  id text primary key, -- Stripe event id
  type text not null,
  received_at timestamptz not null default now()
);

alter table public.stripe_webhook_events enable row level security;
-- No policies: this table is only ever touched by the service-role key.

-- ---------------------------------------------------------------------------
-- Storage bucket for voice journal audio.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('journal-audio', 'journal-audio', false)
on conflict (id) do nothing;

create policy "journal-audio: read own"
  on storage.objects for select
  using (bucket_id = 'journal-audio' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "journal-audio: insert own"
  on storage.objects for insert
  with check (bucket_id = 'journal-audio' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "journal-audio: delete own"
  on storage.objects for delete
  using (bucket_id = 'journal-audio' and (storage.foldername(name))[1] = auth.uid()::text);
