import { MessageSquare, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { AdkSession } from '../types/adk';
import { EXAMPLE_PROMPTS } from '../utils/chat';

interface SidebarProps {
  sessions: AdkSession[];
  currentSessionId: string;
  isBusy: boolean;
  onNewChat: () => void;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onSelectExample: (prompt: string) => void;
}

export function Sidebar({
  sessions,
  currentSessionId,
  isBusy,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onSelectExample,
}: SidebarProps) {
  return (
    <aside className="flex h-full flex-col border-r border-slate-800/80 bg-slate-900/60 p-4">
      <button
        type="button"
        disabled={isBusy}
        onClick={onNewChat}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
      >
        <Plus className="h-4 w-4" />
        <span>New Conversation</span>
      </button>

      {/* Conversations */}
      <div className="mt-5">
        <h2 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Conversations
        </h2>
        <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
          {sessions.map((session, index) => {
            const active = session.id === currentSessionId;
            return (
              <div
                key={session.id}
                className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition ${
                  active
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectSession(session.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                  <span className="truncate">
                    Chat {sessions.length - index}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onDeleteSession(session.id)}
                  title="Delete conversation"
                  className="rounded p-1 text-slate-500 opacity-0 transition hover:text-rose-400 group-hover:opacity-100"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Examples */}
      <div className="mt-6 flex min-h-0 flex-1 flex-col">
        <div className="mb-2.5 flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span>Try Asking</span>
        </div>

        <div className="space-y-2 overflow-y-auto pr-1">
          {EXAMPLE_PROMPTS.map((item) => (
            <button
              key={item.title}
              type="button"
              disabled={isBusy}
              onClick={() => onSelectExample(item.prompt)}
              className="w-full rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5 text-left transition hover:border-indigo-500/40 hover:bg-slate-800/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="text-xs font-medium text-slate-200">
                {item.title}
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                "{item.prompt}"
              </p>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
