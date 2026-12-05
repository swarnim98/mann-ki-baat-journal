-- Supabase doesn't reliably auto-grant SELECT on views created via the SQL
-- editor the way it does for tables, which left `authenticated` unable to
-- query this view (observed as "permission denied for view credit_balances",
-- Postgres code 42501) even though RLS on the underlying credit_ledger table
-- was correctly scoped.
grant select on public.credit_balances to authenticated;
