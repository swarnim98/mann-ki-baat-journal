/**
 * One-time setup: creates the "Insight Credits" product and its two
 * one-time prices in Stripe TEST mode, and prints the price IDs to paste
 * into .env.local.
 *
 * Usage:
 *   npx tsx scripts/stripe-setup.ts
 *
 * Requires STRIPE_SECRET_KEY (a test-mode sk_test_... key) in .env.local.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import Stripe from "stripe";

async function main() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set in .env.local");
  if (!key.startsWith("sk_test_")) {
    throw new Error(
      "Refusing to run: STRIPE_SECRET_KEY doesn't look like a test-mode key (sk_test_...).",
    );
  }

  const stripe = new Stripe(key, { apiVersion: "2026-11-18.endive" });

  const product = await stripe.products.create({
    name: "Insight Credits",
    description: "Credits spent on Pattern Scan — Make it Count journal.",
  });

  const price30 = await stripe.prices.create({
    product: product.id,
    currency: "inr",
    unit_amount: 9900, // ₹99
    nickname: "30 Insight Credits",
  });

  const price100 = await stripe.prices.create({
    product: product.id,
    currency: "inr",
    unit_amount: 24900, // ₹249
    nickname: "100 Insight Credits",
  });

  console.log("\nCreated Stripe product + prices (test mode).\n");
  console.log("Add these to .env.local:\n");
  console.log(`STRIPE_PRICE_30_CREDITS=${price30.id}`);
  console.log(`STRIPE_PRICE_100_CREDITS=${price100.id}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
