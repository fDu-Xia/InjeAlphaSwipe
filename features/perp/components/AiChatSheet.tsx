"use client";

import { LoaderCircle, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ChatMarkdown } from "./ChatMarkdown";
import { Sheet } from "./Sheet";

type ChatMessage = { id: string; role: "assistant" | "user"; text: string };
type AiChatResponse = { answer?: string; error?: string };

export type AiChatProps = {
  /** Stable id for the intro message. */
  topicId: string;
  /** Short subject for the sheet label and placeholder, e.g. "BTC". */
  subject: string;
  subtitle: string;
  intro: string;
  prompts: string[];
  /** Extra JSON fields sent with each question; the server resolves the card from them. */
  request: Record<string, unknown>;
  onClose: () => void;
};

/** Research chat about one card via /api/ai. It has no access to orders. */
export function AiChatSheet({ topicId, subject, subtitle, intro, prompts, request, onClose }: AiChatProps) {
  const idRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: `intro-${topicId}`,
      role: "assistant",
      text: intro,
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
        body: JSON.stringify({ ...request, question: value }),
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

  return (
    <Sheet label={`Signal AI on ${subject}`} onClose={onClose} className="lb-sheet-chat">
      <header className="aichat-head">
        <div>
          <h2 className="aichat-title">Ask Signal AI</h2>
          <p className="aichat-sub">{subtitle}</p>
        </div>
        <button type="button" className="lb-icon-button" aria-label="Close Signal AI" onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </header>

      <div className="aichat-log" ref={listRef} aria-live="polite">
        {messages.map((message) => (
          <div className="aichat-message" data-role={message.role} key={message.id}>
            {message.role === "assistant" ? <ChatMarkdown text={message.text} /> : message.text}
          </div>
        ))}
        {busy ? (
          <p className="aichat-message" data-role="assistant" data-thinking>
            <LoaderCircle className="spin" aria-hidden="true" /> Thinking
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
          placeholder={`Ask about ${subject}`}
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
