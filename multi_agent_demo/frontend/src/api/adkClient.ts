import type {
  AdkEvent,
  AdkSession,
  AppInfo,
  BackendHealth,
  DbOverview,
} from '../types/adk';

const STORAGE_KEY_API_BASE = 'adk_support_api_base';
export const DEFAULT_APP_NAME = 'customer_assistant';

export function getApiBase(): string {
  const saved = localStorage.getItem(STORAGE_KEY_API_BASE);
  if (saved !== null) {
    return saved.replace(/\/+$/, '');
  }
  const envBase = import.meta.env.VITE_API_BASE_URL as string | undefined;
  return (envBase || '').replace(/\/+$/, '');
}

export function setApiBase(url: string): void {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned) {
    localStorage.removeItem(STORAGE_KEY_API_BASE);
  } else {
    localStorage.setItem(STORAGE_KEY_API_BASE, cleaned);
  }
}

function buildUrl(path: string): string {
  const base = getApiBase();
  return base ? `${base}${path}` : path;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(buildUrl(path), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${body || res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function fetchBackendHealth(): Promise<BackendHealth> {
  try {
    const data = await fetchJson<{
      status: string;
      app: string;
      model?: string;
      db_engine?: string;
    }>('/api/health');
    return {
      connected: data.status === 'ok',
      mode: 'fastapi-wrapper',
      app: data.app || DEFAULT_APP_NAME,
      model: data.model,
      db_engine: data.db_engine,
    };
  } catch {
    // Fallback to native ADK endpoint (/list-apps) when talking directly to `adk web`
    const apps = await fetchJson<string[]>('/list-apps');
    return {
      connected: apps.includes(DEFAULT_APP_NAME),
      mode: 'adk-web',
      app: apps[0] || DEFAULT_APP_NAME,
    };
  }
}

export async function fetchAppInfo(appName = DEFAULT_APP_NAME): Promise<AppInfo> {
  return fetchJson<AppInfo>(`/apps/${encodeURIComponent(appName)}/app-info`);
}

export async function listSessions(
  userId: string,
  appName = DEFAULT_APP_NAME,
): Promise<AdkSession[]> {
  return fetchJson<AdkSession[]>(
    `/apps/${encodeURIComponent(appName)}/users/${encodeURIComponent(userId)}/sessions`,
  );
}

export async function createSession(
  userId: string,
  appName = DEFAULT_APP_NAME,
): Promise<AdkSession> {
  return fetchJson<AdkSession>(
    `/apps/${encodeURIComponent(appName)}/users/${encodeURIComponent(userId)}/sessions`,
    {
      method: 'POST',
      body: JSON.stringify({}),
    },
  );
}

export async function getSession(
  userId: string,
  sessionId: string,
  appName = DEFAULT_APP_NAME,
): Promise<AdkSession> {
  return fetchJson<AdkSession>(
    `/apps/${encodeURIComponent(appName)}/users/${encodeURIComponent(userId)}/sessions/${encodeURIComponent(sessionId)}`,
  );
}

export async function deleteSession(
  userId: string,
  sessionId: string,
  appName = DEFAULT_APP_NAME,
): Promise<void> {
  const res = await fetch(
    buildUrl(
      `/apps/${encodeURIComponent(appName)}/users/${encodeURIComponent(userId)}/sessions/${encodeURIComponent(sessionId)}`,
    ),
    { method: 'DELETE' },
  );
  if (!res.ok) {
    throw new Error(`Failed to delete session (${res.status})`);
  }
}

export async function fetchDbOverview(): Promise<{
  supported: boolean;
  data?: DbOverview;
}> {
  try {
    const res = await fetch(buildUrl('/api/overview'));
    if (res.status === 404) {
      return { supported: false };
    }
    if (!res.ok) {
      return { supported: false };
    }
    const data = (await res.json()) as DbOverview;
    return { supported: true, data };
  } catch {
    return { supported: false };
  }
}

export interface RunSseParams {
  appName?: string;
  userId: string;
  sessionId: string;
  text: string;
  streaming?: boolean;
}

export async function runAgentSse(
  params: RunSseParams,
  onEvent: (event: AdkEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch(buildUrl('/run_sse'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      appName: params.appName || DEFAULT_APP_NAME,
      userId: params.userId,
      sessionId: params.sessionId,
      newMessage: {
        role: 'user',
        parts: [{ text: params.text }],
      },
      streaming: params.streaming ?? false,
    }),
    signal,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Agent request failed (${res.status}): ${body || res.statusText}`);
  }

  if (!res.body) {
    throw new Error('Streaming response body is empty.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split(/\r?\n\r?\n/);
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const dataLines = chunk
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart());

      if (dataLines.length === 0) continue;
      const jsonText = dataLines.join('\n').trim();
      if (!jsonText || jsonText === '[DONE]') continue;

      try {
        const parsed = JSON.parse(jsonText) as AdkEvent;
        onEvent(parsed);
      } catch {
        // Ignore malformed partial keepalive chunks
      }
    }
  }

  // Process any trailing buffered event
  const remaining = buffer.trim();
  if (remaining.startsWith('data:')) {
    const jsonText = remaining.slice(5).trim();
    if (jsonText && jsonText !== '[DONE]') {
      try {
        onEvent(JSON.parse(jsonText) as AdkEvent);
      } catch {
        // Ignore trailing partial line
      }
    }
  }
}
