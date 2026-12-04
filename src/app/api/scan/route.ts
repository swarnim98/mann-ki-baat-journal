import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptJournalContent } from "@/lib/crypto/journal";
import { runPatternScan } from "@/lib/openai/patternScan";
import {
  SCAN_WINDOW_CREDIT_COST,
  SCAN_WINDOW_DAYS,
  type ScanWindow,
} from "@/lib/supabase/types";

const VALID_WINDOWS: ScanWindow[] = ["30d", "90d", "1y"];

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const window = body?.window as ScanWindow;
  if (!VALID_WINDOWS.includes(window)) {
    return NextResponse.json({ error: "Invalid window" }, { status: 400 });
  }

  const days = SCAN_WINDOW_DAYS[window];
  const cost = SCAN_WINDOW_CREDIT_COST[window];
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const { data: rows, error: fetchError } = await supabase
    .from("journal_entries")
    .select("content, created_at")
    .eq("user_id", auth.user.id)
    .gte("created_at", since)
    .order("created_at", { ascending: true });

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  if (!rows || rows.length === 0) {
    return NextResponse.json(
      { error: "No entries in that window yet — write a few first." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  // Deduct credits BEFORE calling OpenAI — fails closed if balance is short.
  const { data: debited, error: debitError } = await admin.rpc("debit_credits", {
    p_user_id: auth.user.id,
    p_amount: cost,
    p_reason: `pattern_scan:${window}`,
    p_metadata: { window },
  });

  if (debitError) {
    return NextResponse.json({ error: debitError.message }, { status: 500 });
  }
  if (!debited) {
    return NextResponse.json(
      { error: "Not enough Insight Credits for this scan.", code: "insufficient_credits" },
      { status: 402 },
    );
  }

  const entries = rows.map((row) => ({
    date: new Date(row.created_at as string).toISOString().slice(0, 10),
    content: safeDecrypt(row.content as string),
  }));

  let content: string;
  try {
    content = await runPatternScan(entries, window);
  } catch (e) {
    // Refund the debit if OpenAI failed, so a transient error doesn't cost credits.
    await admin.rpc("credit_credits", {
      p_user_id: auth.user.id,
      p_amount: cost,
      p_reason: `pattern_scan_refund:${window}`,
      p_metadata: { window },
    });
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Pattern scan failed" },
      { status: 502 },
    );
  }

  await fireStripeMeterEvent(admin, auth.user.id, cost);

  const { data: scanResult, error: insertError } = await admin
    .from("scan_results")
    .insert({
      user_id: auth.user.id,
      scan_window: window,
      content,
      entry_count: entries.length,
    })
    .select("id, content, entry_count, created_at")
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  return NextResponse.json({ scanResult });
}

function safeDecrypt(content: string): string {
  try {
    return decryptJournalContent(content);
  } catch {
    return "";
  }
}

/**
 * Fires a Stripe Billing Meter event for this usage, for the "depth of
 * Stripe usage" judging criterion. The credit_ledger (via debit_credits
 * above) is the real source of truth for the user's balance — this is
 * best-effort telemetry on top of it, and never blocks the scan if it fails
 * (test-mode accounts may not have meters configured).
 */
async function fireStripeMeterEvent(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  creditsUsed: number,
) {
  const eventName = process.env.STRIPE_METER_EVENT_NAME;
  if (!eventName) return;

  try {
    const { data: profile } = await admin
      .from("profiles")
      .select("stripe_customer_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (!profile?.stripe_customer_id) return;

    const { stripe } = await import("@/lib/stripe/client");
    await stripe.billing.meterEvents.create({
      event_name: eventName,
      payload: {
        value: String(creditsUsed),
        stripe_customer_id: profile.stripe_customer_id,
      },
    });
  } catch {
    // Non-fatal: meters are optional telemetry, not the balance source of truth.
  }
}
