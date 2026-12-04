import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { transcribeAudio } from "@/lib/sarvam/transcribe";
import { createJournalEntry } from "@/lib/journal";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await request.formData();
  const audio = form.get("audio");
  if (!(audio instanceof Blob)) {
    return NextResponse.json({ error: "audio file is required" }, { status: 400 });
  }

  let transcript: string;
  let languageCode: string | null;
  try {
    const result = await transcribeAudio(audio, "entry.webm");
    transcript = result.transcript;
    languageCode = result.languageCode;
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Transcription failed" },
      { status: 502 },
    );
  }

  if (!transcript.trim()) {
    return NextResponse.json(
      { error: "Couldn't make out any speech in that recording — try again?" },
      { status: 400 },
    );
  }

  const path = `${auth.user.id}/${Date.now()}.webm`;
  const { error: uploadError } = await supabase.storage
    .from("journal-audio")
    .upload(path, audio, { contentType: "audio/webm" });

  const audioUrl = uploadError ? null : path;

  const { entry, crisisFlagged } = await createJournalEntry(supabase, {
    userId: auth.user.id,
    content: transcript,
    languageCode,
    audioUrl,
    isVoice: true,
  });

  return NextResponse.json({ entry, transcript, crisisFlagged });
}
