"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SettingsActions() {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function deleteEverything() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Delete failed");
      router.push("/login");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-neutral-200 rounded-lg p-4 space-y-2">
        <p className="font-medium text-sm">Export my data</p>
        <p className="text-sm text-neutral-500">
          Download every journal entry, credit transaction and scan result as
          JSON.
        </p>
        <a
          href="/api/account/export"
          className="inline-block rounded-md bg-neutral-900 text-white px-3 py-2 text-sm font-medium"
        >
          Export data
        </a>
      </div>

      <div className="bg-white border border-red-200 rounded-lg p-4 space-y-2">
        <p className="font-medium text-sm text-red-700">Delete everything</p>
        <p className="text-sm text-neutral-500">
          Permanently deletes your account, journal entries, audio recordings,
          credit history and scan results. This cannot be undone.
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!confirmOpen ? (
          <button
            onClick={() => setConfirmOpen(true)}
            className="rounded-md border border-red-300 text-red-700 px-3 py-2 text-sm font-medium"
          >
            Delete everything
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={deleteEverything}
              disabled={deleting}
              className="rounded-md bg-red-600 text-white px-3 py-2 text-sm font-medium disabled:opacity-50"
            >
              {deleting ? "Deleting…" : "Yes, delete everything"}
            </button>
            <button
              onClick={() => setConfirmOpen(false)}
              disabled={deleting}
              className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
