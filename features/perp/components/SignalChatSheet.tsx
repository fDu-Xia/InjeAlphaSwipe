"use client";

import type { NewsItem } from "@/app/news-data";
import { AiChatSheet } from "./AiChatSheet";

/** Signal AI on one Perp signal. */
export function SignalChatSheet({ signal, onClose }: { signal: NewsItem; onClose: () => void }) {
  return (
    <AiChatSheet
      topicId={signal.id}
      subject={signal.marketQuery}
      subtitle={signal.marketLabel}
      intro={`Let's talk about ${signal.marketQuery}: ${signal.title}. Ask about earnings, the bull and bear cases, catalysts, risks, or what would invalidate this signal.`}
      prompts={[
        signal.earnings ? "Interpret the latest earnings" : "What is the key catalyst?",
        "What is the biggest risk?",
        "What would invalidate the bull case?",
      ]}
      request={{ signal }}
      onClose={onClose}
    />
  );
}
