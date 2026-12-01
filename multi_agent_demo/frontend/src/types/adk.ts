export interface AdkPart {
  text?: string;
}

export interface AdkContent {
  role?: string;
  parts?: AdkPart[];
}

export interface AdkEvent {
  id?: string;
  author?: string;
  invocationId?: string;
  timestamp?: number;
  partial?: boolean;
  errorCode?: string;
  errorMessage?: string;
  content?: AdkContent;
}

export interface AdkSession {
  id: string;
  appName: string;
  userId: string;
  state: Record<string, unknown>;
  events: AdkEvent[];
  lastUpdateTime: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  timestamp: number;
}

export interface ExamplePrompt {
  title: string;
  prompt: string;
}
