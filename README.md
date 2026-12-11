# SafeGrid AI — AI-Assisted CCTV Video Analysis & Human-Reviewed Incident Management Platform

> **Core Principle:** **AI identifies. Humans decide. SafeGrid records the evidence and decision.**  
> *SafeGrid AI never treats an AI-generated anomaly score as proof or guilt, never performs facial recognition or demographic profiling, and never implements weapon detection or violent-attack classification.*

---

## 1. Architecture & Monorepo Structure

```text
safegrid-ai/
├── frontend/                  # React 18 + TypeScript + Vite + Tailwind (Dark Navy & Blue) + Recharts + Axios + MediaPipe
├── backend/
│   ├── app/                   # FastAPI v1 REST & WebSocket APIs, SQLAlchemy 2.0 (12 tables), Celery tasks, n8n client
│   ├── migrations/            # Alembic schema migrations
│   └── tests/                 # Integration & security test suite
├── ai/
│   ├── datasets/              # UCF-Crime loader, split validator (Anomaly_Train.txt fix), manifest generator
│   ├── preprocessing/         # OpenCV video decoder & frame sampler
│   ├── feature_extraction/    # Motion energy & spatial density descriptors (non-identifying)
│   ├── models/                # PyTorch TemporalAnomalyNet + MIL ranking loss trainer & weights
│   ├── inference/             # 8-stage modular anomaly detection & candidate grouping pipeline
│   ├── evaluation/            # Held-out ROC-AUC, Precision, Recall, F1, FPR & latency evaluator
│   └── experiments/           # Evaluation reports (JSON)
├── automation/
│   └── n8n-workflows/         # Importable n8n Workflow A, B, C JSON exports
├── storage/                   # Private video, evidence clip, and thumbnail storage
├── docs/                      # API reference & AI/dataset documentation
├── docker-compose.yml         # PostgreSQL (safegrid_db), Redis, FastAPI, Celery worker, Nginx frontend, n8n
└── .env.example               # Environment configuration template
```

## 2. Database Schema (PostgreSQL `safegrid_db` / SQLAlchemy + Alembic)

12 normalized tables:
`users`, `cameras`, `videos`, `processing_jobs`, `model_versions`, `incidents`, `evidence`, `reviews`, `notifications`, `audit_logs`, `workflow_executions`, `system_settings`.

- Original AI candidate predictions (`incidents`) are kept strictly separate from human reviewer decisions (`reviews`).
- Private video and evidence files are served via short-lived HMAC-signed tokens (`/api/v1/videos/{id}/stream?token=...`, `/api/v1/evidence/{id}/stream?token=...`).

## 3. Permitted Non-Violent Public-Safety Scope

- `GENERAL_VIDEO_ANOMALY`
- `UNUSUAL_CROWD_CONGESTION`
- `POSSIBLE_FALL_OR_DISTRESS`
- `BLOCKED_WALKWAY`
- `ROAD_SAFETY_CONFLICT`
- `ENVIRONMENTAL_ANOMALY`
- `NO_EVENT_DETECTED`

Violent-attack, weapon-detection, facial-recognition, and criminal-intent categories are explicitly excluded and rejected by schema validation and UCF-Crime manifest filtering.

## 4. Demo Accounts

| Role | Username | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **OPERATOR** | `operator` | `operator123` | Upload CCTV footage, trigger/retry processing jobs, trigger demo drill events |
| **REVIEWER** | `reviewer` | `reviewer123` | Inspect evidence in Review Centre & record `CONFIRM` / `DISMISS` / `INCONCLUSIVE` decisions |
| **ADMIN** | `admin` | `admin123` | Full `/admin` console: users, cameras, UCF-Crime validation, model evaluation, retention purge |

## 5. Local Development Setup

### Prerequisites
- Python 3.12+
- Node.js 20+ and npm
- FFmpeg on PATH
- Optional: Docker & Docker Compose for PostgreSQL, Redis, Celery worker, and n8n

### Environment Variables
Copy `.env.example` to `.env` (and `backend/.env.example` to `backend/.env` if running from `backend/`):
- Set `APP_SECRET_KEY`, `POSTGRES_PASSWORD`, `N8N_WEBHOOK_SECRET`, and optionally `GEMINI_API_KEY` (only used for optional segment descriptions; never overrides the model or reviewer).

### Start Locally (Without Docker)
1. **Backend (FastAPI)**:
   ```powershell
   .\.venv\Scripts\activate
   uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
   *(When PostgreSQL/Redis are not running locally, SQLAlchemy defaults to `safegrid.db` and Celery falls back gracefully to FastAPI background tasks.)*

2. **Frontend (React + Vite)**:
   ```powershell
   cd frontend
   ..\node_modules\.bin\vite
   ```
   Access the UI at `http://localhost:5173`.

### Full Stack via Docker Compose
```bash
cp .env.example .env
# Edit passwords/secrets in .env
docker compose up --build
```
Services started:
- `postgres` (`safegrid_db`, user `safegrid_user`, port `5432`)
- `redis` (port `6379`)
- `backend` (runs `alembic upgrade head` then `uvicorn`, port `8000`)
- `worker` (Celery worker connected to Redis)
- `frontend` (Nginx serving built React app, port `5173`)
- `n8n` (port `5678`, workflows mounted from `automation/n8n-workflows/`)

## 6. AI Baseline Training & Evaluation

```powershell
# Train PyTorch TemporalAnomalyNet (uses UCF-Crime manifest if mounted, else synthetic feature bags)
.\.venv\Scripts\python.exe -m ai.models.train

# Evaluate on held-out test set -> writes ai/experiments/evaluation_report.json
.\.venv\Scripts\python.exe -m ai.evaluation.evaluator
```

## 7. Running Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -v
```
