import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  ArrowRightLeft,
  Bot,
  ChevronDown,
  ChevronRight,
  Loader2,
  Send,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';
import type { ChatMessage, ToolTraceItem } from '../types/adk';
import { getAgentStyle } from '../utils/agents';

interface ChatPanelProps {
  messages: ChatMessage[];
  isSending: boolean;
  activeAgent: string | null;
  error: string | null;
  onSend: (text: string) => void;
  onDismissError: () => void;
  onQuickPrompt: (text: string) => void;
}

function TraceBlock({ traces }: { traces: ToolTraceItem[] }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mb-2.5 rounded-lg border border-slate-800/90 bg-slate-950/70">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-1.5 text-left text-[11px] font-medium text-slate-400 hover:text-slate-200"
      >
        <span className="flex items-center gap-1.5">
          <Wrench className="h-3 w-3 text-indigo-400" />
          <span>
            Execution trace ({traces.length} {traces.length === 1 ? 'step' : 'steps'})
          </span>
        </span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5" />
        )}
      </button>

      {expanded && (
        <div className="space-y-1.5 border-t border-slate-800/80 px-3 py-2">
          {traces.map((trace) => (
            <div
              key={trace.id}
              className="rounded-md border border-slate-800/70 bg-slate-900/70 p-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono font-medium text-slate-200">
                  {trace.kind === 'transfer' ? (
                    <>
                      <ArrowRightLeft className="h-3 w-3 text-sky-400" />
                      <span>transfer → {trace.name}</span>
                    </>
                  ) : trace.kind === 'tool_call' ? (
                    <>
                      <Wrench className="h-3 w-3 text-amber-400" />
                      <span>call {trace.name}()</span>
                    </>
                  ) : (
                    <>
                      <Wrench className="h-3 w-3 text-emerald-400" />
                      <span>result {trace.name}</span>
                    </>
                  )}
                </span>
                <span className="text-[10px] text-slate-500">{trace.agent}</span>
              </div>

              {trace.payload && Object.keys(trace.payload).length > 0 && (
                <pre className="mt-1.5 overflow-x-auto rounded bg-slate-950/90 p-1.5 font-mono text-[10px] text-slate-300">
                  {JSON.stringify(trace.payload, null, 2)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChatPanel({
  messages,
  isSending,
  activeAgent,
  error,
  onSend,
  onDismissError,
  onQuickPrompt,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    onSend(trimmed);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const trimmed = input.trim();
      if (!trimmed || isSending) return;
      onSend(trimmed);
      setInput('');
    }
  };

  return (
    <main className="flex h-full min-w-0 flex-1 flex-col bg-slate-950">
      {/* Error Banner */}
      {error && (
        <div className="mx-4 mt-3 flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="text-rose-300 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/15 shadow-lg shadow-indigo-950/40">
              <Sparkles className="h-7 w-7 text-indigo-400" />
            </div>
            <h2 className="text-xl font-semibold text-slate-100">
              Customer Support Multi-Agent Assistant
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-400">
              Powered by Google ADK & Gemini. Ask about orders, shipping deliveries,
              create technical support tickets, or check return policies — state and
              delegations update live in the inspector.
            </p>

            <div className="mt-6 grid w-full gap-2.5 sm:grid-cols-2">
              {[
                {
                  label: 'Identify as Alex (C101)',
                  text: 'My customer ID is C101. My name is Alex.',
                },
                {
                  label: 'Track Order #101',
                  text: 'Can you track my order 101?',
                },
                {
                  label: 'Report Laptop Issue & Ticket',
                  text: 'The laptop from order 101 is not turning on. Please create a support ticket.',
                },
                {
                  label: 'Multi-Agent Policy + Order',
                  text: 'Check order 101 status and tell me your return policy.',
                },
              ].map((card) => (
                <button
                  key={card.label}
                  type="button"
                  disabled={isSending}
                  onClick={() => onQuickPrompt(card.text)}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 text-left transition hover:border-indigo-500/40 hover:bg-slate-900"
                >
                  <div className="text-xs font-semibold text-indigo-300">
                    {card.label}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">"{card.text}"</div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const style = getAgentStyle(msg.author);

              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900">
                      <Bot className="h-4 w-4 text-indigo-400" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/40'
                        : msg.role === 'error'
                          ? 'border border-rose-500/40 bg-rose-950/40 text-rose-200'
                          : 'border border-slate-800 bg-slate-900/80 text-slate-200'
                    }`}
                  >
                    {!isUser && msg.role !== 'error' && (
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${style.badgeClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${style.dotClass}`} />
                          {style.label}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    )}

                    {msg.traces && msg.traces.length > 0 && (
                      <TraceBlock traces={msg.traces} />
                    )}

                    {isUser ? (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">
                        {msg.text}
                      </p>
                    ) : (
                      <div className="markdown-body text-sm leading-relaxed text-slate-200">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.text}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start gap-3">
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs text-slate-400">
                  <span className="font-medium text-slate-200">
                    {getAgentStyle(activeAgent || 'coordinator_agent').label}
                  </span>{' '}
                  is reasoning and invoking tools...
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-800/80 bg-slate-900/40 px-4 py-3 sm:px-6"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2.5 rounded-2xl border border-slate-800 bg-slate-900 p-2 focus-within:border-indigo-500/60">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about an order (e.g. 101), report an issue, or ask store FAQ..."
            className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
        <div className="mx-auto mt-1.5 flex max-w-3xl items-center justify-between px-1 text-[11px] text-slate-500">
          <span>Press Enter to send, Shift+Enter for new line</span>
          <span>Session state & tickets refresh automatically</span>
        </div>
      </form>
    </main>
  );
}
