# Make it Count

A voice-first journal for Hinglish/code-mixed speech that finds patterns in
your own words - built for a Stripe-sponsored buildathon (Usage-Based track).

Speak or type a journal entry → it's transcribed and stored, encrypted, under
your account. Run a **Pattern Scan** over the last 30/90/365 days and
Gemini surfaces observations grounded in direct quotes from your own
entries — never a diagnosis, always with a disclaimer. Scans cost
**Insight Credits**, bought through Stripe Checkout in test mode.

## Stack

- Next.js 16 (App Router, TypeScript, Tailwind)
- Supabase (Postgres + Auth + Storage)
- [Sarvam AI](https://docs.sarvam.ai) `saaras` for speech-to-text (auto-detects
  code-mixed Hindi/English)
- Google Gemini (free tier) for Pattern Scan
- Stripe (test mode) for credits

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In **Authentication → Providers → Email**, turn off "Confirm email" for a
   fast demo (or leave it on and actually confirm via the email Supabase
   sends).
3. Run the migrations in `supabase/migrations/` in order, via the SQL editor
   (paste each file's contents) or `supabase db push` if you have the CLI
   linked to the project. They create all tables, RLS policies, the
   `journal-audio` storage bucket, and the `debit_credits`/`credit_credits`
   functions the app uses to move the credit ledger.
4. Copy the Project URL, anon key and service role key from
   **Project Settings → API** into `.env.local`.

### 2. Encryption key

Journal content is encrypted (AES-256-GCM) before it's ever written to
Postgres. Generate a key:

```bash
openssl rand -base64 32
```

Put it in `JOURNAL_ENCRYPTION_KEY`. Losing this key makes existing entries
unreadable — there's no recovery path, by design.

### 3. Sarvam AI

Get an API key from [sarvam.ai](https://sarvam.ai) and set `SARVAM_API_KEY`.
The integration calls `saaras:v3` by default to match the original spec; the
current Sarvam docs list `v3` as legacy in favour of `v4` (same request
shape) — bump `SARVAM_STT_MODEL=saaras:v4` in your env if you'd rather use
the current default. Sarvam's public docs don't document a per-request
zero-data-retention flag at the time of writing — check their enterprise
terms/privacy policy directly before relying on that for a real deployment.

### 4. Gemini

Get a free API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
and set `GEMINI_API_KEY`. Pattern Scan defaults to `gemini-3.8-flash`, which
is free under Google AI Studio's rate limits — override with `GEMINI_MODEL`
if you want a different one. Note: free-tier Gemini usage may be used by
Google to improve their models (unlike a paid API key) — fine for demo/seeded
data, worth switching to a paid key before sending real journal content
through it.

### 5. Stripe (test mode)

1. Grab your test-mode secret key (`sk_test_...`) and set `STRIPE_SECRET_KEY`.
2. Run the setup script to create the "Insight Credits" product and prices:

   ```bash
   npx tsx scripts/stripe-setup.ts
   ```

   Paste the printed `STRIPE_PRICE_30_CREDITS` / `STRIPE_PRICE_100_CREDITS`
   into `.env.local`.
3. Forward webhooks locally with the Stripe CLI and set `STRIPE_WEBHOOK_SECRET`
   to the signing secret it prints:

   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```

   On Vercel, add a webhook endpoint in the Stripe dashboard pointed at
   `https://<your-domain>/api/webhooks/stripe`, listening for
   `checkout.session.completed`, and use *its* signing secret instead.
4. Test checkout with card `4242 4242 4242 4242`, any future expiry, any CVC.

Pattern Scans also fire a Stripe **Billing Meter** event per scan if
`STRIPE_METER_EVENT_NAME` is set to a meter's event name you've configured in
the Stripe dashboard (Billing → Meters) — this is optional telemetry on top
of the credit ledger, which stays the real source of truth for balances, and
is skipped silently if unset or if the account has no meter configured.

### 6. Demo data

Sign up once in the running app, copy that user's id from
**Supabase → Authentication → Users**, set `SEED_DEMO_USER_ID`, then:

```bash
npx tsx scripts/seed.ts
```

This writes ~55 days of varied, encrypted journal entries (mood, sleep,
recurring people and topics) so Pattern Scan has something real to find —
no crisis-related content is seeded.

### 7. Run it

```bash
npm install
npm run dev
```

## Demo script (~3 minutes)

1. Speak a journal entry in Hinglish → watch it transcribe.
2. Run a Pattern Scan on the seeded history → an observation quoting past
   entries appears, credit balance visibly drops in the nav.
3. Spend credits down below 10 → low-balance banner appears → top up via
   Stripe Checkout with the test card → balance updates once the webhook
   fires.
4. Write an entry that trips the crisis-keyword safety net (e.g. mentions
   wanting to end it all) → redirected straight to `/helplines`, independent
   of login state or credit balance.

## Safety & privacy notes

- The crisis-detection keyword list in `src/lib/safety/crisis.ts` is a
  deliberately over-inclusive safety net, not a diagnostic tool, and it is
  always free and never gated behind credits.
- Helpline numbers on `/helplines` (iCall, Vandrevala Foundation, AASRA) are
  current as of this build — verify them before relying on this in any real
  demo or deployment.
- Pattern Scan only ever runs when a user explicitly clicks the button —
  there's no background or scheduled analysis.
- `/settings` has working "Export my data" (downloads a JSON of everything)
  and "Delete everything" (deletes the auth user, which cascades journal
  entries, credit history and scan results, plus removes stored audio).

## Out of scope (by design)

Habit/goal tracking, a "Therapist Brief" export, real (non-test) payments,
and production hardening (rate limiting, scaling) were explicitly left out
of this build.
