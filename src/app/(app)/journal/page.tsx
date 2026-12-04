import { createClient } from "@/lib/supabase/server";
import { decryptJournalContent } from "@/lib/crypto/journal";
import JournalComposer from "./journal-composer";
import PatternScanPanel from "./pattern-scan-panel";

export default async function JournalPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user!.id;

  const { data: rows } = await supabase
    .from("journal_entries")
    .select("id, content, is_voice, language_code, created_at, crisis_flagged")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);

  const entries = (rows ?? []).map((row) => ({
    id: row.id as string,
    isVoice: row.is_voice as boolean,
    languageCode: row.language_code as string | null,
    createdAt: row.created_at as string,
    crisisFlagged: row.crisis_flagged as boolean,
    content: safeDecrypt(row.content as string),
  }));

  return (
    <div className="space-y-8">
      <JournalComposer />
      <PatternScanPanel />

      <section>
        <h2 className="text-sm font-medium text-neutral-500 mb-3">
          Recent entries
        </h2>
        <div className="space-y-3">
          {entries.length === 0 && (
            <p className="text-sm text-neutral-400">
              No entries yet — write or speak your first one above.
            </p>
          )}
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="bg-white border border-neutral-200 rounded-lg p-4"
            >
              <div className="flex items-center justify-between text-xs text-neutral-400 mb-1">
                <span>
                  {entry.isVoice ? "🎙 Voice" : "✍️ Text"}
                  {entry.languageCode ? ` · ${entry.languageCode}` : ""}
                </span>
                <span>{new Date(entry.createdAt).toLocaleString()}</span>
              </div>
              <p className="text-sm whitespace-pre-wrap">{entry.content}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function safeDecrypt(content: string): string {
  try {
    return decryptJournalContent(content);
  } catch {
    return "(could not decrypt this entry)";
  }
}
