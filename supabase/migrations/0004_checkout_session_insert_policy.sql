-- The checkout route logs a session row using the user's own authenticated
-- session (not the service role), so it needs an insert policy.
create policy "stripe_checkout_sessions: insert own" on public.stripe_checkout_sessions
  for insert with check (auth.uid() = user_id);
