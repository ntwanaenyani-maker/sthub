import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, X, Send, Trash2, ShieldCheck, Loader2 } from 'lucide-react';
import type { RoleKey } from '../types/steamhub';
import { ROLE_LABELS } from '../utils/rbac';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  blocked?: boolean;
}

interface PolicyMeta {
  role: RoleKey;
  label: string;
  scopeSummary: string;
  starterPrompts: string[];
}

interface SteamHubAssistantProps {
  effectiveRole: RoleKey;
  displayName: string;
}

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export const SteamHubAssistant: React.FC<SteamHubAssistantProps> = ({
  effectiveRole,
  displayName,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [policy, setPolicy] = useState<PolicyMeta | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset conversation & load role-appropriate starter prompts when role changes
  useEffect(() => {
    let cancelled = false;
    setMessages([]);
    setError(null);
    fetch(`/api/assistant/policy?role=${encodeURIComponent(effectiveRole)}`, {
      credentials: 'same-origin',
    })
      .then(async (resp) => {
        if (!resp.ok || cancelled) return;
        const data = (await resp.json()) as PolicyMeta;
        if (!cancelled) setPolicy(data);
      })
      .catch(() => {
        // Silent fallback if offline
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveRole]);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, busy, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || busy) return;
    setError(null);
    setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setBusy(true);

    try {
      const resp = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          message: text,
          role: effectiveRole,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setError(data.error || 'Could not get a reply right now.');
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: String(data.reply || ''),
          blocked: Boolean(data.blocked),
        },
      ]);
    } catch {
      setError('Unable to reach the SteamHub assistant. Check your connection.');
    } finally {
      setBusy(false);
    }
  };

  const activeLabel = policy?.label || ROLE_LABELS[effectiveRole];

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open SteamHub Assistant"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-3 text-sm font-semibold shadow-lg transition-colors cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Ask SteamHub</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="SteamHub Assistant"
          className="fixed bottom-4 right-4 z-50 isolate w-[calc(100vw-2rem)] max-w-sm h-[520px] max-h-[calc(100vh-5rem)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#131C31]">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#3B5BDB] dark:text-[#7BA0FF] shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  SteamHub Assistant
                </h2>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                Scoped to {activeLabel} access
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => { setMessages([]); setError(null); }}
                  aria-label="Clear chat"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close SteamHub Assistant"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages area */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 pb-4 space-y-3 bg-white dark:bg-[#0F172A]">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-xl bg-slate-100 dark:bg-[#131C31] px-3.5 py-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  Hi {displayName.split(' ')[0] || 'there'}. I can answer questions about{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {policy?.scopeSummary || 'the features available to your role.'}
                  </span>
                </div>

                {policy && policy.starterPrompts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Suggested questions
                    </div>
                    {policy.starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:border-[#3B5BDB]/60 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#3B5BDB] text-white'
                      : m.blocked
                      ? 'border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                      : 'bg-slate-100 dark:bg-[#131C31] text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {m.role === 'assistant' ? renderFormattedText(m.text) : m.text}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Thinking…
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-800 dark:text-red-300"
              >
                {error}
              </div>
            )}
          </div>

          {/* Input bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-[#0F172A]"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1200}
              placeholder={`Ask about ${activeLabel} features…`}
              aria-label="Ask SteamHub Assistant"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send question"
              className="inline-flex items-center justify-center rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] disabled:opacity-50 text-white p-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}
    </>
  );
};
