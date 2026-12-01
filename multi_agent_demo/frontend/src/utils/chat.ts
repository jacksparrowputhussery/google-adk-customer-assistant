import type { AdkEvent, ChatMessage, ExamplePrompt } from '../types/adk';

export const EXAMPLE_PROMPTS: ExamplePrompt[] = [
  {
    title: 'Identify yourself',
    prompt: 'My customer ID is C101. My name is Alex.',
  },
  {
    title: 'Track an order',
    prompt: 'Can you track my order 101?',
  },
  {
    title: 'Follow up on delivery',
    prompt: 'What about its delivery?',
  },
  {
    title: 'Report an issue',
    prompt: 'The laptop from order 101 is not turning on. Please create a support ticket.',
  },
  {
    title: 'Order status & return policy',
    prompt: 'Can you check order 101 status and also tell me how many days I have to return it?',
  },
  {
    title: 'Store hours & returns',
    prompt: 'What is your return policy and what are your working hours?',
  },
];

export function extractTextFromEvent(event: AdkEvent): string {
  return (event.content?.parts || [])
    .map((part) => part.text || '')
    .filter(Boolean)
    .join('');
}

/**
 * Reconstructs clean user/assistant chat messages from persisted ADK session events.
 */
export function parseSessionEventsToMessages(events: AdkEvent[]): ChatMessage[] {
  const messages: ChatMessage[] = [];

  for (const event of events) {
    const role = event.content?.role;
    const text = extractTextFromEvent(event).trim();
    if (!text) continue;

    if (role === 'user') {
      messages.push({
        id: event.id || `user-${messages.length}-${event.timestamp || Date.now()}`,
        role: 'user',
        text,
        timestamp: (event.timestamp || Date.now() / 1000) * 1000,
      });
      continue;
    }

    const last = messages[messages.length - 1];
    if (
      last &&
      last.role === 'assistant' &&
      event.invocationId &&
      last.id.startsWith(event.invocationId)
    ) {
      last.text = `${last.text}\n\n${text}`.trim();
    } else {
      messages.push({
        id: event.invocationId
          ? `${event.invocationId}-${messages.length}`
          : event.id || `assistant-${messages.length}`,
        role: 'assistant',
        text,
        timestamp: (event.timestamp || Date.now() / 1000) * 1000,
      });
    }
  }

  return messages;
}
