"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Mode = "text" | "voice";
type RecorderState = "idle" | "recording" | "processing";

// Sarvam's real-time transcribe endpoint rejects audio over 30s (longer
// clips need its separate batch API, which this app doesn't implement) —
// so recording auto-stops just under that.
const MAX_RECORDING_SECONDS = 28;

export default function JournalComposer() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savingText, setSavingText] = useState(false);
  const [recorderState, setRecorderState] = useState<RecorderState>("idle");
  const [lastTranscript, setLastTranscript] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(MAX_RECORDING_SECONDS);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function handleCrisisAwareResponse(res: Response) {
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? "Something went wrong");
    }
    const body = await res.json();
    if (body.crisisFlagged) {
      router.push("/helplines");
      return true;
    }
    return false;
  }

  async function submitText() {
    if (!text.trim()) return;
    setSavingText(true);
    setError(null);
    try {
      const res = await fetch("/api/journal/text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      const redirected = await handleCrisisAwareResponse(res);
      if (!redirected) {
        setText("");
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save entry");
    } finally {
      setSavingText(false);
    }
  }

  async function startRecording() {
    setError(null);
    setLastTranscript(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        await uploadRecording();
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecorderState("recording");

      setSecondsLeft(MAX_RECORDING_SECONDS);
      countdownRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) {
            stopRecording();
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } catch {
      setError("Couldn't access the microphone. Check browser permissions.");
    }
  }

  function stopRecording() {
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    setRecorderState("processing");
  }

  async function uploadRecording() {
    try {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      const form = new FormData();
      form.append("audio", blob, "entry.webm");

      const res = await fetch("/api/journal/voice", {
        method: "POST",
        body: form,
      });
      const redirected = await handleCrisisAwareResponse(res);
      if (!redirected) {
        const body = await res.clone().json().catch(() => null);
        setLastTranscript(body?.transcript ?? null);
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to process recording");
    } finally {
      setRecorderState("idle");
    }
  }

  return (
    <section className="bg-white border border-neutral-200 rounded-lg p-4 space-y-4">
      <div className="flex gap-2">
        <button
          onClick={() => setMode("text")}
          className={`text-sm px-3 py-1.5 rounded-md ${
            mode === "text" ? "bg-neutral-900 text-white" : "bg-neutral-100"
          }`}
        >
          Write
        </button>
        <button
          onClick={() => setMode("voice")}
          className={`text-sm px-3 py-1.5 rounded-md ${
            mode === "voice" ? "bg-neutral-900 text-white" : "bg-neutral-100"
          }`}
        >
          Speak
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {mode === "text" ? (
        <div className="space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="What's on your mind today?"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm resize-none"
          />
          <button
            onClick={submitText}
            disabled={savingText || !text.trim()}
            className="rounded-md bg-neutral-900 text-white px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            {savingText ? "Saving…" : "Save entry"}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-neutral-500">
            Speak in whatever mix of languages feels natural — Hindi, English or
            both. It&apos;ll be transcribed automatically. Clips are capped at{" "}
            {MAX_RECORDING_SECONDS} seconds.
          </p>
          {recorderState === "idle" && (
            <button
              onClick={startRecording}
              className="rounded-md bg-neutral-900 text-white px-4 py-2 text-sm font-medium"
            >
              ● Start recording
            </button>
          )}
          {recorderState === "recording" && (
            <button
              onClick={stopRecording}
              className="rounded-md bg-red-600 text-white px-4 py-2 text-sm font-medium animate-pulse"
            >
              ■ Stop recording ({secondsLeft}s left)
            </button>
          )}
          {recorderState === "processing" && (
            <p className="text-sm text-neutral-500">Transcribing…</p>
          )}
          {lastTranscript && (
            <div className="text-sm bg-neutral-50 border border-neutral-200 rounded-md p-3">
              <p className="text-xs text-neutral-400 mb-1">Transcript</p>
              {lastTranscript}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
