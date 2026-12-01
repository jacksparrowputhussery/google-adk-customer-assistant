import { useState } from 'react';
import {
  Database,
  Layers,
  Package,
  RefreshCw,
  Ticket,
  Users,
} from 'lucide-react';
import type { DbOverview } from '../types/adk';

interface InspectorPanelProps {
  sessionState: Record<string, unknown>;
  dbOverview: DbOverview | null;
  dbSupported: boolean;
  isRefreshingDb: boolean;
  onRefreshDb: () => void;
  onAskPrompt: (prompt: string) => void;
}

function getScopeInfo(key: string): { label: string; badgeClass: string } {
  if (key.startsWith('user:')) {
    return {
      label: 'user',
      badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    };
  }
  if (key.startsWith('app:')) {
    return {
      label: 'app',
      badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    };
  }
  if (key.startsWith('temp:')) {
    return {
      label: 'temp',
      badgeClass: 'bg-slate-700/60 text-slate-300 border-slate-600',
    };
  }
  return {
    label: 'session',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  };
}

function statusPillClass(status: string): string {
  const s = status.toLowerCase();
  if (s === 'delivered' || s === 'resolved') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (s === 'shipped' || s === 'open') {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  }
  return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
}

export function InspectorPanel({
  sessionState,
  dbOverview,
  dbSupported,
  isRefreshingDb,
  onRefreshDb,
  onAskPrompt,
}: InspectorPanelProps) {
  const [tab, setTab] = useState<'state' | 'database'>('state');
  const stateEntries = Object.entries(sessionState);

  return (
    <aside className="flex h-full flex-col border-l border-slate-800/80 bg-slate-900/60">
      {/* Tab Header */}
      <div className="flex border-b border-slate-800/80 p-2">
        <button
          type="button"
          onClick={() => setTab('state')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
            tab === 'state'
              ? 'bg-slate-800 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="h-3.5 w-3.5 text-indigo-400" />
          <span>Session State</span>
          <span className="rounded-full bg-slate-950/70 px-1.5 py-0.5 text-[10px] text-slate-300">
            {stateEntries.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('database')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
            tab === 'database'
              ? 'bg-slate-800 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Database className="h-3.5 w-3.5 text-emerald-400" />
          <span>Live DB</span>
          {dbOverview && (
            <span className="rounded-full bg-slate-950/70 px-1.5 py-0.5 text-[10px] text-slate-300">
              {dbOverview.tickets.length}
            </span>
          )}
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'state' ? (
          <div>
            <p className="mb-3 text-[11px] leading-relaxed text-slate-400">
              ADK <code className="text-indigo-300">ToolContext.state</code> persists
              active context across turns (customer profile, active order ID, and
              current issue).
            </p>

            {stateEntries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-5 text-center text-xs text-slate-500">
                No session state yet. Identify yourself or track an order to populate
                state variables.
              </div>
            ) : (
              <div className="space-y-2">
                {stateEntries.map(([key, value]) => {
                  const scope = getScopeInfo(key);
                  return (
                    <div
                      key={key}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-200">
                          {key}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase ${scope.badgeClass}`}
                        >
                          {scope.label}
                        </span>
                      </div>
                      <div className="mt-1.5 break-all font-mono text-xs text-slate-300">
                        {typeof value === 'string'
                          ? value
                          : JSON.stringify(value)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                Engine:{' '}
                <span className="font-mono text-emerald-400">
                  {dbOverview?.db_engine || 'sqlite'}
                </span>
              </span>
              <button
                type="button"
                onClick={onRefreshDb}
                disabled={isRefreshingDb}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-300 hover:border-slate-700 hover:text-white disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isRefreshingDb ? 'animate-spin' : ''}`}
                />
                Refresh
              </button>
            </div>

            {!dbSupported ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-200">
                The connected backend is running raw <code className="font-mono">adk web</code>{' '}
                without the <code className="font-mono">/api/overview</code> wrapper.
                Run <code className="font-mono">uvicorn server:app --port 8080</code>{' '}
                to enable live SQLite/PostgreSQL table inspection.
              </div>
            ) : dbOverview ? (
              <>
                {/* Tickets */}
                <section>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <Ticket className="h-3.5 w-3.5 text-amber-400" />
                    <span>Support Tickets ({dbOverview.tickets.length})</span>
                  </div>
                  <div className="space-y-2">
                    {dbOverview.tickets.map((t) => (
                      <div
                        key={t.ticket_id}
                        className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onAskPrompt(`What is the status of ticket ${t.ticket_id}?`)
                            }
                            className="font-mono font-semibold text-indigo-300 hover:underline"
                          >
                            {t.ticket_id}
                          </button>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusPillClass(t.status)}`}
                          >
                            {t.status}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-300">{t.issue}</p>
                        <div className="mt-1.5 flex items-center gap-3 text-[10px] text-slate-500">
                          <span>Customer: {t.customer_id}</span>
                          {t.order_id && <span>Order: #{t.order_id}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Orders */}
                <section>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <Package className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Orders ({dbOverview.orders.length})</span>
                  </div>
                  <div className="space-y-2">
                    {dbOverview.orders.map((o) => (
                      <div
                        key={o.order_id}
                        className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onAskPrompt(`Track my order ${o.order_id}.`)
                            }
                            className="font-mono font-semibold text-emerald-300 hover:underline"
                          >
                            #{o.order_id} · {o.product}
                          </button>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusPillClass(o.status)}`}
                          >
                            {o.status}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                          <span>Customer: {o.customer_id}</span>
                          <span>ETA: {o.expected_delivery}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Customers */}
                <section>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <Users className="h-3.5 w-3.5 text-sky-400" />
                    <span>Customers ({dbOverview.customers.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {dbOverview.customers.map((c) => (
                      <button
                        key={c.customer_id}
                        type="button"
                        onClick={() =>
                          onAskPrompt(
                            `My customer ID is ${c.customer_id}. My name is ${c.name.split(' ')[0]}.`,
                          )
                        }
                        className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-left text-xs hover:border-indigo-500/40"
                      >
                        <div>
                          <div className="font-medium text-slate-200">{c.name}</div>
                          <div className="text-[10px] text-slate-500">{c.email}</div>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-indigo-300">
                          {c.customer_id}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            ) : null}
          </div>
        )}
      </div>
    </aside>
  );
}
