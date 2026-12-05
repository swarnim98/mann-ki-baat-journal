import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createJournalEntry } from "@/lib/journal";

/**
 * Saves a voice journal entry assembled client-side from one or more
 * already-transcribed segments (see /api/journal/voice/segment). When the
 * recording fit in a single segment, its original audio blob is attached
 * here and stored; a multi-segment recording has no single coherent audio
 * file, so only the stitched transcript is saved for those.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await request.formData();
  const content = String(form.get("content") ?? "").trim();
  const languageCode = form.get("languageCode");
  const audio = form.get("audio");

  if (!content) {
    return NextResponse.json(
      { error: "Couldn't make out any speech in that recording — try again?" },
      { status: 400 },
    );
  }

  let audioUrl: string | null = null;
  if (audio instanceof Blob) {
    const path = `${auth.user.id}/${Date.now()}.webm`;
    const { error: uploadError } = await supabase.storage
      .from("journal-audio")
      .upload(path, audio, { contentType: "audio/webm" });
    if (!uploadError) audioUrl = path;
  }

  const { entry, crisisFlagged } = await createJournalEntry(supabase, {
    userId: auth.user.id,
    content,
    languageCode: typeof languageCode === "string" ? languageCode : null,
    audioUrl,
    isVoice: true,
  });

  return NextResponse.json({ entry, crisisFlagged });
}
