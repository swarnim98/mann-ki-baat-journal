/**
 * Sarvam AI speech-to-text (Saaras).
 * https://docs.sarvam.ai/api-reference/speech-to-text/transcribe
 *
 * Confirmed against current docs (Dec 2026): POST https://api.sarvam.ai/speech-to-text,
 * multipart/form-data, auth via the "api-subscription-key" header, language_code
 * "unknown" auto-detects (good for code-mixed Hindi/English speech).
 *
 * Note: as of this writing Sarvam's docs list saaras:v3 as legacy in favour of
 * saaras:v4 (same multipart contract, richer timestamp options). The spec for
 * this app named v3 explicitly; SARVAM_STT_MODEL defaults to v3 to match that,
 * but can be bumped to "saaras:v4" via env without code changes.
 *
 * Sarvam's docs have no documented per-request zero-retention/training-opt-out
 * flag — that would need to be confirmed against their enterprise terms/privacy
 * policy directly before a real deployment.
 */

export interface SarvamTranscribeResult {
  transcript: string;
  languageCode: string | null;
}

export async function transcribeAudio(
  audio: Blob,
  filename = "entry.webm",
): Promise<SarvamTranscribeResult> {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) throw new Error("SARVAM_API_KEY is not set");

  const form = new FormData();
  form.append("file", audio, filename);
  form.append("language_code", "unknown");
  form.append("model", process.env.SARVAM_STT_MODEL || "saaras:v3");

  const res = await fetch("https://api.sarvam.ai/speech-to-text", {
    method: "POST",
    headers: { "api-subscription-key": apiKey },
    body: form,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Sarvam transcription failed (${res.status}): ${body}`);
  }

  const data = await res.json();
  return {
    transcript: data.transcript ?? "",
    languageCode: data.language_code ?? null,
  };
}
