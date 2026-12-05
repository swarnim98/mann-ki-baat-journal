-- This Supabase project was missing the default grants Supabase normally
-- sets up automatically for the `authenticated` role, so every table (not
-- just the credit_balances view fixed in 0005) came back "permission denied"
-- (42501) the moment a real signed-in user hit the API. RLS policies already
-- scope what each user can actually see/write, so a blanket grant here is
-- safe and is the standard Supabase pattern.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Keep future tables/views created by this role from hitting the same issue.
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to authenticated;
