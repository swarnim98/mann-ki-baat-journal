-- Atomic credit debit, used by the Pattern Scan route before calling OpenAI.
-- Uses a per-user advisory lock so concurrent requests can't both pass the
-- balance check before either has inserted its ledger row.
create or replace function public.debit_credits(
  p_user_id uuid,
  p_amount integer,
  p_reason text,
  p_metadata jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  current_balance bigint;
begin
  perform pg_advisory_xact_lock(hashtext(p_user_id::text));

  select coalesce(sum(delta), 0) into current_balance
  from public.credit_ledger
  where user_id = p_user_id;

  if current_balance < p_amount then
    return false;
  end if;

  insert into public.credit_ledger (user_id, delta, reason, metadata)
  values (p_user_id, -p_amount, p_reason, p_metadata);

  return true;
end;
$$;

-- Credit top-up, used by the Stripe webhook handler.
create or replace function public.credit_credits(
  p_user_id uuid,
  p_amount integer,
  p_reason text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.credit_ledger (user_id, delta, reason, metadata)
  values (p_user_id, p_amount, p_reason, p_metadata);
end;
$$;

-- Both functions take an arbitrary p_user_id and must only ever be called
-- with the service-role key from trusted server code (the Pattern Scan
-- route, the Stripe webhook) — never exposed to anon/authenticated clients
-- via PostgREST, or any user could debit/credit any other user's balance.
revoke execute on function public.debit_credits(uuid, integer, text, jsonb) from public, anon, authenticated;
revoke execute on function public.credit_credits(uuid, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.debit_credits(uuid, integer, text, jsonb) to service_role;
grant execute on function public.credit_credits(uuid, integer, text, jsonb) to service_role;
