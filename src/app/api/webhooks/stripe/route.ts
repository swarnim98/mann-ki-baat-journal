import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/client";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) {
    return NextResponse.json({ error: "Missing signature/secret" }, { status: 400 });
  }

  const rawBody = await request.text();

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  } catch (err) {
    return NextResponse.json(
      { error: `Invalid signature: ${err instanceof Error ? err.message : err}` },
      { status: 400 },
    );
  }

  const admin = createAdminClient();

  // Idempotency: record the event id first; a unique-violation means we've
  // already processed it, so skip re-crediting.
  const { error: dedupeError } = await admin
    .from("stripe_webhook_events")
    .insert({ id: event.id, type: event.type });

  if (dedupeError) {
    if (dedupeError.code === "23505") {
      return NextResponse.json({ received: true, duplicate: true });
    }
    return NextResponse.json({ error: dedupeError.message }, { status: 500 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as import("stripe").Stripe.Checkout.Session;
    const userId = session.metadata?.supabase_user_id;
    const credits = Number(session.metadata?.credits ?? 0);

    if (userId && credits > 0) {
      await admin.rpc("credit_credits", {
        p_user_id: userId,
        p_amount: credits,
        p_reason: "stripe_checkout",
        p_metadata: { checkout_session_id: session.id },
      });

      await admin
        .from("stripe_checkout_sessions")
        .update({ status: "completed" })
        .eq("id", session.id);
    }
  }

  return NextResponse.json({ received: true });
}
