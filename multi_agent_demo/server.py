"""
server.py - Production FastAPI entrypoint for the Google ADK Customer Support Assistant.

Wraps Google ADK's FastAPI application with:
1. Configurable CORS support for external React dev servers or decoupled frontends.
2. Read-only REST inspection endpoints (/api/health, /api/overview) backed by SQLite or Cloud SQL.
3. Static serving of the built React SPA (frontend/dist) when available.
"""

import os
from pathlib import Path
from typing import List

from dotenv import load_dotenv
from fastapi import HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from google.adk.cli.fast_api import get_fast_api_app

from customer_assistant import database

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
os.environ.setdefault("GOOGLE_GENAI_USE_ENTERPRISE", "FALSE")


def _parse_allow_origins() -> List[str]:
    """Parses comma-separated CORS origins from ALLOW_ORIGINS env var."""
    raw = os.getenv("ALLOW_ORIGINS", "*").strip()
    if not raw or raw == "*":
        return ["*"]
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


# Ensure database tables and sample records exist before serving requests
database.init_db()

app = get_fast_api_app(
    agents_dir=str(BASE_DIR),
    web=False,
    allow_origins=_parse_allow_origins(),
)


@app.get("/api/health")
def api_health():
    """Returns backend health, active Gemini model, and active database engine."""
    conn, engine = database.get_db_connection()
    conn.close()
    return {
        "status": "ok",
        "app": "customer_assistant",
        "model": os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
        "db_engine": engine,
    }


@app.get("/api/overview")
def api_overview():
    """Returns customers, orders, and support tickets for the React DB Inspector."""
    conn, engine = database.get_db_connection()
    conn.close()
    return {
        "db_engine": engine,
        "customers": database.get_all_customers(),
        "orders": database.get_all_orders(),
        "tickets": database.get_all_tickets(),
    }


# Serve the built React frontend (when frontend/dist exists)
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"
ASSETS_DIR = FRONTEND_DIST / "assets"

if FRONTEND_DIST.is_dir():
    if ASSETS_DIR.is_dir():
        app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="frontend-assets")

    @app.get("/", include_in_schema=False)
    def serve_spa_root():
        return FileResponse(FRONTEND_DIST / "index.html")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa_fallback(full_path: str):
        reserved_prefixes = ("api/", "apps/", "run", "list-apps", "docs", "redoc", "openapi.json", "health")
        if full_path.startswith(reserved_prefixes):
            raise HTTPException(status_code=404, detail="Not found")

        candidate = (FRONTEND_DIST / full_path).resolve()
        if candidate.is_file() and str(candidate).startswith(str(FRONTEND_DIST.resolve())):
            return FileResponse(candidate)

        return FileResponse(FRONTEND_DIST / "index.html")


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8080"))
    uvicorn.run("server:app", host="0.0.0.0", port=port, reload=False)
