# -------------------------------------------------------------
# Multi-stage Dockerfile for Google ADK Multi-Agent Customer Support Assistant
# Builds the React frontend and serves it alongside the FastAPI/ADK backend
# Optimized for Google Cloud Run
# -------------------------------------------------------------

# Stage 1: Build React + Vite frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Python ADK + FastAPI runtime
FROM python:3.12-slim

# Prevent Python from writing .pyc files and buffer outputs for real-time Cloud Logging
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Cloud Run defaults to port 8080
ENV PORT=8080

WORKDIR /app

# Install build dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy and install Python dependencies
COPY requirements.txt /app/
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy application source code and server entrypoint
COPY customer_assistant /app/customer_assistant/
COPY server.py /app/server.py

# Copy built React SPA into /app/frontend/dist
COPY --from=frontend-builder /frontend/dist /app/frontend/dist

# Pre-initialize SQLite database so sample data is bundled into the image
RUN python3 -m customer_assistant.database

# Cloud Run provides PORT environment variable dynamically
EXPOSE 8080

# Start FastAPI server (serves React UI + ADK Agent API + DB Inspector API)
CMD ["sh", "-c", "uvicorn server:app --host 0.0.0.0 --port ${PORT:-8080}"]
