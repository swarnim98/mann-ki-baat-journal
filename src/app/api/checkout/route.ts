import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe/client";
import { getCreditPacks } from "@/lib/stripe/plans";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const priceId = body?.priceId as string | undefined;
  const pack = getCreditPacks().find((p) => p.priceId === priceId);
  if (!pack) {
    return NextResponse.json({ error: "Unknown price" }, { status: 400 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("stripe_customer_id")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  let customerId = profile?.stripe_customer_id ?? null;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: auth.user.email ?? undefined,
      metadata: { supabase_user_id: auth.user.id },
    });
    customerId = customer.id;
    await supabase
      .from("profiles")
      .update({ stripe_customer_id: customerId })
      .eq("user_id", auth.user.id);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer: customerId,
    line_items: [{ price: pack.priceId, quantity: 1 }],
    success_url: `${appUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/billing/cancel`,
    metadata: {
      supabase_user_id: auth.user.id,
      credits: String(pack.credits),
    },
  });

  await supabase.from("stripe_checkout_sessions").insert({
    id: session.id,
    user_id: auth.user.id,
    price_id: pack.priceId,
    credits: pack.credits,
    amount_subunits: pack.amountSubunits,
    currency: pack.currency,
    status: "created",
  });

  return NextResponse.json({ url: session.url });
}
