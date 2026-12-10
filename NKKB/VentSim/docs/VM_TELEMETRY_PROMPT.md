# Prompt for OracleAMP-VM Workspace (Extend `telemetry-api` for Multi-App AI Logging + Google Sheets Sync)

Read `docs/VM_ARCHITECTURE.md`, `docs/TELEMETRY_API_GUIDE.md`, `services/telemetry-api/main.py`, `deploy/systemd/telemetry-api.service`, and `deploy/nginx/arpan-amp.duckdns.org.conf` first so everything matches our existing `ampvm` conventions.

## Goal
Extend the existing `telemetry-api` service (`127.0.0.1:8001`, `/telemetry/`) rather than creating a separate service, so we do not waste idle RAM on another Python/Uvicorn process. Make the new logging endpoint **app-agnostic** so `VentSim` and any future apps/websites can all send per-turn AI activity logs and feedback to the same API.

## Requirements

### 1. Memory & Service Configuration
- Update `deploy/systemd/telemetry-api.service` to increase `MemoryMax` from `250M` to `384M` (or `512M` if needed for Google SDKs), keeping `User=ubuntu`, `Group=www-data`, `PrivateTmp=true`, `NoNewPrivileges=true`, and `--workers 1`.
- Keep all dependencies ARM64 (`aarch64`) friendly in `services/telemetry-api/requirements.txt`.

### 2. Auth & CORS
- Protect the new endpoint(s) with `X-API-Key` validated against `.env` (update `services/telemetry-api/.env.example` with placeholders).
- Ensure CORS allows `https://bankolaarea.github.io` (plus `http://localhost:*` and `http://127.0.0.1:*` for local testing; optionally configurable via `CORS_ORIGINS` in `.env` for future apps) and allows `X-API-Key` and `Content-Type` headers.

### 3. Per-Turn Logging Endpoint & SQLite WAL Storage
Add a new app-agnostic router/endpoint under `/telemetry/v1/` (e.g., `POST /telemetry/v1/ai-logs`) that:
- Accepts lightweight **per-turn** JSON payloads after each AI response:
  - `app_name` (string, required — e.g., `"VentSim"`, defined by each client app)
  - `category` (string, optional, default `"general"` — free-form tag defined at the app development level, e.g., `"ai_turn"`, `"user_feedback"`, `"error"`)
  - `conversation_id` (string, required)
  - `turn_index` (integer, optional, default `1`)
  - `user_label` (string, optional — e.g., friend/student name or tag)
  - `user_api_key` (string, required — store raw as requested for cross-verification)
  - `activity_summary` (string, required — short summary of what the user did/asked)
  - `ai_advice_summary` (string, required — short summary of the AI's advice/output)
  - `model_used` (string, optional)
  - `client_timestamp` (string, ISO-8601, optional)
  - `metadata` (JSON object, optional — extra app-specific context)
- Writes immediately to the local **SQLite (WAL mode)** database (with `app_name` and `category` indexed, `synced_to_sheet INTEGER DEFAULT 0`, and `created_at`) so the HTTP request returns fast without waiting on Google APIs.
- Exposes/updates a health check (`GET /telemetry/v1/health`) reporting service status and pending unsynced log count.

### 4. Permanent Google Service Account Sync (Single Tab)
- Implement a sync mechanism using a **Google Service Account** JSON key file (path configured via `GOOGLE_SA_JSON_PATH` in `.env`, target Sheet via `GOOGLE_SHEET_ID`, and single target tab via `GOOGLE_SHEET_TAB` in `.env`, e.g., `ai_logs`).
- Make sure `google-sa.json` (and any `*.json` credential files) are excluded in `.gitignore`.
- Sync unsynced SQLite rows in batches into that **single Google Sheet tab** (auto-writing the header row if the tab is empty, with `app_name` and `category` as dedicated columns) and mark `synced_to_sheet = 1` only after confirmed append.
- Prefer a lightweight `systemd` timer + oneshot script (or a non-blocking background worker) so slow/failing Google API calls never block Uvicorn or exhaust the 1 vCPU.

### 5. Local Verification & Universal AI Integration Guide
- Test the new endpoint and SQLite persistence locally (`http://127.0.0.1:8001`) before finishing.
- Create a dedicated integration guide at `docs/AI_LOGGING_GUIDE.md` that includes:
  - The exact public **HTTPS URL** (`https://arpan-amp.duckdns.org/telemetry/...`) and route paths
  - Required headers (`X-API-Key`, `Content-Type`) and CORS notes
  - Exact JSON request/response schemas and status codes
  - A ready-to-use browser `fetch()` JavaScript snippet
  - A **"Copy-Paste Context for Other AI Assistants"** section so any AI building future apps/websites can integrate with this logging API without needing access to `OracleAMP-VM`
  - Step-by-step VM deployment commands (`git pull`, `pip install`, `.env` + `google-sa.json` setup, `systemctl daemon-reload`, `systemctl restart telemetry-api`, and timer setup if used).
