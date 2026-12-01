# Google ADK Multi-Agent Customer Support Assistant (with React Frontend)

A full-stack **Multi-Agent Customer Support System** built with **Google Agent Development Kit (ADK)**, **Gemini**, **FastAPI**, **React + TypeScript + Tailwind CSS**, and **SQLite / Google Cloud SQL (PostgreSQL)**, ready for local development and **Google Cloud Run** deployment.

---

## Repository Structure

```text
google-adk-project/
├── agent/                          # Minimal starter single-agent example
│   ├── agent.py
│   └── .env.example
└── multi_agent_demo/               # Production multi-agent app & React UI
    ├── customer_assistant/         # ADK multi-agent package
    │   ├── __init__.py
    │   ├── agent.py                # coordinator_agent + 3 specialist sub-agents
    │   ├── tools.py                # ADK tools & ToolContext.state management
    │   └── database.py             # PostgreSQL (Cloud SQL) + SQLite fallback
    ├── frontend/                   # React + Vite + TypeScript + Tailwind UI
    │   ├── src/
    │   │   ├── api/adkClient.ts    # ADK SSE streaming & session API client
    │   │   ├── components/         # AgentSidebar, ChatPanel, InspectorPanel, SettingsModal
    │   │   ├── types/adk.ts
    │   │   └── utils/agents.ts
    │   ├── package.json
    │   └── vite.config.ts          # Dev proxy to local server.py or Cloud Run
    ├── server.py                   # FastAPI entrypoint (ADK API + DB Inspector + SPA)
    ├── Dockerfile                  # Multi-stage Docker build (Node 22 + Python 3.12)
    ├── requirements.txt
    ├── test_conversation.py        # 5-turn scripted ADK runner test
    ├── view_db.py                  # CLI helper to inspect local SQLite tables
    └── README.md                   # Detailed architecture & Cloud Run guide
```

---

## Architecture

```text
+-------------------------------------------------------------------+
|                     React Frontend (ADK Support Studio)           |
|  - Real-time SSE Chat & Markdown Replies                          |
|  - Multi-Agent Hierarchy & Tool/Transfer Execution Trace          |
|  - Live ADK Session State Inspector (Session / User / App / Temp) |
|  - Live Database Inspector (Customers, Orders, Support Tickets)   |
+---------------------------------+---------------------------------+
                                  | HTTP / SSE (/run_sse, /apps, /api)
                                  v
+-------------------------------------------------------------------+
|                  FastAPI + Google ADK Server (server.py)          |
|  - Native ADK endpoints (/run, /run_sse, /apps/.../sessions)      |
|  - Custom REST inspection endpoints (/api/health, /api/overview)  |
|  - Serves built React SPA (frontend/dist) in production           |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                   coordinator_agent (Root Agent)                  |
|                     Tool: save_customer_info                      |
+------------+--------------------+--------------------+------------+
             |                    |                    |
             v                    v                    v
   +-------------------+ +------------------+ +------------------+
   |    order_agent    | |  support_agent   | |    faq_agent     |
   | get_order_details | | create_support_  | |   get_faq_info   |
   | get_customer_     | |   ticket         | |                  |
   |   orders          | | get_support_     | |                  |
   +---------+---------+ |   ticket         | +--------+---------+
             |           +--------+---------+          |
             +--------------------+                    v
                                  |          In-Memory FAQ Dict
                                  v
                 SQLite (local) / Cloud SQL PostgreSQL (prod)
                 Tables: customers, orders, support_tickets
```

---

## Quickstart (Local Development)

### Prerequisites
- **Python 3.10+** (tested with Python 3.12)
- **Node.js 20+** and **npm**
- **Google AI Studio API Key** ([aistudio.google.com](https://aistudio.google.com/))

### 1. Start the Python Backend (ADK + FastAPI)

```bash
cd multi_agent_demo

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env and set GOOGLE_API_KEY=...

uvicorn server:app --host 0.0.0.0 --port 8080 --reload
```

Backend URLs:
- API Docs: `http://127.0.0.1:8080/docs`
- Health Check: `http://127.0.0.1:8080/api/health`

### 2. Start the React Frontend

In a second terminal:

```bash
cd multi_agent_demo/frontend
npm install
npm run dev
```

Open **`http://127.0.0.1:5173`** in your browser.

#### Connect React Dev UI to an Existing Cloud Run Deployment
If you want the local React frontend to talk directly to the deployed Cloud Run backend via Vite's proxy (no CORS issues):

```bash
cd multi_agent_demo/frontend
VITE_PROXY_TARGET=https://customer-assistant-356472881706.us-central1.run.app npm run dev
# Or run the preconfigured script:
npm run dev:cloud
```

---

## Production Build & Unified Serving

Build the React frontend once and serve both the React UI and the ADK API from a single FastAPI process:

```bash
cd multi_agent_demo/frontend
npm run build

cd ..
uvicorn server:app --host 0.0.0.0 --port 8080
```

Open **`http://127.0.0.1:8080`**.

---

## Google Cloud Run Deployment

`multi_agent_demo/Dockerfile` is a multi-stage build that compiles the React SPA with Node 22 and runs `uvicorn server:app` on Python 3.12:

```bash
cd multi_agent_demo

gcloud run deploy customer-assistant \
    --source . \
    --region us-central1 \
    --allow-unauthenticated \
    --add-cloudsql-instances=YOUR_PROJECT:us-central1:customer-postgres-db \
    --set-env-vars GOOGLE_API_KEY="YOUR_API_KEY",GOOGLE_GENAI_USE_ENTERPRISE="FALSE",INSTANCE_CONNECTION_NAME="YOUR_PROJECT:us-central1:customer-postgres-db",DB_USER="postgres",DB_PASS="YOUR_DB_PASS",DB_NAME="customer_db"
```

---

## Verification & CLI Scripts

Run the automated 5-turn conversation script (verifies identity persistence, order tracking, session state recall, and ticket creation):

```bash
cd multi_agent_demo
python3 test_conversation.py
```

Inspect the local SQLite database contents:

```bash
cd multi_agent_demo
python3 view_db.py
```

For full details on ADK state scopes, specialist agents, and test scenarios, see [`multi_agent_demo/README.md`](multi_agent_demo/README.md).
