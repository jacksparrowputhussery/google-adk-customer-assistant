import { Bot, Sparkles, Terminal, Zap } from 'lucide-react';
import type { AppInfo } from '../types/adk';
import { DEMO_PROMPTS, getAgentStyle } from '../utils/agents';

interface AgentSidebarProps {
  appInfo: AppInfo | null;
  activeAgent: string | null;
  isBusy: boolean;
  onSelectPrompt: (prompt: string) => void;
}

const DEFAULT_AGENT_LIST = [
  {
    name: 'coordinator_agent',
    description: 'Routes queries, verifies identity, and coordinates multi-intent replies.',
    tools: ['save_customer_info'],
  },
  {
    name: 'order_agent',
    description: 'Tracks orders, checks delivery dates, and reads active order_id state.',
    tools: ['get_order_details', 'get_customer_orders'],
  },
  {
    name: 'support_agent',
    description: 'Handles complaints, creates support tickets, and checks ticket status.',
    tools: ['create_support_ticket', 'get_support_ticket'],
  },
  {
    name: 'faq_agent',
    description: 'Answers store hours, return window, refund, shipping, and contact FAQs.',
    tools: ['get_faq_info'],
  },
];

export function AgentSidebar({
  appInfo,
  activeAgent,
  isBusy,
  onSelectPrompt,
}: AgentSidebarProps) {
  const agents = (() => {
    if (!appInfo?.agents) return DEFAULT_AGENT_LIST;

    const list: Array<{ name: string; description: string; tools: string[] }> = [
      {
        name: appInfo.rootAgentName || 'coordinator_agent',
        description: appInfo.description || DEFAULT_AGENT_LIST[0].description,
        tools: ['save_customer_info'],
      },
    ];

    for (const [key, info] of Object.entries(appInfo.agents)) {
      if (key === appInfo.rootAgentName) continue;
      const toolNames: string[] = [];
      for (const toolGroup of info.tools || []) {
        for (const fn of toolGroup.functionDeclarations || []) {
          toolNames.push(fn.name);
        }
      }
      list.push({
        name: info.name || key,
        description: info.description || '',
        tools: toolNames,
      });
    }
    return list;
  })();

  return (
    <aside className="flex h-full flex-col gap-5 overflow-y-auto border-r border-slate-800/80 bg-slate-900/60 p-4">
      {/* Multi-Agent Roster */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Bot className="h-3.5 w-3.5 text-indigo-400" />
            <span>ADK Agent Hierarchy</span>
          </div>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
            {agents.length} agents
          </span>
        </div>

        <div className="space-y-2.5">
          {agents.map((agent, idx) => {
            const style = getAgentStyle(agent.name);
            const isActive = activeAgent === agent.name;
            const isRoot = idx === 0;

            return (
              <div
                key={agent.name}
                className={`rounded-xl border p-3 transition-all ${
                  isActive
                    ? `${style.borderClass} bg-slate-800/90 shadow-lg shadow-indigo-950/30`
                    : 'border-slate-800/90 bg-slate-950/50 hover:border-slate-700'
                } ${!isRoot ? 'ml-2' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${style.dotClass} ${
                        isActive ? 'animate-pulse ring-4 ring-indigo-500/20' : ''
                      }`}
                    />
                    <span className="text-xs font-semibold text-slate-100">
                      {style.label}
                    </span>
                  </div>
                  {isRoot && (
                    <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300">
                      ROOT
                    </span>
                  )}
                  {isActive && !isRoot && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      ACTIVE
                    </span>
                  )}
                </div>

                <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                  {agent.description}
                </p>

                {agent.tools.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {agent.tools.map((tool) => (
                      <span
                        key={tool}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                      >
                        <Terminal className="h-2.5 w-2.5 text-slate-500" />
                        {tool}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Verification Scenarios */}
      <section className="mt-auto">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span>Demo Scenarios</span>
        </div>

        <div className="space-y-1.5">
          {DEMO_PROMPTS.map((item) => (
            <button
              key={item.title}
              type="button"
              disabled={isBusy}
              onClick={() => onSelectPrompt(item.prompt)}
              className="group w-full rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5 text-left transition hover:border-indigo-500/40 hover:bg-slate-800/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-200 group-hover:text-white">
                  {item.title}
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400 group-hover:text-indigo-300">
                  <Zap className="h-2.5 w-2.5" />
                  {item.tag}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                "{item.prompt}"
              </p>
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
