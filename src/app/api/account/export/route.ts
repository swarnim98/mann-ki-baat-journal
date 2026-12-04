import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decryptJournalContent } from "@/lib/crypto/journal";

export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = auth.user.id;

  const [entries, ledger, scans] = await Promise.all([
    supabase
      .from("journal_entries")
      .select("id, content, language_code, is_voice, crisis_flagged, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("credit_ledger")
      .select("id, delta, reason, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    supabase
      .from("scan_results")
      .select("id, scan_window, content, entry_count, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
  ]);

  const exportData = {
    exported_at: new Date().toISOString(),
    user: { id: userId, email: auth.user.email },
    journal_entries: (entries.data ?? []).map((row) => ({
      ...row,
      content: safeDecrypt(row.content as string),
    })),
    credit_ledger: ledger.data ?? [],
    scan_results: scans.data ?? [],
  };

  return new NextResponse(JSON.stringify(exportData, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="make-it-count-export.json"`,
    },
  });
}

function safeDecrypt(content: string): string {
  try {
    return decryptJournalContent(content);
  } catch {
    return "(could not decrypt)";
  }
}
