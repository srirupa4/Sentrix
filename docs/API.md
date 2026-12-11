# SafeGrid AI — REST & WebSocket API Reference (v2)

All `/api/v1/*` endpoints enforce JWT Bearer authentication (`Authorization: Bearer <token>`), role-based permissions (`OPERATOR`, `REVIEWER`, `ADMIN`), Pydantic input validation, and pagination (`limit`, `offset`).

## Authentication
- `POST /api/v1/auth/login` — Authenticate username/password and receive JWT token + role.
- `GET /api/v1/auth/me` — Return active authenticated user profile.

## Videos
- `POST /api/v1/videos/upload` (`OPERATOR`, `ADMIN`) — Multipart upload (`file`, `camera_id`, `face_blur_requested`). Validates format/size/duration/readability, computes SHA-256 checksum, stores privately.
- `GET /api/v1/videos` — Paginated list with filters (`camera_id`, `status`, `search`, `date_from`, `date_to`).
- `GET /api/v1/videos/{id}` — Video metadata & short-lived signed stream URL.
- `GET /api/v1/videos/{id}/stream?token=...` — Stream video via JWT or short-lived HMAC media token.
- `DELETE /api/v1/videos/{id}` (`OPERATOR`, `ADMIN`) — Purge video, evidence files, and records.

## Background Processing Jobs
- `POST /api/v1/videos/{id}/analyze` (`OPERATOR`, `ADMIN`) — Enqueue Celery/Redis job (prevents duplicate active jobs with `409 Conflict`).
- `GET /api/v1/jobs` — List processing jobs.
- `GET /api/v1/jobs/{id}` — Inspect job status, progress, stage, latency, and error.
- `POST /api/v1/jobs/{id}/retry` (`OPERATOR`, `ADMIN`) — Safely retry a `FAILED` job.
- `WS /ws/jobs/{job_id}` & `WS /ws` — Real-time job progress and candidate notifications.

## Candidate Incidents & Human Reviews
- `GET /api/v1/incidents` — Filterable list (`status`, `category`, `priority`, `source`, `video_id`, `camera_id`, `model_version`).
- `GET /api/v1/incidents/{id}` — Incident details, original AI prediction, signed evidence URLs, and review history.
- `GET /api/v1/incidents/{id}/evidence` — Evidence items with short-lived signed URLs and SHA-256 checksums.
- `GET /api/v1/evidence/{id}/stream?token=...` — Stream evidence clip or thumbnail via short-lived token or JWT.
- `POST /api/v1/incidents/{id}/review` (`REVIEWER`, `ADMIN`, `OPERATOR`) — Record human review (`CONFIRM`, `DISMISS`, `INCONCLUSIVE`) + notes in `reviews` table. Never callable by AI/system accounts.
- `GET /api/v1/incidents/{id}/reviews` — Review history for the incident.
- `GET /api/v1/incidents/{id}/report` — Printable HTML summary report.

## Analytics
- `GET /api/v1/analytics/summary` — Operational video & reviewer activity metrics (separate from model evaluation).
- `GET /api/v1/analytics/model-performance` — Held-out AI model evaluation metrics (ROC-AUC, Precision, Recall, F1, FPR, latency).
- `GET /api/v1/analytics/export?format=csv|json` — Exportable review summary.

## UCF-Crime Dataset Management
- `GET /api/v1/datasets/status` — Dataset validation status, found/missing counts, train/test split counts, excluded categories.
- `POST /api/v1/datasets/validate` (`ADMIN`, `OPERATOR`) — Validate local UCF-Crime directory & generate manifest.
- `POST /api/v1/datasets/config` (`ADMIN`) — Configure UCF-Crime root directory and re-validate.

## Administration & Audit
- `GET/POST/PATCH /api/v1/admin/users` (`ADMIN`) — User management.
- `GET/POST/PATCH /api/v1/admin/cameras` (`ADMIN`) — Camera registry management.
- `GET /api/v1/admin/system-health` — Database, Redis, PyTorch, Gemini, and storage readiness.
- `GET /api/v1/admin/models` & `POST /api/v1/admin/models/evaluate` (`ADMIN`) — Model registry & held-out evaluation.
- `GET/PUT /api/v1/admin/settings` & `POST /api/v1/admin/retention/purge` (`ADMIN`) — Retention & notification settings.
- `GET /api/v1/audit-logs` — Immutable audit logs.

## Automation (n8n)
- `GET /api/v1/automation/executions` & `GET /api/v1/automation/notifications` — Workflow & notification logs.
- `POST /api/v1/automation/test-workflow` (`OPERATOR`, `ADMIN`) — Trigger Workflow A/B or simulated failure (Workflow C).
- `POST /api/v1/automation/webhooks/callback` — HMAC-signed (`X-SafeGrid-Signature`) n8n callback endpoint.
- `POST /api/v1/automation/simulated-notify` — Simulated hackathon notification sink.
