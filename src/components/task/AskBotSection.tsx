"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Send,
  Copy,
  Trash2,
  Loader2,
  Sparkles,
  User,
  FileText,
  Database,
  GraduationCap,
} from "lucide-react";
import { toast as sonnerToast } from "sonner";
import AdminUnlock from "@/components/admin/AdminUnlock";
import type { PortfolioKey } from "@/lib/career/portfolios";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  sourcesUsed?: string[];
  missingFact?: string | null;
}

interface AskBotSectionProps {
  jobDescription: string;
  generatedCv?: unknown;
  portfolio: PortfolioKey;
}

const QUICK_QUESTIONS = [
  "Summarize my portfolio & CV strengths",
  "Why do you want to work here?",
  "Tell me about yourself",
  "Which of my projects best match this job?",
  "What are my top technical skills?",
];

const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi Ola! I can read your CV, your live Landing Page, your Training notes, and the skills you've marked “have” in Career. I treat your goals as plans, not experience. Ask me anything about your background or paste a job question and I'll draft an answer for you.",
  timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
};

export default function AskBotSection({ jobDescription, generatedCv, portfolio }: AskBotSectionProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const threadRef = useRef<HTMLDivElement | null>(null);

  const hasJd = jobDescription.trim().length > 0;
  const hasSessionCv = Boolean(generatedCv);

  useEffect(() => {
    // Scroll the chat box only; scrollIntoView would drag the whole page down here on load.
    const thread = threadRef.current;
    thread?.scrollTo({ top: thread.scrollHeight, behavior: "smooth" });
  }, [messages.length, loading]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const nowLabel = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: nowLabel,
    };

    const historyForApi = messages
      .filter((m) => m.id !== "welcome")
      .map((m) => ({ role: m.role, content: m.content }));

    // After a failure, put the question back in the box so it can be sent again.
    const restoreQuestion = () => {
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
      setInput((current) => current || trimmed);
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/speed/ask-bot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          jobDescription,
          generatedCv,
          portfolio,
          history: historyForApi,
        }),
      });

      if (res.status === 401) {
        setNeedsLogin(true);
        restoreQuestion();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to get response");
      }

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: data.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        sourcesUsed: Array.isArray(data.sourcesUsed) ? data.sourcesUsed : [],
        missingFact: data.missingFact,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Ask Bot request failed";
      sonnerToast.error(msg);
      restoreQuestion();
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendQuestion(input);
    }
  };

  const copyAnswer = (text: string) => {
    navigator.clipboard.writeText(text);
    sonnerToast.success("Copied answer to clipboard!");
  };

  return (
    <section className="mt-8 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0 relative">
            <Bot size={20} />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-zinc-950 absolute -top-0.5 -right-0.5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-white">Ask Bot</h3>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-indigo-500/10 text-indigo-300 border-indigo-500/30 flex items-center gap-1">
                <Database size={10} />
                Landing Page + CV
              </span>
              {hasSessionCv && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-sky-500/10 text-sky-300 border-sky-500/30">
                  Session CV Ready
                </span>
              )}
              {hasJd && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-emerald-500/10 text-emerald-300 border-emerald-500/30 flex items-center gap-1">
                  <FileText size={10} />
                  JD Attached
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400">
              Answers from your CV, live Landing Page, confirmed Career skills, and the Job Description.
            </p>
          </div>
        </div>

        {messages.length > 1 && (
          <button
            type="button"
            onClick={() => setMessages([INITIAL_WELCOME_MESSAGE])}
            className="self-start sm:self-center px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 transition-colors"
          >
            <Trash2 size={13} />
            <span>Reset Chat</span>
          </button>
        )}
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => sendQuestion(q)}
            className="px-3 py-1.5 rounded-xl bg-zinc-950/80 hover:bg-zinc-800 border border-zinc-800 hover:border-indigo-500/40 text-xs text-zinc-300 hover:text-white flex items-center gap-1.5 transition-all disabled:opacity-50"
          >
            <Sparkles size={12} className="text-indigo-400 shrink-0" />
            <span>{q}</span>
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div ref={threadRef} className="h-80 sm:h-96 overflow-y-auto space-y-3.5 p-3 sm:p-4 rounded-xl bg-zinc-950/85 border border-zinc-800/80">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-3 ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            {msg.role === "assistant" && (
              <div className="w-7 h-7 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0 mt-0.5">
                <Bot size={14} />
              </div>
            )}

            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-indigo-600 text-white"
                  : "bg-zinc-900 border border-zinc-800 text-zinc-200"
              }`}
            >
              <div className="whitespace-pre-wrap">{msg.content}</div>

              {msg.missingFact && (
                <a
                  href="/admin/training"
                  target="_blank"
                  className="mt-3 flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 hover:bg-amber-500/20 transition-colors"
                >
                  <GraduationCap size={14} className="shrink-0 mt-0.5" />
                  <span>I don&apos;t know this yet: {msg.missingFact} Added to Training, click to answer.</span>
                </a>
              )}

              <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={msg.role === "user" ? "text-indigo-200" : "text-zinc-500"}>
                    {msg.timestamp}
                  </span>
                  {msg.sourcesUsed && msg.sourcesUsed.length > 0 && (
                    <span className="text-zinc-500">
                      • Sources: {msg.sourcesUsed.join(", ")}
                    </span>
                  )}
                </div>

                {msg.role === "assistant" && msg.id !== "welcome" && (
                  <button
                    type="button"
                    onClick={() => copyAnswer(msg.content)}
                    className="text-zinc-400 hover:text-white flex items-center gap-1 transition-colors"
                  >
                    <Copy size={11} />
                    <span>Copy</span>
                  </button>
                )}
              </div>
            </div>

            {msg.role === "user" && (
              <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 shrink-0 mt-0.5">
                <User size={14} />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2.5 text-xs text-zinc-400 py-1">
            <Loader2 size={14} className="animate-spin text-indigo-400" />
            <span>Reading your landing page &amp; CV to reply...</span>
          </div>
        )}
      </div>

      {needsLogin && (
        <AdminUnlock
          message="Enter your admin passcode to use Ask Bot, then send your question again."
          onUnlocked={() => setNeedsLogin(false)}
        />
      )}

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Chat with your bot using your Landing Page & CV data (Enter to send, Shift+Enter for new line)..."
          className="flex-1 px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors shrink-0 shadow-lg shadow-indigo-950/30"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          <span>Send</span>
        </button>
      </form>
    </section>
  );
}
