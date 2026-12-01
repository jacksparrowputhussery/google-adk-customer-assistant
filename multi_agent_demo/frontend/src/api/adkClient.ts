import type { AdkEvent, AdkSession } from '../types/adk';

export const DEFAULT_APP_NAME = 'customer_assistant';

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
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

export async function checkBackendOnline(): Promise<boolean> {
  try {
    const res = await fetch('/api/health');
    if (res.ok) return true;
  } catch {
    // Fall back to /list-apps
  }
  try {
    const res = await fetch('/list-apps');
    return res.ok;
  } catch {
    return false;
  }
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
    `/apps/${encodeURIComponent(appName)}/users/${encodeURIComponent(userId)}/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE' },
  );
  if (!res.ok) {
    throw new Error(`Failed to delete conversation (${res.status})`);
  }
}

export interface RunSseParams {
  appName?: string;
  userId: string;
  sessionId: string;
  text: string;
}

export async function runAgentSse(
  params: RunSseParams,
  onEvent: (event: AdkEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch('/run_sse', {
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
      streaming: false,
    }),
    signal,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Request failed (${res.status}): ${body || res.statusText}`);
  }

  if (!res.body) {
    throw new Error('Empty response stream.');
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
        onEvent(JSON.parse(jsonText) as AdkEvent);
      } catch {
        // Ignore partial chunk
      }
    }
  }

  const remaining = buffer.trim();
  if (remaining.startsWith('data:')) {
    const jsonText = remaining.slice(5).trim();
    if (jsonText && jsonText !== '[DONE]') {
      try {
        onEvent(JSON.parse(jsonText) as AdkEvent);
      } catch {
        // Ignore trailing fragment
      }
    }
  }
}
