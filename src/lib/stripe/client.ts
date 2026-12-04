import Stripe from "stripe";

let _stripe: Stripe | undefined;

// Lazily constructed so the key's absence at build time (no env vars yet)
// doesn't fail the build; only fails when a route actually uses it.
export const stripe: Stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    if (!_stripe) {
      _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
        apiVersion: "2026-11-18.endive",
      });
    }
    const value = Reflect.get(_stripe, prop, _stripe);
    return typeof value === "function" ? value.bind(_stripe) : value;
  },
});
