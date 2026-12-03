"use client";

import { LoaderCircle, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { NewsItem } from "@/app/news-data";
import { Sheet } from "./Sheet";

type ChatMessage = { id: string; role: "assistant" | "user"; text: string };
type AiChatResponse = { answer?: string; error?: string };

/** Research chat about one signal via /api/ai. It has no access to orders. */
export function SignalChatSheet({ signal, onClose }: { signal: NewsItem; onClose: () => void }) {
  const idRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: `intro-${signal.id}`,
      role: "assistant",
      text: `Let's talk about ${signal.marketQuery}: ${signal.title}. Ask about earnings, the bull and bear cases, catalysts, risks, or what would invalidate this signal.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy]);

  const push = (role: ChatMessage["role"], text: string) => {
    idRef.current += 1;
    const message = { id: `${role}-${idRef.current}`, role, text };
    setMessages((list) => [...list, message]);
  };

  const send = async (question = input) => {
    const value = question.trim();
    if (!value || busy) return;
    push("user", value);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: value, signal }),
      });
      const payload = (await response.json().catch(() => ({}))) as AiChatResponse;
      if (!response.ok || !payload.answer) throw new Error(payload.error || "The model returned no content");
      push("assistant", payload.answer);
    } catch (error) {
      push(
        "assistant",
        `Signal AI is unavailable right now: ${error instanceof Error ? error.message : "unknown error"}`,
      );
    } finally {
      setBusy(false);
    }
  };

  const prompts = [
    signal.earnings ? "Interpret the latest earnings" : "What is the key catalyst?",
    "What is the biggest risk?",
    "What would invalidate the bull case?",
  ];

  return (
    <Sheet label={`Signal AI on ${signal.marketQuery}`} onClose={onClose} className="lb-sheet-chat">
      <header className="aichat-head">
        <div>
          <h2 className="aichat-title">Ask Signal AI</h2>
          <p className="aichat-sub">{signal.marketLabel}</p>
        </div>
        <button type="button" className="lb-icon-button" aria-label="Close Signal AI" onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </header>

      <div className="aichat-log" ref={listRef} aria-live="polite">
        {messages.map((message) => (
          <p className="aichat-message" data-role={message.role} key={message.id}>
            {message.text}
          </p>
        ))}
        {busy ? (
          <p className="aichat-message" data-role="assistant" data-thinking>
            <LoaderCircle className="spin" aria-hidden="true" /> Reading the signal
          </p>
        ) : null}
      </div>

      <div className="aichat-prompts">
        {prompts.map((prompt) => (
          <button type="button" key={prompt} className="aichat-prompt" disabled={busy} onClick={() => void send(prompt)}>
            {prompt}
          </button>
        ))}
      </div>

      <form
        className="aichat-composer"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={`Ask about ${signal.marketQuery}`}
          aria-label="Ask Signal AI"
        />
        <button type="submit" className="aichat-send" disabled={!input.trim() || busy} aria-label="Send">
          <Send aria-hidden="true" />
        </button>
      </form>
      <p className="aichat-note">Research only. This chat cannot place trades.</p>
    </Sheet>
  );
}
