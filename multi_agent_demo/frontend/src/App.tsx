import { useCallback, useEffect, useRef, useState } from 'react';
import { Headset, Menu, Plus, X } from 'lucide-react';
import {
  checkBackendOnline,
  createSession,
  DEFAULT_APP_NAME,
  deleteSession,
  getSession,
  listSessions,
  runAgentSse,
} from './api/adkClient';
import { ChatPanel } from './components/ChatPanel';
import { Sidebar } from './components/Sidebar';
import type { AdkSession, ChatMessage } from './types/adk';
import {
  extractTextFromEvent,
  parseSessionEventsToMessages,
} from './utils/chat';

const DEFAULT_USER_ID = 'customer_web';

export function App() {
  const [online, setOnline] = useState<boolean | null>(null);
  const [sessions, setSessions] = useState<AdkSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const loadSessionDetail = useCallback(async (sid: string) => {
    const detail = await getSession(DEFAULT_USER_ID, sid, DEFAULT_APP_NAME);
    setMessages(parseSessionEventsToMessages(detail.events || []));
  }, []);

  const initialize = useCallback(async () => {
    setError(null);
    try {
      const isUp = await checkBackendOnline();
      setOnline(isUp);
      if (!isUp) {
        throw new Error('Unable to reach the assistant server.');
      }

      const existing = await listSessions(DEFAULT_USER_ID, DEFAULT_APP_NAME);
      const sorted = [...existing].sort(
        (a, b) => (b.lastUpdateTime || 0) - (a.lastUpdateTime || 0),
      );

      if (sorted.length > 0) {
        setSessions(sorted);
        setCurrentSessionId(sorted[0].id);
        await loadSessionDetail(sorted[0].id);
      } else {
        const created = await createSession(DEFAULT_USER_ID, DEFAULT_APP_NAME);
        setSessions([created]);
        setCurrentSessionId(created.id);
        setMessages([]);
      }
    } catch (err) {
      setOnline(false);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the support assistant.',
      );
    }
  }, [loadSessionDetail]);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const handleNewChat = async () => {
    if (isSending) return;
    setError(null);
    try {
      const created = await createSession(DEFAULT_USER_ID, DEFAULT_APP_NAME);
      setSessions((prev) => [created, ...prev]);
      setCurrentSessionId(created.id);
      setMessages([]);
      setMobileMenuOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start new chat.');
    }
  };

  const handleSelectSession = async (sid: string) => {
    if (isSending || sid === currentSessionId) return;
    setError(null);
    setCurrentSessionId(sid);
    setMobileMenuOpen(false);
    try {
      await loadSessionDetail(sid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversation.');
    }
  };

  const handleDeleteSession = async (sid: string) => {
    if (isSending) return;
    setError(null);
    try {
      await deleteSession(DEFAULT_USER_ID, sid, DEFAULT_APP_NAME);
      const remaining = sessions.filter((s) => s.id !== sid);
      if (remaining.length > 0) {
        setSessions(remaining);
        if (sid === currentSessionId) {
          setCurrentSessionId(remaining[0].id);
          await loadSessionDetail(remaining[0].id);
        }
      } else {
        const created = await createSession(DEFAULT_USER_ID, DEFAULT_APP_NAME);
        setSessions([created]);
        setCurrentSessionId(created.id);
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete conversation.');
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!text.trim() || isSending) return;
    setError(null);
    setMobileMenuOpen(false);

    let activeSessionId = currentSessionId;
    if (!activeSessionId) {
      try {
        const created = await createSession(DEFAULT_USER_ID, DEFAULT_APP_NAME);
        setSessions([created]);
        setCurrentSessionId(created.id);
        activeSessionId = created.id;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to start conversation.');
        return;
      }
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `user-${Date.now()}`,
        role: 'user',
        text,
        timestamp: Date.now(),
      },
    ]);
    setIsSending(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const textSegments: string[] = [];

    try {
      await runAgentSse(
        {
          appName: DEFAULT_APP_NAME,
          userId: DEFAULT_USER_ID,
          sessionId: activeSessionId,
          text,
        },
        (event) => {
          if (event.errorMessage) {
            throw new Error(event.errorMessage);
          }
          const partText = extractTextFromEvent(event).trim();
          if (partText && !event.partial) {
            textSegments.push(partText);
          }
        },
        controller.signal,
      );

      const replyText =
        textSegments.join('\n\n') ||
        'I processed your request, please let me know if you need anything else.';

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: replyText,
          timestamp: Date.now(),
        },
      ]);
      setOnline(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong.';
      setError(msg);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'error',
          text: msg,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Minimal Header */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800/80 bg-slate-900/90 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg border border-slate-800 p-1.5 text-slate-300 hover:bg-slate-800 lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>

          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/30">
            <Headset className="h-4 w-4" />
          </div>

          <div className="flex items-center gap-2.5">
            <h1 className="text-sm font-semibold tracking-tight text-white">
              Customer Support
            </h1>
            {online !== null && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800/90 px-2 py-0.5 text-[11px] text-slate-300">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    online ? 'bg-emerald-400' : 'bg-rose-400'
                  }`}
                />
                <span>{online ? 'Online' : 'Offline'}</span>
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isSending}
          onClick={() => void handleNewChat()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50 lg:hidden"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Chat</span>
        </button>
      </header>

      {/* Body */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div
          className={`${
            mobileMenuOpen
              ? 'absolute inset-y-0 left-0 z-30 w-72 shadow-2xl'
              : 'hidden'
          } lg:static lg:block lg:w-72 lg:shrink-0`}
        >
          <Sidebar
            sessions={sessions}
            currentSessionId={currentSessionId}
            isBusy={isSending}
            onNewChat={() => void handleNewChat()}
            onSelectSession={(sid) => void handleSelectSession(sid)}
            onDeleteSession={(sid) => void handleDeleteSession(sid)}
            onSelectExample={(prompt) => void handleSendMessage(prompt)}
          />
        </div>

        <ChatPanel
          messages={messages}
          isSending={isSending}
          error={error}
          onSend={(text) => void handleSendMessage(text)}
          onDismissError={() => setError(null)}
        />

        {mobileMenuOpen && (
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-20 bg-slate-950/60 lg:hidden"
          />
        )}
      </div>
    </div>
  );
}

export default App;
