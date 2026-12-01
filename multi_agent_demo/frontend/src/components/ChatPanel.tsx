import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Headset,
  Loader2,
  Send,
  User,
} from 'lucide-react';
import type { ChatMessage } from '../types/adk';
import { EXAMPLE_PROMPTS } from '../utils/chat';

interface ChatPanelProps {
  messages: ChatMessage[];
  isSending: boolean;
  error: string | null;
  onSend: (text: string) => void;
  onDismissError: () => void;
}

export function ChatPanel({
  messages,
  isSending,
  error,
  onSend,
  onDismissError,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const submitMessage = () => {
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    onSend(trimmed);
    setInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  return (
    <main className="flex h-full min-w-0 flex-1 flex-col bg-slate-950">
      {error && (
        <div className="mx-auto mt-3 flex w-full max-w-3xl items-start justify-between gap-3 px-4">
          <div className="flex flex-1 items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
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
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/15 shadow-lg shadow-indigo-950/40">
              <Headset className="h-7 w-7 text-indigo-400" />
            </div>
            <h2 className="text-xl font-semibold text-slate-100">
              How can I help you today?
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
              Ask about your orders, delivery updates, returns, store hours, or
              report a product issue to open a support ticket.
            </p>

            <div className="mt-6 grid w-full gap-2.5 sm:grid-cols-2">
              {EXAMPLE_PROMPTS.slice(0, 4).map((card) => (
                <button
                  key={card.title}
                  type="button"
                  disabled={isSending}
                  onClick={() => onSend(card.prompt)}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 text-left transition hover:border-indigo-500/40 hover:bg-slate-900"
                >
                  <div className="text-xs font-semibold text-indigo-300">
                    {card.title}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    "{card.prompt}"
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-700/80 bg-slate-900">
                      <Headset className="h-4 w-4 text-indigo-400" />
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/40'
                        : msg.role === 'error'
                          ? 'border border-rose-500/40 bg-rose-950/40 text-rose-200'
                          : 'border border-slate-800/90 bg-slate-900/80 text-slate-200'
                    }`}
                  >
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

                    <div
                      className={`mt-1.5 text-[10px] ${
                        isUser ? 'text-right text-indigo-200/80' : 'text-slate-500'
                      }`}
                    >
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>

                  {isUser && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-700/80 bg-slate-900">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                </div>
                <div className="rounded-2xl border border-slate-800/90 bg-slate-900/70 px-4 py-2.5 text-xs text-slate-400">
                  Typing...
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
        className="border-t border-slate-800/80 bg-slate-900/40 px-4 py-3.5 sm:px-6"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2.5 rounded-2xl border border-slate-800 bg-slate-900 p-2 focus-within:border-indigo-500/60">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Write a message..."
            className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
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
      </form>
    </main>
  );
}
