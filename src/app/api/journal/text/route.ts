import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createJournalEntry } from "@/lib/journal";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  if (!content) {
    return NextResponse.json({ error: "content is required" }, { status: 400 });
  }

  const { entry, crisisFlagged } = await createJournalEntry(supabase, {
    userId: auth.user.id,
    content,
    languageCode: typeof body?.languageCode === "string" ? body.languageCode : null,
    isVoice: false,
  });

  return NextResponse.json({ entry, crisisFlagged });
}
