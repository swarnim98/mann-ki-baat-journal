"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  SCAN_WINDOW_CREDIT_COST,
  SCAN_WINDOW_LABEL,
  type ScanWindow,
} from "@/lib/supabase/types";

const WINDOWS: ScanWindow[] = ["30d", "90d", "1y"];

export default function PatternScanPanel() {
  const router = useRouter();
  const [window, setWindow] = useState<ScanWindow>("30d");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  async function runScan() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ window }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "Pattern scan failed");
      }
      setResult(body.scanResult.content);
      router.refresh(); // picks up new credit balance in the nav
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pattern scan failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="bg-white border border-neutral-200 rounded-lg p-4 space-y-4">
      <div>
        <h2 className="font-medium">Pattern Scan</h2>
        <p className="text-sm text-neutral-500">
          Look back over your own entries for patterns worth noticing — grounded
          in your words, never a diagnosis.
        </p>
      </div>

      <div className="flex gap-2">
        {WINDOWS.map((w) => (
          <button
            key={w}
            onClick={() => setWindow(w)}
            className={`text-sm px-3 py-1.5 rounded-md ${
              window === w ? "bg-neutral-900 text-white" : "bg-neutral-100"
            }`}
          >
            {SCAN_WINDOW_LABEL[w]}
          </button>
        ))}
      </div>

      <button
        onClick={runScan}
        disabled={loading}
        className="rounded-md bg-emerald-700 text-white px-4 py-2 text-sm font-medium disabled:opacity-50"
      >
        {loading
          ? "Scanning…"
          : `Run scan (${SCAN_WINDOW_CREDIT_COST[window]} credits)`}
      </button>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {result && (
        <div className="text-sm bg-emerald-50 border border-emerald-200 rounded-md p-4 whitespace-pre-wrap">
          {result}
        </div>
      )}
    </section>
  );
}
