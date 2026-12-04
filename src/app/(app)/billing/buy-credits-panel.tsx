"use client";

import { useState } from "react";
import type { CreditPack } from "@/lib/stripe/plans";

export default function BuyCreditsPanel({ packs }: { packs: CreditPack[] }) {
  const [loadingPrice, setLoadingPrice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function buy(priceId: string) {
    setLoadingPrice(priceId);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceId }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Checkout failed");
      window.location.assign(body.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed");
      setLoadingPrice(null);
    }
  }

  if (packs.length === 0) {
    return (
      <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-3">
        No credit packs configured yet. Run{" "}
        <code className="font-mono">npx tsx scripts/stripe-setup.ts</code> and add the
        resulting price IDs to your environment.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {packs.map((pack) => (
          <div
            key={pack.priceId}
            className="border border-neutral-200 rounded-lg p-4 bg-white flex flex-col gap-2"
          >
            <p className="font-medium">{pack.label}</p>
            <p className="text-sm text-neutral-500">
              ₹{(pack.amountSubunits / 100).toFixed(0)}
            </p>
            <button
              onClick={() => buy(pack.priceId)}
              disabled={loadingPrice !== null}
              className="mt-auto rounded-md bg-neutral-900 text-white px-3 py-2 text-sm font-medium disabled:opacity-50"
            >
              {loadingPrice === pack.priceId ? "Redirecting…" : "Buy"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
