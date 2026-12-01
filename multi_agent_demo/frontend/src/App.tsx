import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Database,
  PanelLeft,
  PanelRight,
  Plus,
  Settings,
  Trash2,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  createSession,
  DEFAULT_APP_NAME,
  deleteSession,
  fetchAppInfo,
  fetchBackendHealth,
  fetchDbOverview,
  getSession,
  listSessions,
  runAgentSse,
} from './api/adkClient';
import { AgentSidebar } from './components/AgentSidebar';
import { ChatPanel } from './components/ChatPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { SettingsModal } from './components/SettingsModal';
import type {
  AdkSession,
  AppInfo,
  BackendHealth,
  ChatMessage,
  DbOverview,
  ToolTraceItem,
} from './types/adk';
import {
  extractTextFromEvent,
  extractTracesFromEvent,
  parseSessionEventsToMessages,
} from './utils/agents';

export function App() {
  const [userId, setUserId] = useState('alex_c101');
  const [userInput, setUserInput] = useState('alex_c101');

  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);

  const [sessions, setSessions] = useState<AdkSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>('');
  const [sessionState, setSessionState] = useState<Record<string, unknown>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [dbOverview, setDbOverview] = useState<DbOverview | null>(null);
  const [dbSupported, setDbSupported] = useState(true);
  const [isRefreshingDb, setIsRefreshingDb] = useState(false);

  const [isSending, setIsSending] = useState(false);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showLeftMobile, setShowLeftMobile] = useState(false);
  const [showRightMobile, setShowRightMobile] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const refreshDb = useCallback(async () => {
    setIsRefreshingDb(true);
    const res = await fetchDbOverview();
    setDbSupported(res.supported);
    if (res.data) {
      setDbOverview(res.data);
    }
    setIsRefreshingDb(false);
  }, []);

  const loadSessionDetail = useCallback(
    async (uid: string, sid: string) => {
      const detail = await getSession(uid, sid, DEFAULT_APP_NAME);
      setSessionState(detail.state || {});
      setMessages(parseSessionEventsToMessages(detail.events || []));
    },
    [],
  );

  const initializeWorkspace = useCallback(
    async (targetUserId: string) => {
      setError(null);
      try {
        const [healthRes, infoRes] = await Promise.all([
          fetchBackendHealth(),
          fetchAppInfo(DEFAULT_APP_NAME).catch(() => null),
        ]);
        setHealth(healthRes);
        if (infoRes) setAppInfo(infoRes);

        const existing = await listSessions(targetUserId, DEFAULT_APP_NAME);
        const sorted = [...existing].sort(
          (a, b) => (b.lastUpdateTime || 0) - (a.lastUpdateTime || 0),
        );

        if (sorted.length > 0) {
          setSessions(sorted);
          setCurrentSessionId(sorted[0].id);
          await loadSessionDetail(targetUserId, sorted[0].id);
        } else {
          const created = await createSession(targetUserId, DEFAULT_APP_NAME);
          setSessions([created]);
          setCurrentSessionId(created.id);
          setSessionState(created.state || {});
          setMessages([]);
        }

        await refreshDb();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach ADK backend.';
        setHealth({ connected: false, mode: 'adk-web', app: DEFAULT_APP_NAME });
        setError(
          `Backend connection error: ${msg}. Start server.py on port 8080 or configure the backend URL in Settings.`,
        );
      }
    },
    [loadSessionDetail, refreshDb],
  );

  useEffect(() => {
    void initializeWorkspace(userId);
  }, [initializeWorkspace, userId]);

  const handleNewSession = async () => {
    if (isSending) return;
    setError(null);
    try {
      const created = await createSession(userId, DEFAULT_APP_NAME);
      setSessions((prev) => [created, ...prev]);
      setCurrentSessionId(created.id);
      setSessionState(created.state || {});
      setMessages([]);
      setActiveAgent(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create session');
    }
  };

  const handleSwitchSession = async (sid: string) => {
    if (isSending || !sid) return;
    setError(null);
    setCurrentSessionId(sid);
    try {
      await loadSessionDetail(userId, sid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session');
    }
  };

  const handleDeleteCurrentSession = async () => {
    if (isSending || !currentSessionId) return;
    try {
      await deleteSession(userId, currentSessionId, DEFAULT_APP_NAME);
      const remaining = sessions.filter((s) => s.id !== currentSessionId);
      if (remaining.length > 0) {
        setSessions(remaining);
        setCurrentSessionId(remaining[0].id);
        await loadSessionDetail(userId, remaining[0].id);
      } else {
        const created = await createSession(userId, DEFAULT_APP_NAME);
        setSessions([created]);
        setCurrentSessionId(created.id);
        setSessionState(created.state || {});
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete session');
    }
  };

  const handleApplyUser = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = userInput.trim();
    if (!cleaned || cleaned === userId || isSending) return;
    setUserId(cleaned);
  };

  const handleSendMessage = async (text: string) => {
    if (!text.trim() || isSending) return;
    setError(null);

    let activeSessionId = currentSessionId;
    if (!activeSessionId) {
      try {
        const created = await createSession(userId, DEFAULT_APP_NAME);
        setSessions([created]);
        setCurrentSessionId(created.id);
        activeSessionId = created.id;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to create session');
        return;
      }
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);
    setActiveAgent('coordinator_agent');
    setShowLeftMobile(false);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const collectedTraces: ToolTraceItem[] = [];
    const textSegments: string[] = [];
    let finalAuthor = 'coordinator_agent';

    try {
      await runAgentSse(
        {
          appName: DEFAULT_APP_NAME,
          userId,
          sessionId: activeSessionId,
          text,
          streaming: false,
        },
        (event) => {
          if (event.errorMessage) {
            throw new Error(event.errorMessage);
          }
          if (event.author) {
            finalAuthor = event.author;
            setActiveAgent(event.author);
          }

          const traces = extractTracesFromEvent(event);
          if (traces.length > 0) {
            collectedTraces.push(...traces);
          }

          const partText = extractTextFromEvent(event);
          if (partText.trim() && !event.partial) {
            textSegments.push(partText.trim());
          }
        },
        controller.signal,
      );

      const combinedText =
        textSegments.join('\n\n') ||
        'Request processed, but the agent did not return a text message.';

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        author: finalAuthor,
        text: combinedText,
        timestamp: Date.now(),
        traces: collectedTraces.length > 0 ? collectedTraces : undefined,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      // Refresh live ADK Session State and SQLite/Cloud SQL inspector
      await Promise.all([
        getSession(userId, activeSessionId, DEFAULT_APP_NAME)
          .then((s) => setSessionState(s.state || {}))
          .catch(() => undefined),
        refreshDb(),
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Agent request failed';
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
      {/* Top Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-800/90 bg-slate-900/90 px-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowLeftMobile((v) => !v)}
            className="rounded-lg border border-slate-800 p-1.5 text-slate-300 hover:bg-slate-800 lg:hidden"
            title="Toggle Agents & Scenarios"
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/30">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-white">
                ADK Support Studio
              </h1>
              <span
                className={`hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium sm:inline-flex ${
                  health?.connected
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                }`}
              >
                {health?.connected ? (
                  <>
                    <Wifi className="h-2.5 w-2.5" />
                    <span>
                      {health.model || 'gemini-2.5-flash'}
                      {health.db_engine ? ` · ${health.db_engine}` : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-2.5 w-2.5" />
                    <span>Disconnected</span>
                  </>
                )}
              </span>
            </div>
            <p className="hidden text-[11px] text-slate-400 md:block">
              Multi-Agent Customer Support · Google ADK
            </p>
          </div>
        </div>

        {/* Session & User Controls */}
        <div className="flex items-center gap-2">
          <form
            onSubmit={handleApplyUser}
            className="hidden items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1 sm:flex"
          >
            <UserCheck className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              aria-label="User ID"
              className="w-24 bg-transparent font-mono text-xs text-slate-200 focus:outline-none"
            />
            {userInput.trim() !== userId && (
              <button
                type="submit"
                className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-medium text-white"
              >
                Switch
              </button>
            )}
          </form>

          <select
            value={currentSessionId}
            onChange={(e) => void handleSwitchSession(e.target.value)}
            disabled={isSending || sessions.length === 0}
            aria-label="Active session"
            className="max-w-[140px] rounded-lg border border-slate-800 bg-slate-950 px-2 py-1.5 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            {sessions.map((s, index) => (
              <option key={s.id} value={s.id}>
                {`Session ${sessions.length - index} (${s.id.slice(0, 6)})`}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleNewSession()}
            disabled={isSending}
            title="Start New Session"
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDeleteCurrentSession()}
            disabled={isSending || !currentSessionId}
            title="Delete Current Session"
            className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Backend Settings"
            className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowRightMobile((v) => !v)}
            className="rounded-lg border border-slate-800 p-1.5 text-slate-300 hover:bg-slate-800 xl:hidden"
            title="Toggle State & Database Inspector"
          >
            <Database className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main 3-Column Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar: Desktop + Mobile Overlay */}
        <div
          className={`${
            showLeftMobile
              ? 'absolute inset-y-0 left-0 z-30 w-72 shadow-2xl'
              : 'hidden'
          } lg:static lg:block lg:w-72 lg:shrink-0`}
        >
          <AgentSidebar
            appInfo={appInfo}
            activeAgent={activeAgent}
            isBusy={isSending}
            onSelectPrompt={(prompt) => void handleSendMessage(prompt)}
          />
        </div>

        {/* Center Chat */}
        <ChatPanel
          messages={messages}
          isSending={isSending}
          activeAgent={activeAgent}
          error={error}
          onSend={(text) => void handleSendMessage(text)}
          onDismissError={() => setError(null)}
          onQuickPrompt={(text) => void handleSendMessage(text)}
        />

        {/* Right Inspector: Desktop + Mobile Overlay */}
        <div
          className={`${
            showRightMobile
              ? 'absolute inset-y-0 right-0 z-30 w-80 shadow-2xl'
              : 'hidden'
          } xl:static xl:block xl:w-80 xl:shrink-0`}
        >
          <InspectorPanel
            sessionState={sessionState}
            dbOverview={dbOverview}
            dbSupported={dbSupported}
            isRefreshingDb={isRefreshingDb}
            onRefreshDb={() => void refreshDb()}
            onAskPrompt={(prompt) => {
              setShowRightMobile(false);
              void handleSendMessage(prompt);
            }}
          />
        </div>

        {/* Mobile Drawer Close Icon Button if both closed not needed; backdrop */}
        {(showLeftMobile || showRightMobile) && (
          <button
            type="button"
            aria-label="Close drawer"
            onClick={() => {
              setShowLeftMobile(false);
              setShowRightMobile(false);
            }}
            className="fixed inset-0 z-20 bg-slate-950/60 lg:hidden"
          >
            <PanelRight className="sr-only" />
          </button>
        )}
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={() => void initializeWorkspace(userId)}
      />
    </div>
  );
}

export default App;
