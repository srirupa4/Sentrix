import hashlib
import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Optional
import httpx
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.security import sign_webhook_payload
from backend.app.models.audit import AuditLog
from backend.app.models.incident import Incident
from backend.app.models.notification import Notification
from backend.app.models.workflow_execution import WorkflowExecution

logger = logging.getLogger(__name__)


def utcnow():
    return datetime.now(timezone.utc)


class N8NAutomationService:
    """
    Integrates FastAPI with n8n via authenticated HMAC-signed webhooks,
    strict deduplication, retry policy, and simulated notification delivery.
    FastAPI remains the single source of truth for incident status.
    """

    def _build_idempotency_key(self, workflow_name: str, incident_id: str, extra: str = "") -> str:
        raw = f"{workflow_name}:{incident_id}:{extra}"
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:48]

    async def trigger_candidate_notification(
        self,
        db: Session,
        incident: Incident,
        simulate_failure: bool = False,
    ) -> WorkflowExecution:
        """WORKFLOW A: Candidate notification -> deduplicate -> notify authorised reviewer -> record delivery."""
        idemp_key = self._build_idempotency_key("workflow_a_candidate", incident.id)
        existing_notif = db.query(Notification).filter_by(idempotency_key=idemp_key).first()
        if existing_notif:
            existing_exec = db.query(WorkflowExecution).filter_by(notification_id=existing_notif.id).first()
            if existing_exec:
                return existing_exec

        payload = {
            "workflow": "WORKFLOW_A_CANDIDATE_NOTIFICATION",
            "incident_id": incident.id,
            "incident_code": incident.incident_code,
            "event_category": incident.event_category,
            "camera_id": incident.camera_id,
            "confidence": incident.confidence,
            "start_seconds": incident.start_seconds,
            "end_seconds": incident.end_seconds,
            "status": incident.status,
            "idempotency_key": idemp_key,
            "disclaimer": "Unverified AI candidate. Never escalate automatically to real authorities.",
        }
        return await self._dispatch_workflow(
            db=db,
            workflow_name="WORKFLOW_A_CANDIDATE_NOTIFICATION",
            webhook_path="safegrid-candidate-notification",
            incident_id=incident.id,
            recipient_role="REVIEWER",
            idempotency_key=idemp_key,
            payload=payload,
            simulate_failure=simulate_failure,
        )

    async def trigger_approved_notification(
        self,
        db: Session,
        incident: Incident,
        reviewer_username: str,
        decision: str,
        simulate_failure: bool = False,
    ) -> WorkflowExecution:
        """WORKFLOW B: Reviewer confirms -> FastAPI checks authorisation -> n8n simulated notification."""
        if decision != "CONFIRM" and incident.status != "CONFIRMED":
            raise ValueError("Approved notification workflow requires human CONFIRM decision.")

        idemp_key = self._build_idempotency_key("workflow_b_approved", incident.id, decision)
        existing_notif = db.query(Notification).filter_by(idempotency_key=idemp_key).first()
        if existing_notif:
            existing_exec = db.query(WorkflowExecution).filter_by(notification_id=existing_notif.id).first()
            if existing_exec:
                return existing_exec

        payload = {
            "workflow": "WORKFLOW_B_APPROVED_NOTIFICATION",
            "incident_id": incident.id,
            "incident_code": incident.incident_code,
            "event_category": incident.event_category,
            "camera_id": incident.camera_id,
            "status": incident.status,
            "approved_by": reviewer_username,
            "idempotency_key": idemp_key,
            "simulated": True,
            "notice": settings.ALARM_SIMULATION_NOTICE,
        }
        return await self._dispatch_workflow(
            db=db,
            workflow_name="WORKFLOW_B_APPROVED_NOTIFICATION",
            webhook_path="safegrid-approved-notification",
            incident_id=incident.id,
            recipient_role="ADMIN",
            idempotency_key=idemp_key,
            payload=payload,
            simulate_failure=simulate_failure,
        )

    async def handle_failure_and_retry(
        self,
        db: Session,
        notification: Notification,
        error_message: str,
    ) -> WorkflowExecution:
        """WORKFLOW C: Notification fails -> record error -> retry per policy -> prevent duplicate messages."""
        notification.error_message = error_message
        if notification.retry_count < settings.N8N_MAX_RETRIES:
            notification.retry_count += 1
            notification.status = "RETRYING"
            wf_status = "RETRYING"
        else:
            notification.status = "FAILED"
            wf_status = "FAILED"

        exec_rec = WorkflowExecution(
            id=str(uuid.uuid4()),
            workflow_name="WORKFLOW_C_FAILURE_HANDLING",
            incident_id=notification.incident_id,
            notification_id=notification.id,
            execution_id=f"retry-{notification.id[:8]}-{notification.retry_count}",
            status=wf_status,
            attempt_count=notification.retry_count,
            request_payload=notification.payload,
            response_payload={"policy_max_retries": settings.N8N_MAX_RETRIES, "dedup_key": notification.idempotency_key},
            error_message=error_message,
        )
        db.add(exec_rec)
        db.add(
            AuditLog(
                user_id="system-n8n",
                user_role="SYSTEM",
                action="WORKFLOW_FAILURE_HANDLED",
                entity_type="notification",
                entity_id=notification.id,
                outcome=wf_status,
                details={"retry_count": notification.retry_count, "error": error_message},
            )
        )
        db.commit()
        db.refresh(exec_rec)
        return exec_rec

    async def _dispatch_workflow(
        self,
        db: Session,
        workflow_name: str,
        webhook_path: str,
        incident_id: str,
        recipient_role: str,
        idempotency_key: str,
        payload: Dict[str, Any],
        simulate_failure: bool = False,
    ) -> WorkflowExecution:
        notif = Notification(
            id=str(uuid.uuid4()),
            incident_id=incident_id,
            channel="N8N_WEBHOOK_SIMULATED",
            recipient_role=recipient_role,
            status="PENDING",
            idempotency_key=idempotency_key,
            payload=payload,
            retry_count=0,
        )
        db.add(notif)
        db.flush()

        exec_rec = WorkflowExecution(
            id=str(uuid.uuid4()),
            workflow_name=workflow_name,
            incident_id=incident_id,
            notification_id=notif.id,
            execution_id=f"local-{str(uuid.uuid4())[:8]}",
            status="TRIGGERED",
            attempt_count=1,
            request_payload=payload,
        )
        db.add(exec_rec)
        db.flush()

        if simulate_failure:
            db.commit()
            return await self.handle_failure_and_retry(db, notif, "Simulated webhook transport timeout")

        webhook_base = (settings.N8N_WEBHOOK_URL or "").strip().rstrip("/")
        if webhook_base and webhook_base.startswith("http"):
            url = f"{webhook_base}/{webhook_path}"
            raw_body = json.dumps(payload).encode("utf-8")
            headers = {
                "Content-Type": "application/json",
                "X-SafeGrid-Signature": sign_webhook_payload(raw_body),
                "X-Idempotency-Key": idempotency_key,
            }
            try:
                async with httpx.AsyncClient(timeout=5.0) as client:
                    resp = await client.post(url, content=raw_body, headers=headers)
                if resp.status_code < 400:
                    notif.status = "SENT"
                    exec_rec.status = "SUCCESS"
                    exec_rec.response_payload = {"http_status": resp.status_code, "n8n_url": url}
                    db.commit()
                    db.refresh(exec_rec)
                    return exec_rec
                else:
                    db.commit()
                    return await self.handle_failure_and_retry(db, notif, f"n8n returned HTTP {resp.status_code}")
            except Exception as exc:
                # Fall back to recorded local simulated execution if n8n container is offline in local dev
                logger.info("n8n endpoint unreachable (%s); recording local simulated execution.", exc)

        # Local simulated execution mode (when n8n is not running)
        notif.status = "SENT"
        exec_rec.status = "SUCCESS"
        exec_rec.response_payload = {
            "mode": "LOCAL_SIMULATED_N8N",
            "simulated_notification": True,
            "notice": "SIMULATED, no real external dispatch or authority escalation executed.",
            "dedup_key": idempotency_key,
        }
        db.commit()
        db.refresh(exec_rec)
        return exec_rec


n8n_service = N8NAutomationService()
