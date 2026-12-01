# Context-Aware Multi-Agent Customer Support Assistant using Google ADK

A production-ready **Multi-Agent Customer Support Assistant** built with **Google Agent Development Kit (ADK)**, **FastAPI**, **React + TypeScript + Tailwind CSS**, **Gemini**, and **SQLite / Google Cloud SQL (PostgreSQL)**.

---

## 1. Architecture Overview

This project uses Google ADK's native hierarchical agent delegation pattern. A central **Coordinator (Root Agent)** receives user queries, manages session identity, and delegates tasks to specialist sub-agents.

```text
                              +-----------------------+
                              |   Customer (User)     |
                              +-----------+-----------+
                                          |
                                          v
                              +-----------------------+
                              |  React Support Studio |
                              |   (or ADK /docs API)  |
                              +-----------+-----------+
                                          |
                                          v
                              +-----------------------+
                              | FastAPI + ADK Server  |
                              |     (server.py)       |
                              +-----------+-----------+
                                          |
                                          v
                              +-----------------------+
                              | Root Coordinator Agent|
                              | (Session & State Mgt) |
                              +----+--------+-------+-+
                                   |        |       |
            +----------------------+        |       +----------------------+
            |                               |                              |
            v                               v                              v
+-----------------------+       +-----------------------+      +-----------------------+
|      Order Agent      |       | Customer Support Agent|      |       FAQ Agent       |
|  - Track orders       |       |  - Troubleshoot items |      |  - Company services   |
|  - Check deliveries   |       |  - Create tickets     |      |  - Working hours      |
|  - Remember order_id  |       |  - Query ticket status|      |  - Refund & Returns   |
+-----------+-----------+       +-----------+-----------+      +-----------+-----------+
            |                               |                              |
            +-------------------------------+                              |
                                            |                              |
                                            v                              v
                                +-----------------------+      +-----------------------+
                                | SQLite / Cloud SQL PG |      |  Predefined FAQ Data  |
                                |  - customers          |      |  (In-Memory Dict)     |
                                |  - orders             |      +-----------------------+
                                |  - support_tickets    |
                                +-----------------------+
```

---

## 2. Technology Stack

- **Agent Framework:** Google Agent Development Kit (`google-adk` >= 2.14.0)
- **Model:** Google Gemini (`gemini-2.5-flash` default, configurable via `GEMINI_MODEL`)
- **Backend API:** FastAPI + Uvicorn (`server.py` wrapping `get_fast_api_app`)
- **Frontend UI:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, `react-markdown`
- **Database:** Google Cloud SQL (PostgreSQL) in production, automatic SQLite3 fallback locally
- **State Persistence:** Google ADK `ToolContext.state`
- **Containerization:** Multi-stage Docker build (Node 22 + Python 3.12) & Google Cloud Run

---

## 3. Specialist Agents & Responsibilities

| Agent Name | Role | Native Tools |
| :--- | :--- | :--- |
| **`coordinator_agent`** (Root) | Welcomes customers, manages identification, routes requests, handles multi-intent messages. | `save_customer_info` |
| **`order_agent`** | Tracks orders, queries delivery dates, remembers active `order_id` in session state. | `get_order_details`, `get_customer_orders` |
| **`support_agent`** | Handles technical issues, creates support tickets in DB, checks ticket progress. | `create_support_ticket`, `get_support_ticket` |
| **`faq_agent`** | Answers questions on store hours, return windows, refund rules, and contact info. | `get_faq_info` |

---

## 4. Google ADK State Management & Scopes

The system utilizes Google ADK `ToolContext.state` to persist information across conversation turns without treating state as a replacement for the database:

1. **Session Scope (Default, e.g., `order_id`, `customer_id`, `customer_name`, `current_issue`)**
   - *Lifetime:* Active during the current conversation session.
   - *Purpose:* Allows natural follow-up questions (e.g. asking `"What about its delivery?"` right after tracking an order).
2. **User Scope (`user:name`)**
   - *Lifetime:* Scoped to the user across multiple sessions.
3. **Application Scope (`app:*`)**
   - *Lifetime:* Shared across all users, sessions, and agents in the application.
4. **Temporary Scope (`temp:lookup_result`)**
   - *Lifetime:* Ephemeral turn-level state.

---

## 5. Quickstart & Local Installation

### Prerequisites
- Python 3.10+
- Node.js 20+ & npm
- Google AI Studio API Key ([Get one free here](https://aistudio.google.com/))

### Backend Setup
```bash
cd multi_agent_demo

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env and paste your GOOGLE_API_KEY
```

### Frontend Setup
```bash
cd multi_agent_demo/frontend
npm install
```

---

## 6. Running the Application

### Option A: Development Mode (Hot-Reload React + FastAPI)

Terminal 1 (Backend on port `8080`):
```bash
cd multi_agent_demo
uvicorn server:app --host 0.0.0.0 --port 8080 --reload
```

Terminal 2 (React Dev Server on port `5173`):
```bash
cd multi_agent_demo/frontend
npm run dev
```

Open **`http://127.0.0.1:5173`**.

> **Tip:** To point the local React frontend at the live Cloud Run service instead of local `server.py`, run `npm run dev:cloud` inside `frontend/`.

### Option B: Unified Single-Server Mode (Built React SPA + FastAPI)

```bash
cd multi_agent_demo/frontend
npm run build

cd ..
uvicorn server:app --host 0.0.0.0 --port 8080
```

Open **`http://127.0.0.1:8080`**.

### Option C: Built-in Google ADK Web UI

```bash
cd multi_agent_demo
adk web --host 0.0.0.0 --port 8080 .
```

---

## 7. Five Verification Test Scenarios

Try these exact queries in the React UI (or click them directly from the **Demo Scenarios** sidebar):

1. **FAQ Agent Delegation:** `"What is your return policy and what are your working hours?"`
2. **Order Agent Delegation:** `"Can you track my order 101?"`
3. **Context Continuation & State Retrieval:** `"Track order 101."` followed by `"What about its delivery?"`
4. **Customer Support Agent Delegation:** `"The laptop from order 101 is not turning on. Please create a support ticket."`
5. **Multi-Intent Delegation:** `"Can you check order 101 status and also tell me how many days I have to return it?"`

---

## 8. Automated Scripted Test & DB Inspection

```bash
cd multi_agent_demo
python3 test_conversation.py
python3 view_db.py
```

---

## 9. Google Cloud Run Deployment

`Dockerfile` performs a multi-stage build (building `frontend/dist` with Node 22 and serving it alongside the FastAPI/ADK backend on port `8080`):

```bash
cd multi_agent_demo

gcloud run deploy customer-assistant \
    --source . \
    --region us-central1 \
    --allow-unauthenticated \
    --add-cloudsql-instances=YOUR_PROJECT:us-central1:customer-postgres-db \
    --set-env-vars GOOGLE_API_KEY="YOUR_API_KEY",GOOGLE_GENAI_USE_ENTERPRISE="FALSE",INSTANCE_CONNECTION_NAME="YOUR_PROJECT:us-central1:customer-postgres-db",DB_USER="postgres",DB_PASS="YOUR_DB_PASS",DB_NAME="customer_db"
```
