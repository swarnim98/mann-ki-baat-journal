"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Mode = "text" | "voice";
type RecorderState = "idle" | "recording" | "processing";

// Sarvam's real-time transcribe endpoint rejects audio over 30s (longer
// clips need its separate batch API, which this app doesn't implement).
// Instead, recording is split into segments under that cap, each
// transcribed as it completes, and the transcripts are stitched together —
// so from the user's side it reads as one continuous recording.
const SEGMENT_SECONDS = 25;
// Overall safety cap so a forgotten recording doesn't run forever.
const MAX_TOTAL_SECONDS = 180;

export default function JournalComposer() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savingText, setSavingText] = useState(false);
  const [recorderState, setRecorderState] = useState<RecorderState>("idle");
  const [lastTranscript, setLastTranscript] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [elapsed, setElapsed] = useState(0);

  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const segmentTranscriptsRef = useRef<Record<number, string>>({});
  const segmentLanguageRef = useRef<string | null>(null);
  const segmentIndexRef = useRef(0);
  const isFinalStopRef = useRef(false);
  // Kept only when the whole recording fit in one segment, so the original
  // audio can still be attached and stored (multi-segment recordings have
  // no single coherent audio file, so only the transcript is saved then).
  const soleSegmentBlobRef = useRef<Blob | null>(null);
  const segmentTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const elapsedTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

  function startSegmentRecorder(stream: MediaStream) {
    chunksRef.current = [];
    const recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => handleSegmentStop();
    mediaRecorderRef.current = recorder;
    recorder.start();

    segmentTimerRef.current = setTimeout(() => {
      mediaRecorderRef.current?.stop();
    }, SEGMENT_SECONDS * 1000);
  }

  async function startRecording() {
    setError(null);
    setLastTranscript(null);
    setLiveTranscript("");
    segmentTranscriptsRef.current = {};
    segmentLanguageRef.current = null;
    segmentIndexRef.current = 0;
    isFinalStopRef.current = false;
    soleSegmentBlobRef.current = null;
    setElapsed(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setRecorderState("recording");
      startSegmentRecorder(stream);

      elapsedTimerRef.current = setInterval(() => {
        setElapsed((s) => {
          const next = s + 1;
          if (next >= MAX_TOTAL_SECONDS) stopRecording();
          return next;
        });
      }, 1000);
    } catch {
      setError("Couldn't access the microphone. Check browser permissions.");
    }
  }

  function stopRecording() {
    isFinalStopRef.current = true;
    if (elapsedTimerRef.current) {
      clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
    if (segmentTimerRef.current) {
      clearTimeout(segmentTimerRef.current);
      segmentTimerRef.current = null;
    }
    setRecorderState("processing");
    mediaRecorderRef.current?.stop();
  }

  async function handleSegmentStop() {
    const index = segmentIndexRef.current;
    segmentIndexRef.current += 1;
    const isFinal = isFinalStopRef.current;
    const blob = new Blob(chunksRef.current, { type: "audio/webm" });

    // Only keep the blob when this is both the first and the last segment —
    // i.e. the whole recording fit in one segment — so it can be attached
    // to the finalize call and stored as the entry's audio.
    soleSegmentBlobRef.current = index === 0 && isFinal ? blob : null;

    // Start the next segment immediately so audio keeps recording
    // gaplessly while this one uploads — unless this was the final stop.
    if (!isFinal && streamRef.current) {
      startSegmentRecorder(streamRef.current);
    } else {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    try {
      const form = new FormData();
      form.append("audio", blob, "segment.webm");
      const res = await fetch("/api/journal/voice/segment", {
        method: "POST",
        body: form,
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Transcription failed");

      segmentTranscriptsRef.current[index] = body.transcript ?? "";
      if (body.languageCode) segmentLanguageRef.current = body.languageCode;

      const ordered = Object.keys(segmentTranscriptsRef.current)
        .map(Number)
        .sort((a, b) => a - b)
        .map((i) => segmentTranscriptsRef.current[i]);
      setLiveTranscript(ordered.join(" ").trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to process recording");
    }

    if (isFinal) {
      await finalizeRecording();
    }
  }

  async function finalizeRecording() {
    const ordered = Object.keys(segmentTranscriptsRef.current)
      .map(Number)
      .sort((a, b) => a - b)
      .map((i) => segmentTranscriptsRef.current[i]);
    const fullTranscript = ordered.join(" ").trim();

    try {
      const form = new FormData();
      form.append("content", fullTranscript);
      if (segmentLanguageRef.current) {
        form.append("languageCode", segmentLanguageRef.current);
      }
      if (soleSegmentBlobRef.current) {
        form.append("audio", soleSegmentBlobRef.current, "entry.webm");
      }
      const res = await fetch("/api/journal/voice/finalize", {
        method: "POST",
        body: form,
      });
      const redirected = await handleCrisisAwareResponse(res);
      if (!redirected) {
        setLastTranscript(fullTranscript);
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save entry");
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
            both. Record as long as you like, up to {Math.floor(MAX_TOTAL_SECONDS / 60)}{" "}
            minutes — it transcribes in the background as you go.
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
              ■ Stop recording ({elapsed}s)
            </button>
          )}
          {recorderState === "processing" && (
            <p className="text-sm text-neutral-500">Finishing up transcription…</p>
          )}
          {(liveTranscript || lastTranscript) && (
            <div className="text-sm bg-neutral-50 border border-neutral-200 rounded-md p-3">
              <p className="text-xs text-neutral-400 mb-1">
                {recorderState === "recording" ? "Transcribing live…" : "Transcript"}
              </p>
              {recorderState === "idle" ? lastTranscript : liveTranscript}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
