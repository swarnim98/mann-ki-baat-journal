import type { SupabaseClient } from "@supabase/supabase-js";
import { encryptJournalContent } from "@/lib/crypto/journal";
import { detectCrisisSignal } from "@/lib/safety/crisis";

export async function createJournalEntry(
  supabase: SupabaseClient,
  params: {
    userId: string;
    content: string;
    languageCode?: string | null;
    audioUrl?: string | null;
    isVoice?: boolean;
  },
) {
  const crisisFlagged = detectCrisisSignal(params.content);

  const { data, error } = await supabase
    .from("journal_entries")
    .insert({
      user_id: params.userId,
      content: encryptJournalContent(params.content),
      language_code: params.languageCode ?? null,
      audio_url: params.audioUrl ?? null,
      is_voice: params.isVoice ?? false,
      crisis_flagged: crisisFlagged,
    })
    .select("id, created_at")
    .single();

  if (error) throw error;

  return { entry: data, crisisFlagged };
}
