import OpenAI from "openai";
import type { ScanWindow } from "@/lib/supabase/types";
import { SCAN_WINDOW_LABEL } from "@/lib/supabase/types";

let _client: OpenAI | undefined;

function getClient(): OpenAI {
  if (!_client) {
    _client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _client;
}

const SYSTEM_PROMPT = `You are a careful, grounded journaling assistant. You are given a set of a
person's own diary entries, each with a date. Your job is to notice observable
patterns across them and describe those patterns back to the writer.

Hard rules, no exceptions:
- Every observation you make MUST be grounded in a direct quote (or close
  paraphrase clearly marked as such) from the entries, with the date it came
  from. Do not invent or infer anything you cannot point to in the text.
- Never use clinical or diagnostic language (no "depression", "anxiety
  disorder", "insomnia", etc. as labels). Describe what's observable instead
  ("you mentioned trouble falling asleep on 4 of the last 5 low-mood days").
- Frame everything as an observation, not a conclusion. Use language like
  "you mentioned", "a pattern that shows up", "worth noticing" — never "you
  are" or "you have".
- If the entries don't support a pattern, say so plainly rather than
  stretching for one.
- End your response with this exact disclaimer on its own line:
  "This is an observation about your own words, not a diagnosis, and it's not a substitute for professional help."

Keep the whole response under 350 words.`;

export interface JournalEntryForScan {
  date: string; // ISO date
  content: string; // decrypted plaintext
}

export async function runPatternScan(
  entries: JournalEntryForScan[],
  window: ScanWindow,
): Promise<string> {
  const windowLabel = SCAN_WINDOW_LABEL[window];
  const userContent = [
    `Window: ${windowLabel} (${entries.length} entries).`,
    "",
    ...entries.map((e) => `[${e.date}] ${e.content}`),
  ].join("\n");

  const completion = await getClient().chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userContent },
    ],
    temperature: 0.4,
    // Opt out of OpenAI retaining this request for model-improvement purposes.
    // (Org-level Zero Data Retention, if contracted, is a separate account setting.)
    store: false,
  });

  return (
    completion.choices[0]?.message?.content?.trim() ??
    "No observations could be generated for this window."
  );
}
