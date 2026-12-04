import { createClient } from "@/lib/supabase/server";
import { getCreditPacks } from "@/lib/stripe/plans";
import BuyCreditsPanel from "./buy-credits-panel";

export default async function BillingPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user!.id;

  const { data: ledger } = await supabase
    .from("credit_ledger")
    .select("id, delta, reason, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  const packs = getCreditPacks();

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-lg font-semibold mb-1">Insight Credits</h1>
        <p className="text-sm text-neutral-500 mb-4">
          Test mode — use card 4242 4242 4242 4242, any future expiry, any CVC.
        </p>
        <BuyCreditsPanel packs={packs} />
      </section>

      <section>
        <h2 className="text-sm font-medium text-neutral-500 mb-3">
          Billing history
        </h2>
        <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-100">
          {(!ledger || ledger.length === 0) && (
            <p className="text-sm text-neutral-400 p-4">No activity yet.</p>
          )}
          {ledger?.map((row) => (
            <div
              key={row.id}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              <div>
                <p>{formatReason(row.reason as string)}</p>
                <p className="text-xs text-neutral-400">
                  {new Date(row.created_at as string).toLocaleString()}
                </p>
              </div>
              <span
                className={
                  (row.delta as number) > 0
                    ? "text-emerald-700 font-medium"
                    : "text-neutral-700 font-medium"
                }
              >
                {(row.delta as number) > 0 ? "+" : ""}
                {row.delta}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function formatReason(reason: string): string {
  if (reason.startsWith("pattern_scan_refund:")) return "Pattern Scan refund (error)";
  if (reason.startsWith("pattern_scan:")) {
    return `Pattern Scan (${reason.split(":")[1]})`;
  }
  if (reason === "stripe_checkout") return "Credit top-up";
  return reason;
}
