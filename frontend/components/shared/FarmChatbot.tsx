"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Bot,
  Droplets,
  ExternalLink,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Sprout,
  Thermometer,
  X,
} from "lucide-react";
import { api, type Farm } from "../../app/types";
import type { Translate } from "../../app/panels";
import { SpeechPlaybackButton, VoiceRecorder } from "./VoiceRecorder";

export interface DerivedMetrics {
  farm_name?: string;
  district?: string;
  area?: number;
  unit?: string;
  irrigation_method?: string;
  efficiency?: number;
  crop?: string;
  stage?: string;
  days_after_sowing?: number;
  kc?: number;
  forecast_date?: string;
  temp_max_c?: number;
  forecast_rain_mm?: number;
  et0_mm?: number;
  rain_total_7d_mm?: number;
  litres?: number;
  deficit_mm?: number;
  soil_measured?: string;
  [key: string]: unknown;
}

export interface AskResponse {
  answer: string;
  source: string;
  intent: string;
  trace?: string[];
  nodes?: string[];
  uncertainty?: string;
  evidence?: { kind: string; detail: string; url?: string }[];
  provider?: string;
  answer_provider?: string;
  nlp?: {
    primary_topic?: string;
    topics?: string[];
    matched_keywords?: string[];
    target_crop?: string | null;
    area?: number | null;
    unit?: string;
    rain_mm?: number | null;
    timeframe?: string;
  };
  derived?: DerivedMetrics;
  suggestions?: string[];
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  response?: AskResponse;
}

function sourceDisplay(source: string, t: Translate) {
  if (!source) return null;
  if (source.startsWith("https://") || source.startsWith("http://")) {
    try {
      return { href: source, label: new URL(source).hostname.replace(/^www\./, "") };
    } catch {
      return { href: source, label: source };
    }
  }
  return { href: "", label: source === "farm" ? t("profile") : source };
}

export function FarmChatbot({
  farms,
  selectedFarmId,
  onSelectFarm,
  locale,
  t,
  mode = "drawer",
}: {
  farms: Farm[];
  selectedFarmId?: number;
  onSelectFarm?: (id: number) => void;
  locale: string;
  t: Translate;
  mode?: "drawer" | "inline";
}) {
  const [open, setOpen] = useState(false);
  const [localFarmId, setLocalFarmId] = useState(selectedFarmId || farms[0]?.id || 0);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const inputId = useId();

  useEffect(() => {
    if (selectedFarmId && farms.some((f) => f.id === selectedFarmId)) {
      setLocalFarmId(selectedFarmId);
    } else if (farms.length && !farms.some((f) => f.id === localFarmId)) {
      setLocalFarmId(farms[0].id);
    }
  }, [selectedFarmId, farms, localFarmId]);

  const activeFarm = farms.find((f) => f.id === localFarmId) || farms[0];

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, sending, open]);

  useEffect(() => {
    if (mode !== "drawer" || !open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, open]);

  const latestSuggestions =
    [...messages].reverse().find((m) => m.response?.suggestions?.length)?.response?.suggestions || [
      t("promptWater"),
      t("promptSummary"),
      t("promptSoilWeather"),
      t("promptReviewAlerts"),
    ];

  async function sendQuestion(rawText: string) {
    const clean = rawText.trim();
    if (!clean || clean.length < 2 || !activeFarm || sending) return;
    setError("");
    const userMsg: ChatMessage = {
      id: "u-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      role: "user",
      text: clean,
    };
    const historyPayload = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");
    setSending(true);

    try {
      const res = await api<AskResponse>(`/farms/${activeFarm.id}/ask`, {
        question: clean,
        locale,
        history: historyPayload,
      });
      const replyText = res.answer || t("refer");
      setMessages((prev) => [
        ...prev,
        {
          id: "a-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
          role: "assistant",
          text: replyText,
          response: res,
        },
      ]);
    } catch (e) {
      setError((e as Error).message || t("refer"));
    } finally {
      setSending(false);
    }
  }

  if (!activeFarm) return null;

  const conversationBody = (
    <>
      <div className="km-chat-prompts" role="group" aria-label={t("chatbotSubtitle")}>
        {latestSuggestions.slice(0, 4).map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="km-chat-chip"
            disabled={sending}
            onClick={() => void sendQuestion(prompt)}
          >
            <Sparkles size={13} />
            <span>{prompt}</span>
          </button>
        ))}
      </div>

      <div className="km-chat-feed" ref={listRef} aria-live="polite">
        {!messages.length ? (
          <div className="km-chat-welcome">
            <span className="km-chat-welcome-icon">
              <Bot size={20} />
            </span>
            <div>
              <b>{activeFarm.name}</b>
              <p>{t("chatWelcome")}</p>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const res = msg.response;
            const src = res ? sourceDisplay(res.source, t) : null;
            const d = res?.derived;
            return (
              <article key={msg.id} className={`km-chat-msg is-${msg.role}`}>
                <div className="km-chat-bubble">
                  <p>{msg.text}</p>

                  {msg.role === "assistant" && res && (
                    <div className="km-chat-meta">
                      <div className="km-chat-pills">
                        <span className="km-nlp-pill">{res.intent}</span>
                        {res.answer_provider && res.answer_provider !== "deterministic" && (
                          <span className="km-nlp-pill is-provider">{res.answer_provider}</span>
                        )}
                        {typeof d?.litres === "number" && (
                          <span className="km-derived-pill">
                            <Droplets size={12} /> {d.litres.toLocaleString()} L
                          </span>
                        )}
                        {typeof d?.temp_max_c === "number" && (
                          <span className="km-derived-pill">
                            <Thermometer size={12} /> {d.temp_max_c}°C
                          </span>
                        )}
                        {d?.stage && (
                          <span className="km-derived-pill">
                            <Sprout size={12} /> {String(d.stage)} · {d.days_after_sowing}d
                          </span>
                        )}
                      </div>

                      <div className="km-chat-actions-row">
                        {src &&
                          (src.href ? (
                            <a href={src.href} target="_blank" rel="noreferrer" className="km-chat-source">
                              {src.label} <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span className="km-chat-source">{src.label}</span>
                          ))}
                        {res.uncertainty && (
                          <span className="km-chat-source">
                            <ShieldCheck size={12} /> {t("uncertaintyLabel")}: {res.uncertainty}
                          </span>
                        )}
                        <SpeechPlaybackButton text={msg.text} locale={locale} t={t} />
                      </div>

                      {Boolean(res.evidence?.length || res.nlp?.matched_keywords?.length) && (
                        <details className="km-chat-details">
                          <summary>{t("nlpEvidence")}</summary>
                          <ul>
                            {res.nlp?.matched_keywords?.length ? (
                              <li>NLP: {res.nlp.matched_keywords.join(", ")}</li>
                            ) : null}
                            {res.evidence?.slice(0, 3).map((ev, idx) => (
                              <li key={idx}>
                                <b>{ev.kind}:</b> {ev.detail}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}

        {sending && (
          <div className="km-chat-msg is-assistant">
            <div className="km-chat-bubble is-typing" role="status" aria-label={t("thinking")}>
              <span className="km-typing-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <small>{t("thinking")}</small>
            </div>
          </div>
        )}
      </div>

      {error && <small className="km-chat-error">{error}</small>}
    </>
  );

  if (mode === "inline") {
    return (
      <section className="km-inline-chat">
        <div className="km-inline-chat-head">
          <h2>{t("ask")}</h2>
          {messages.length > 0 && (
            <button
              type="button"
              className="secondary km-chat-clear"
              onClick={() => setMessages([])}
            >
              <RotateCcw size={14} /> {t("clearChat")}
            </button>
          )}
        </div>
        {conversationBody}
        <form
          className="km-chat-composer"
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(question);
          }}
        >
          <label>
            {t("question")}
            <input
              required
              value={question}
              minLength={2}
              maxLength={500}
              placeholder={t("chatPlaceholder")}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>
          <div className="km-chat-composer-bar">
            <VoiceRecorder locale={locale} t={t} onTranscript={setQuestion} />
            <button type="submit" disabled={sending || question.trim().length < 2}>
              <Send size={15} /> {t("askGo")}
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <div className="km-chatbot-root">
      {open && (
        <section
          role="dialog"
          aria-label={t("chatbotTitle")}
          className="km-chat-drawer"
        >
          <header className="km-chat-header">
            <div className="km-chat-title-group">
              <span className="km-chat-avatar" aria-hidden="true">
                <Bot size={18} />
              </span>
              <div>
                <strong>{t("chatbotTitle")}</strong>
                <small>{t("chatbotSubtitle")}</small>
              </div>
            </div>
            <div className="km-chat-header-controls">
              {messages.length > 0 && (
                <button
                  type="button"
                  className="secondary km-chat-icon-btn"
                  aria-label={t("clearChat")}
                  title={t("clearChat")}
                  onClick={() => setMessages([])}
                >
                  <RotateCcw size={15} />
                </button>
              )}
              <button
                type="button"
                className="secondary km-chat-icon-btn"
                aria-label={t("closeChat")}
                title={t("closeChat")}
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
          </header>

          {farms.length > 1 && (
            <div className="km-chat-farm-bar">
              <label htmlFor={inputId + "-farm"}>{t("myFarm")}</label>
              <select
                id={inputId + "-farm"}
                value={activeFarm.id}
                onChange={(e) => {
                  const nextId = Number(e.target.value);
                  setLocalFarmId(nextId);
                  onSelectFarm?.(nextId);
                }}
              >
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} · {f.district}
                  </option>
                ))}
              </select>
            </div>
          )}

          {conversationBody}

          <form
            className="km-chat-composer is-drawer"
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(question);
            }}
          >
            <input
              id={inputId}
              type="text"
              aria-label={t("question")}
              placeholder={t("chatPlaceholder")}
              value={question}
              minLength={2}
              maxLength={500}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <div className="km-chat-composer-bar">
              <VoiceRecorder locale={locale} t={t} onTranscript={setQuestion} />
              <button type="submit" disabled={sending || question.trim().length < 2}>
                <Send size={15} /> {t("askGo")}
              </button>
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`km-chat-launcher ${open ? "is-open" : ""}`}
        aria-label={open ? t("closeChat") : t("openChat")}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X size={20} /> : <MessageSquare size={20} />}
        <span>{t("chatbotTitle")}</span>
      </button>
    </div>
  );
}
