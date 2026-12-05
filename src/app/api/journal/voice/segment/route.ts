import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { transcribeAudio } from "@/lib/sarvam/transcribe";

/**
 * Transcribes one chunk of a longer recording (client splits audio into
 * segments under Sarvam's 30s real-time cap). Stateless — no DB write, no
 * storage upload. The client stitches segment transcripts together and
 * posts the combined result to /api/journal/voice/finalize.
 */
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

  try {
    const { transcript, languageCode } = await transcribeAudio(audio, "segment.webm");
    return NextResponse.json({ transcript, languageCode });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Transcription failed" },
      { status: 502 },
    );
  }
}
