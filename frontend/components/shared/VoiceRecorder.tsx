"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2 } from "lucide-react";
import { api } from "../../app/types";
import type { Translate } from "../../app/panels";
import { speechWav } from "../../lib/voice-audio";

interface Recognition {
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult(event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }): void;
  onerror(event: { error: string }): void;
  onend(): void;
}

export function VoiceRecorder({ locale, t, onTranscript, browserOnly = false }: {
  locale: string;
  t: Translate;
  onTranscript: (text: string) => void;
  browserOnly?: boolean;
}) {
  const [phase, setPhase] = useState<"idle" | "waiting" | "recording">("idle");
  const [error, setError] = useState("");
  const generation = useRef(0);
  const controls = useRef<{ stop(): void; cancel(): void } | null>(null);

  useEffect(() => () => {
    generation.current++;
    controls.current?.cancel();
    controls.current = null;
  }, [locale]);

  async function start() {
    const id = ++generation.current;
    const active = () => id === generation.current;
    const done = () => {
      if (!active()) return;
      controls.current = null;
      setPhase("idle");
    };
    setPhase("waiting");
    setError("");
    const w = window as Window & {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const BrowserRecognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    try {
      if (BrowserRecognition) {
        const recognizer = new BrowserRecognition();
        recognizer.lang = locale + "-IN";
        recognizer.onresult = (event) => {
          const text = event.results[0]?.[0]?.transcript;
          if (active() && text) onTranscript(text);
        };
        recognizer.onerror = ({ error }) => {
          if (active()) setError(t(error === "not-allowed" ? "micDenied" : "speechError"));
          done();
        };
        recognizer.onend = done;
        controls.current = { stop: () => recognizer.stop(), cancel: () => recognizer.abort() };
        setPhase("recording");
        recognizer.start();
        return;
      }
      if (browserOnly) throw new Error();
      const status = await api<{ bhashini_configured: boolean; available_tasks?: string[] }>("/voice/status?language=" + locale);
      if (!active()) return;
      if (!status.bhashini_configured || (status.available_tasks && !status.available_tasks.includes("asr")) || !window.MediaRecorder || !navigator.mediaDevices) throw new Error();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((track) => track.stop());
      if (!active()) { release(); return; }
      controls.current = { stop: release, cancel: release };
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const stop = () => {
        if (recorder.state !== "inactive") {
          try {
            recorder.requestData?.();
          } catch {
            // Some browsers reject requestData right as stop triggers.
          }
          recorder.stop();
        }
      };
      const timer = window.setTimeout(stop, 60000);
      controls.current = { stop, cancel: () => { clearTimeout(timer); stop(); release(); } };
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => {
        clearTimeout(timer);
        release();
        if (active()) { setError(t("speechError")); done(); generation.current++; }
      };
      recorder.onstop = async () => {
        clearTimeout(timer);
        release();
        if (!active()) return;
        setPhase("waiting");
        try {
          const recording = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
          if (recording.size === 0) throw new Error();
          const wav = await speechWav(recording);
          if (!active()) return;
          const form = new FormData();
          form.set("audio", wav, "speech.wav");
          form.set("language", locale);
          const result = await api<{ transcript?: string }>("/voice/transcribe", form);
          if (!result.transcript) throw new Error();
          if (active()) onTranscript(result.transcript);
        } catch {
          if (active()) setError(t("speechError"));
        } finally { done(); }
      };
      recorder.start(200);
      setPhase("recording");
    } catch (cause) {
      if (active()) {
        controls.current?.cancel();
        setError(t(cause instanceof DOMException && cause.name === "NotAllowedError" ? "micDenied" : "speechError"));
        done();
      }
    }
  }

  return <div className="voice-inline-box">
    <button type="button" className="secondary" disabled={phase === "waiting"}
      onClick={() => phase === "recording" ? controls.current?.stop() : void start()}>
      {phase === "recording" ? <Square size={16} /> : <Mic size={16} />}
      {t(phase === "recording" ? "stopSpeak" : phase === "waiting" ? "voiceWaiting" : "dictate")}
    </button>
    {error && <small role="status">{error}</small>}
  </div>;
}

export function SpeechPlaybackButton({ text, locale, t, browserOnly = false }: {
  text: string;
  locale: string;
  t: Translate;
  browserOnly?: boolean;
}) {
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const playback = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const cancel = useRef<(() => void) | null>(null);
  const ttsAvailable = useRef(false);

  useEffect(() => {
    let active = true;
    if (!browserOnly) {
      api<{ bhashini_configured: boolean; available_tasks?: string[] }>("/voice/status?language=" + locale)
        .then((res) => {
          if (active) {
            ttsAvailable.current = Boolean(
              res.bhashini_configured && (!res.available_tasks || res.available_tasks.includes("tts")),
            );
          }
        })
        .catch(() => {
          if (active) ttsAvailable.current = false;
        });
    } else {
      ttsAvailable.current = false;
    }
    return () => {
      active = false;
    };
  }, [locale, browserOnly]);

  useEffect(() => {
    setPlaying(false);
    setPaused(false); setReady(false); playback.current = null;
    setError("");
    return () => {
      generation.current++;
      cancel.current?.();
      cancel.current = null;
    };
  }, [locale, text]);

  async function toggle() {
    const id = ++generation.current;
    const active = () => generation.current === id;
    const finish = () => {
      if (active()) { setPlaying(false); setReady(false); setPaused(false); playback.current = null; cancel.current = null; }
    };
    setError("");
    if (playing) { cancel.current?.(); finish(); return; }
    setPlaying(true);
    if (!browserOnly && ttsAvailable.current) {
      try {
        const res = await api<{ audio_base64?: string; mime?: string }>("/voice/synthesize", { text, language: locale });
        if (!active()) return;
        if (res.audio_base64) {
          const audio = new Audio(`data:${res.mime || "audio/wav"};base64,${res.audio_base64}`);
          cancel.current = () => audio.pause();
          audio.onended = finish;
          audio.onerror = () => { if (active()) setError(t("speechError")); finish(); };
          playback.current = audio;
          await audio.play();
          if (active()) setReady(true);
          return;
        }
      } catch { /* Use the device voice when the service is unavailable. */ }
    }
    if (!active()) return;
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = locale + "-IN";
      utterance.onend = finish;
      utterance.onerror = () => { if (active()) setError(t("speechError")); finish(); };
      cancel.current = () => window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
      setReady(true);
    } catch { setError(t("speechError")); finish(); }
  }

  return <span className="speech-play-wrap">
    <button type="button" className="textbtn" aria-pressed={playing} onClick={() => void toggle()}>
      {playing ? <Square size={16} /> : <Volume2 size={16} />}
      {t(playing ? "stopSpeak" : "listen")}
    </button>
    {playing && ready && <button type="button" className="textbtn" onClick={async () => {
      try {
        if (playback.current) {
          if (paused) await playback.current.play(); else playback.current.pause();
        } else if (paused) window.speechSynthesis.resume(); else window.speechSynthesis.pause();
        setPaused(!paused);
      } catch { setError(t("speechError")); }
    }}>{t(paused ? "resumeAudio" : "pauseAudio")}</button>}
    {error && <small role="status">{error}</small>}
  </span>;
}
