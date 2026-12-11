from typing import List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.core.security import get_current_user_strict, require_roles, verify_webhook_signature
from backend.app.database.session import get_db
from backend.app.integrations.n8n_client import n8n_service
from backend.app.models.audit import AuditLog
from backend.app.models.incident import Incident
from backend.app.models.notification import Notification
from backend.app.models.workflow_execution import WorkflowExecution
from backend.app.schemas.system import NotificationResponse, WorkflowCallbackPayload, WorkflowExecutionResponse

router = APIRouter(prefix="/api/v1/automation", tags=["Automation & n8n v1"])


class WorkflowTestRequest(BaseModel):
    workflow: str = "WORKFLOW_A_CANDIDATE_NOTIFICATION"
    incident_id: Optional[str] = None
    simulate_failure: bool = False


class SimulatedNotifyRequest(BaseModel):
    incident_id: str
    recipient_role: str = "REVIEWER"
    message: str


@router.get("/executions", response_model=List[WorkflowExecutionResponse])
def list_workflow_executions(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    return db.query(WorkflowExecution).order_by(WorkflowExecution.created_at.desc()).limit(100).all()


@router.get("/notifications", response_model=List[NotificationResponse])
def list_notifications(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    return db.query(Notification).order_by(Notification.created_at.desc()).limit(100).all()


@router.post("/test-workflow", response_model=WorkflowExecutionResponse)
async def test_workflow(
    payload: WorkflowTestRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN", "OPERATOR"])),
):
    incident = (
        db.query(Incident).filter_by(id=payload.incident_id).first()
        if payload.incident_id
        else db.query(Incident).order_by(Incident.created_at.desc()).first()
    )
    if not incident:
        raise HTTPException(status_code=404, detail="No incident available to test workflow.")

    if payload.workflow == "WORKFLOW_B_APPROVED_NOTIFICATION":
        if incident.status not in {"CONFIRMED", "VERIFIED"}:
            raise HTTPException(
                status_code=400,
                detail="Workflow B requires human-confirmed incident status (never dispatch unverified AI candidates).",
            )
        return await n8n_service.trigger_approved_notification(
            db=db,
            incident=incident,
            reviewer_username=current_user.get("username", "admin"),
            decision="CONFIRM",
            simulate_failure=payload.simulate_failure,
        )

    return await n8n_service.trigger_candidate_notification(
        db=db,
        incident=incident,
        simulate_failure=payload.simulate_failure,
    )


@router.post("/simulated-notify")
def simulated_notification_endpoint(
    payload: SimulatedNotifyRequest,
    db: Session = Depends(get_db),
    x_safegrid_signature: Optional[str] = Header(None),
):
    """
    Safe hackathon demo notification sink called by n8n workflows.
    Never connects to real emergency services or external authorities.
    """
    db.add(
        AuditLog(
            user_id="n8n-simulated-endpoint",
            user_role="SYSTEM",
            action="SIMULATED_NOTIFICATION_RECEIVED",
            entity_type="incident",
            entity_id=payload.incident_id,
            outcome="SUCCESS",
            details={
                "recipient_role": payload.recipient_role,
                "message": payload.message,
                "simulated": True,
                "signature_present": bool(x_safegrid_signature),
            },
        )
    )
    db.commit()
    return {
        "status": "SIMULATED_DELIVERED",
        "incident_id": payload.incident_id,
        "notice": "SIMULATED, no real emergency service or external authority is connected.",
    }


@router.post("/webhooks/callback")
async def n8n_webhook_callback(
    request: Request,
    payload: WorkflowCallbackPayload,
    x_safegrid_signature: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    if not verify_webhook_signature(raw_body, x_safegrid_signature):
        raise HTTPException(status_code=401, detail="Invalid webhook HMAC signature.")

    notif = None
    if payload.notification_id:
        notif = db.query(Notification).filter_by(id=payload.notification_id).first()
    elif payload.idempotency_key:
        notif = db.query(Notification).filter_by(idempotency_key=payload.idempotency_key).first()

    if notif and payload.status == "FAILED":
        exec_rec = await n8n_service.handle_failure_and_retry(
            db, notif, payload.error_message or "n8n callback failure"
        )
        return {"status": exec_rec.status, "execution_id": exec_rec.id}

    if notif:
        notif.status = "SENT" if payload.status == "SUCCESS" else payload.status

    exec_rec = WorkflowExecution(
        workflow_name=payload.workflow_name,
        incident_id=payload.incident_id,
        notification_id=notif.id if notif else payload.notification_id,
        execution_id=payload.execution_id,
        status=payload.status,
        attempt_count=payload.attempt_count,
        response_payload=payload.response_payload or {},
        error_message=payload.error_message,
    )
    db.add(exec_rec)
    db.commit()
    return {"status": "RECORDED", "execution_id": exec_rec.id}
