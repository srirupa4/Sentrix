from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from backend.app.core.security import (
    create_signed_media_token,
    decode_jwt_token,
    get_current_user_strict,
    require_roles,
    security,
    verify_signed_media_token,
)
from backend.app.database.session import get_db
from backend.app.integrations.n8n_client import n8n_service
from backend.app.models.evidence import Evidence
from backend.app.models.incident import Incident
from backend.app.models.review import Review
from backend.app.schemas.incident import (
    EvidenceResponse,
    IncidentResponse,
    ManualDemoEventCreate,
    ReviewCreate,
    ReviewResponse,
)
from backend.app.services.incident_service import incident_service
from backend.app.services.notification_service import notification_manager
from backend.app.services.storage_service import storage_service

router = APIRouter(prefix="/api/v1", tags=["Incidents & Reviews v1"])


def _enrich_incident(inc: Incident) -> IncidentResponse:
    res = IncidentResponse.model_validate(inc)
    # Build short-lived signed URLs for clip & evidence records
    signed_thumbs: list[str] = []
    for ev in res.evidence_items:
        tok = create_signed_media_token("evidence", ev.id)
        ev.signed_url = f"/api/v1/evidence/{ev.id}/stream?token={tok}"
        if ev.evidence_type == "CLIP":
            res.signed_clip_url = ev.signed_url
        elif ev.evidence_type == "THUMBNAIL":
            signed_thumbs.append(ev.signed_url)
    if not res.signed_clip_url and inc.video_id:
        v_tok = create_signed_media_token("video", inc.video_id)
        res.signed_clip_url = f"/api/v1/videos/{inc.video_id}/stream?token={v_tok}"
    res.signed_thumbnail_urls = signed_thumbs
    return res


@router.get("/incidents", response_model=List[IncidentResponse])
def list_incidents(
    status: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    source: Optional[str] = Query(None),
    video_id: Optional[str] = Query(None),
    camera_id: Optional[str] = Query(None),
    model_version: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    query = db.query(Incident)
    if status:
        query = query.filter(Incident.status == status)
    if category:
        query = query.filter(Incident.event_category == category)
    if priority:
        query = query.filter(Incident.recommended_review_priority == priority)
    if source:
        query = query.filter(Incident.source == source)
    if video_id:
        query = query.filter(Incident.video_id == video_id)
    if camera_id:
        query = query.filter(Incident.camera_id == camera_id)
    if model_version:
        query = query.filter(Incident.model_version == model_version)

    rows = query.order_by(Incident.created_at.desc()).offset(offset).limit(limit).all()
    return [_enrich_incident(r) for r in rows]


@router.get("/incidents/{incident_id}", response_model=IncidentResponse)
def get_incident(
    incident_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    incident = db.query(Incident).filter_by(id=incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return _enrich_incident(incident)


@router.get("/incidents/{incident_id}/evidence", response_model=List[EvidenceResponse])
def get_incident_evidence(
    incident_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    incident = db.query(Incident).filter_by(id=incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found.")
    items = db.query(Evidence).filter_by(incident_id=incident_id).order_by(Evidence.created_at.asc()).all()
    out: List[EvidenceResponse] = []
    for item in items:
        ev = EvidenceResponse.model_validate(item)
        tok = create_signed_media_token("evidence", item.id)
        ev.signed_url = f"/api/v1/evidence/{item.id}/stream?token={tok}"
        out.append(ev)
    return out


@router.get("/evidence/{evidence_id}/stream")
def stream_evidence(
    evidence_id: str,
    token: Optional[str] = Query(None),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db),
):
    authorized = False
    if token and verify_signed_media_token(token, "evidence", evidence_id):
        authorized = True
    elif credentials and decode_jwt_token(credentials.credentials):
        authorized = True
    if not authorized:
        raise HTTPException(status_code=401, detail="Valid authentication or short-lived evidence token required.")

    ev = db.query(Evidence).filter_by(id=evidence_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence item not found.")
    resolved = storage_service.resolve_safe_path(ev.file_path)
    if not resolved:
        raise HTTPException(status_code=404, detail="Evidence file missing from private storage.")
    media_type = "video/mp4" if ev.evidence_type == "CLIP" else "image/jpeg"
    return FileResponse(path=str(resolved), media_type=media_type)


@router.post("/incidents/{incident_id}/review", response_model=IncidentResponse)
async def submit_review(
    incident_id: str,
    payload: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["REVIEWER", "ADMIN", "OPERATOR"])),
):
    incident = db.query(Incident).filter_by(id=incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found.")

    updated_inc, review_rec = incident_service.submit_human_review(
        db=db,
        incident=incident,
        decision=payload.decision,
        notes=payload.notes,
        reviewer_id=current_user.get("uid") or None,
        reviewer_username=current_user.get("username", "reviewer"),
        reviewer_name=current_user.get("name", current_user.get("username", "Reviewer")),
        reviewer_role=current_user.get("role", "REVIEWER"),
    )

    await notification_manager.notify_incident_updated(
        incident_id=updated_inc.id,
        status=updated_inc.status,
        action=review_rec.decision,
    )

    # WORKFLOW B: Trigger approved notification only on explicit human CONFIRM
    if review_rec.decision == "CONFIRM":
        await n8n_service.trigger_approved_notification(
            db=db,
            incident=updated_inc,
            reviewer_username=review_rec.reviewer_username,
            decision=review_rec.decision,
        )

    return _enrich_incident(updated_inc)


@router.get("/incidents/{incident_id}/reviews", response_model=List[ReviewResponse])
def list_incident_reviews(
    incident_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    incident = db.query(Incident).filter_by(id=incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return db.query(Review).filter_by(incident_id=incident_id).order_by(Review.created_at.desc()).all()


@router.post("/incidents/demo-event", response_model=IncidentResponse)
async def create_demo_event(
    payload: ManualDemoEventCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["OPERATOR", "ADMIN"])),
):
    demo_inc = incident_service.create_manual_demo_event(
        db=db,
        payload=payload,
        user_id=current_user.get("username", "operator"),
    )
    await notification_manager.notify_new_incident(
        {
            "id": demo_inc.id,
            "incident_code": demo_inc.incident_code,
            "event_category": demo_inc.event_category,
            "confidence": demo_inc.confidence,
            "camera_id": demo_inc.camera_id,
            "status": demo_inc.status,
            "description": demo_inc.description,
            "priority": demo_inc.recommended_review_priority,
            "source": "MANUAL_DEMO_EVENT",
        }
    )
    return _enrich_incident(demo_inc)


@router.get("/incidents/{incident_id}/report", response_class=HTMLResponse)
def export_incident_report(incident_id: str, db: Session = Depends(get_db)):
    incident = db.query(Incident).filter_by(id=incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found.")
    reviews = db.query(Review).filter_by(incident_id=incident_id).order_by(Review.created_at.desc()).all()
    reviews_html = "".join(
        f"<li><strong>{r.decision}</strong> by {r.reviewer_name} ({r.reviewer_username}) at {r.created_at}: {r.notes or 'No notes'}</li>"
        for r in reviews
    ) or "<li>No human review decisions recorded yet.</li>"

    html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>SafeGrid AI Report {incident.incident_code or incident.id[:8]}</title>
<style>body{{font-family:Inter,sans-serif;background:#0A0F1E;color:#E2E8F0;padding:32px;}}.card{{max-width:820px;margin:0 auto;background:#111827;border:1px solid #1E293B;border-radius:8px;padding:24px;}}h1{{color:#60A5FA;}}</style></head>
<body><div class="card"><h1>SafeGrid AI &bull; Incident Review Record ({incident.incident_code or incident.id[:8]})</h1>
<p><strong>Principle:</strong> AI identifies. Humans decide. SafeGrid records the evidence and decision. Model confidence is NOT proof.</p>
<p><strong>Category:</strong> {incident.event_category} | <strong>Score:</strong> {incident.confidence:.2f} | <strong>Model:</strong> {incident.model_version}</p>
<p><strong>Timestamp:</strong> {incident.start_seconds:.1f}s - {incident.end_seconds:.1f}s | <strong>Status:</strong> {incident.status}</p>
<h3>AI Candidate Description</h3><p>{incident.description}</p>
<h3>Uncertainty Notes</h3><p>{incident.uncertainty_notes}</p>
<h3>Human Review History</h3><ul>{reviews_html}</ul>
<button onclick="window.print()">Print / Save PDF</button></div></body></html>"""
    return HTMLResponse(content=html)
