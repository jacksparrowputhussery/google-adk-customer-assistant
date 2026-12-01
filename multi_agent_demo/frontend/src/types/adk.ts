export interface AdkPart {
  text?: string;
  functionCall?: {
    id?: string;
    name: string;
    args?: Record<string, unknown>;
  };
  functionResponse?: {
    id?: string;
    name: string;
    response?: Record<string, unknown>;
  };
}

export interface AdkContent {
  role?: string;
  parts?: AdkPart[];
}

export interface AdkActions {
  stateDelta?: Record<string, unknown>;
  transferToAgent?: string;
}

export interface AdkEvent {
  id?: string;
  author?: string;
  invocationId?: string;
  timestamp?: number;
  partial?: boolean;
  turnComplete?: boolean;
  errorCode?: string;
  errorMessage?: string;
  content?: AdkContent;
  actions?: AdkActions;
}

export interface AdkSession {
  id: string;
  appName: string;
  userId: string;
  state: Record<string, unknown>;
  events: AdkEvent[];
  lastUpdateTime: number;
}

export interface AgentInfo {
  name: string;
  description?: string;
  instruction?: string;
  tools?: Array<{
    functionDeclarations?: Array<{
      name: string;
      description?: string;
    }>;
  }>;
  subAgents?: AgentInfo[];
}

export interface AppInfo {
  name: string;
  rootAgentName: string;
  description: string;
  language: string;
  agents?: Record<string, AgentInfo>;
}

export interface ToolTraceItem {
  id: string;
  agent: string;
  kind: 'tool_call' | 'tool_result' | 'transfer';
  name: string;
  payload?: Record<string, unknown>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  author?: string;
  text: string;
  timestamp: number;
  traces?: ToolTraceItem[];
  isStreaming?: boolean;
}

export interface CustomerRecord {
  customer_id: string;
  name: string;
  email: string;
}

export interface OrderRecord {
  order_id: string;
  customer_id: string;
  product: string;
  status: string;
  expected_delivery: string;
}

export interface TicketRecord {
  ticket_id: string;
  customer_id: string;
  order_id: string | null;
  issue: string;
  status: string;
}

export interface DbOverview {
  db_engine: string;
  customers: CustomerRecord[];
  orders: OrderRecord[];
  tickets: TicketRecord[];
}

export interface BackendHealth {
  connected: boolean;
  mode: 'fastapi-wrapper' | 'adk-web';
  app: string;
  model?: string;
  db_engine?: string;
}
