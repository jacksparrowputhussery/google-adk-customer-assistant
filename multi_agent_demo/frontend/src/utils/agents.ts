import type { AdkEvent, ChatMessage, ToolTraceItem } from '../types/adk';

export interface AgentStyle {
  label: string;
  role: string;
  badgeClass: string;
  dotClass: string;
  borderClass: string;
}

const AGENT_STYLES: Record<string, AgentStyle> = {
  coordinator_agent: {
    label: 'Coordinator Agent',
    role: 'Root Router & Identity',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    dotClass: 'bg-indigo-400',
    borderClass: 'border-indigo-500/40',
  },
  order_agent: {
    label: 'Order Agent',
    role: 'Tracking & Delivery',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
    borderClass: 'border-emerald-500/40',
  },
  support_agent: {
    label: 'Support Agent',
    role: 'Issues & Tickets',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-400',
    borderClass: 'border-amber-500/40',
  },
  faq_agent: {
    label: 'FAQ Agent',
    role: 'Policies & Hours',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dotClass: 'bg-sky-400',
    borderClass: 'border-sky-500/40',
  },
};

export function getAgentStyle(name?: string): AgentStyle {
  if (!name) {
    return AGENT_STYLES.coordinator_agent;
  }
  return (
    AGENT_STYLES[name] || {
      label: name,
      role: 'Agent',
      badgeClass: 'bg-slate-700/60 text-slate-200 border-slate-600',
      dotClass: 'bg-slate-400',
      borderClass: 'border-slate-700',
    }
  );
}

export interface DemoPrompt {
  title: string;
  tag: string;
  prompt: string;
}

export const DEMO_PROMPTS: DemoPrompt[] = [
  {
    title: '1. Identify Customer',
    tag: 'Root + State',
    prompt: 'My customer ID is C101. My name is Alex.',
  },
  {
    title: '2. Track Order 101',
    tag: 'Order Agent',
    prompt: 'Can you track my order 101?',
  },
  {
    title: '3. Context Follow-up',
    tag: 'Session Memory',
    prompt: 'What about its delivery?',
  },
  {
    title: '4. Create Support Ticket',
    tag: 'Support Agent',
    prompt: 'The laptop from order 101 is not turning on. Please create a support ticket.',
  },
  {
    title: '5. Multi-Intent Query',
    tag: 'Multi-Agent',
    prompt: 'Can you check order 101 status and also tell me how many days I have to return it?',
  },
  {
    title: '6. FAQ Policy Check',
    tag: 'FAQ Agent',
    prompt: 'What is your return policy and what are your working hours?',
  },
];

export function extractTracesFromEvent(event: AdkEvent): ToolTraceItem[] {
  const traces: ToolTraceItem[] = [];
  const agent = event.author || 'coordinator_agent';

  if (event.actions?.transferToAgent) {
    traces.push({
      id: `${event.id || Math.random()}-transfer`,
      agent,
      kind: 'transfer',
      name: event.actions.transferToAgent,
    });
  }

  for (const part of event.content?.parts || []) {
    if (part.functionCall) {
      if (part.functionCall.name === 'transfer_to_agent') {
        const targetAgent = String(part.functionCall.args?.agent_name || 'sub_agent');
        traces.push({
          id: part.functionCall.id || `${event.id || Math.random()}-transfer-${targetAgent}`,
          agent,
          kind: 'transfer',
          name: targetAgent,
        });
      } else {
        traces.push({
          id: part.functionCall.id || `${event.id || Math.random()}-call-${part.functionCall.name}`,
          agent,
          kind: 'tool_call',
          name: part.functionCall.name,
          payload: part.functionCall.args,
        });
      }
    }
    if (part.functionResponse) {
      if (part.functionResponse.name === 'transfer_to_agent') {
        continue;
      }
      traces.push({
        id:
          part.functionResponse.id ||
          `${event.id || Math.random()}-resp-${part.functionResponse.name}`,
        agent,
        kind: 'tool_result',
        name: part.functionResponse.name,
        payload: part.functionResponse.response,
      });
    }
  }

  return traces;
}

export function extractTextFromEvent(event: AdkEvent): string {
  return (event.content?.parts || [])
    .map((part) => part.text || '')
    .filter(Boolean)
    .join('');
}

/**
 * Reconstructs chat messages from persisted ADK session events.
 */
export function parseSessionEventsToMessages(events: AdkEvent[]): ChatMessage[] {
  const messages: ChatMessage[] = [];
  let pendingTraces: ToolTraceItem[] = [];

  for (const event of events) {
    const role = event.content?.role;
    const text = extractTextFromEvent(event);
    const traces = extractTracesFromEvent(event);

    if (role === 'user') {
      pendingTraces = [];
      if (text.trim()) {
        messages.push({
          id: event.id || `user-${messages.length}-${event.timestamp || Date.now()}`,
          role: 'user',
          text,
          timestamp: (event.timestamp || Date.now() / 1000) * 1000,
        });
      }
      continue;
    }

    if (traces.length > 0) {
      pendingTraces = [...pendingTraces, ...traces];
    }

    if (text.trim()) {
      const last = messages[messages.length - 1];
      if (last && last.role === 'assistant' && event.invocationId && last.id.startsWith(event.invocationId)) {
        last.text = `${last.text}\n\n${text}`.trim();
        last.author = event.author || last.author;
        last.traces = [...(last.traces || []), ...pendingTraces];
      } else {
        messages.push({
          id: event.invocationId
            ? `${event.invocationId}-${messages.length}`
            : event.id || `assistant-${messages.length}`,
          role: 'assistant',
          author: event.author || 'coordinator_agent',
          text,
          timestamp: (event.timestamp || Date.now() / 1000) * 1000,
          traces: pendingTraces.length > 0 ? pendingTraces : undefined,
        });
      }
      pendingTraces = [];
    }
  }

  return messages;
}
