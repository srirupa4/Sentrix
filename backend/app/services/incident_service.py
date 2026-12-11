import uuid
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session

from backend.app.models.audit import AuditLog
from backend.app.models.evidence import Evidence
from backend.app.models.incident import Incident
from backend.app.models.model_version import ModelVersion
from backend.app.models.review import Review
from backend.app.models.video import Video
from backend.app.schemas.gemini import FlaggedEvent, GeminiAnalysisResult
from backend.app.schemas.incident import ManualDemoEventCreate
from backend.app.services.storage_service import storage_service
from backend.app.services.video_service import video_service


def utcnow():
    return datetime.now(timezone.utc)


def _next_incident_code(db: Session) -> str:
    count = db.query(Incident).count()
    return f"SG-{1001 + count}"


class IncidentService:
    def deduplicate_events(self, events: List[FlaggedEvent]) -> List[FlaggedEvent]:
        if not events:
            return []
        sorted_events = sorted(events, key=lambda e: e.start_seconds)
        merged: List[FlaggedEvent] = []
        for current in sorted_events:
            if current.category == "NO_EVENT_DETECTED":
                continue
            if not merged:
                merged.append(current)
                continue
            prev = merged[-1]
            if current.category == prev.category and current.start_seconds <= (prev.end_seconds + 2.5):
                merged[-1] = FlaggedEvent(
                    start_seconds=min(prev.start_seconds, current.start_seconds),
                    end_seconds=max(prev.end_seconds, current.end_seconds),
                    category=prev.category,
                    observable_description=f"{prev.observable_description} Continuation: {current.observable_description}",
                    people_involved_count=max(prev.people_involved_count, current.people_involved_count),
                    visible_distress_cues=list(set(prev.visible_distress_cues + current.visible_distress_cues)),
                    confidence=max(prev.confidence, current.confidence),
                    uncertainty_notes=f"{prev.uncertainty_notes} | {current.uncertainty_notes}",
                    recommended_review_priority=(
                        "high"
                        if "high" in (prev.recommended_review_priority, current.recommended_review_priority)
                        else prev.recommended_review_priority
                    ),
                )
            else:
                merged.append(current)
        return merged

    def create_incidents_from_analysis(
        self,
        db: Session,
        video: Video,
        analysis: GeminiAnalysisResult,
        model_version: str = "temporal-anomaly-v1",
    ) -> List[Incident]:
        deduped = self.deduplicate_events(analysis.events)
        created_incidents: List[Incident] = []
        source_video_path = video.normalized_path or video.stored_path
        mv = db.query(ModelVersion).filter_by(version=model_version).first()

        for event in deduped:
            incident_id = str(uuid.uuid4())
            incident_code = _next_incident_code(db)
            base_stem = f"{video.id[:8]}_{incident_id[:8]}"

            evidence_filename = f"{base_stem}_evidence.mp4"
            evidence_clip_disk = str((storage_service.evidence_dir / evidence_filename).resolve())
            clip_ok = video_service.cut_evidence_clip(
                source_video=source_video_path,
                start_seconds=event.start_seconds,
                end_seconds=event.end_seconds,
                output_clip_path=evidence_clip_disk,
            )

            thumb_disk_paths = video_service.extract_thumbnails(
                video_path=source_video_path,
                start_seconds=event.start_seconds,
                end_seconds=event.end_seconds,
                base_filename_stem=base_stem,
                blur_faces=video.face_blur_requested,
            )

            incident = Incident(
                id=incident_id,
                incident_code=incident_code,
                source="UPLOADED_VIDEO_AI_ANALYSIS",
                video_id=video.id,
                camera_id=video.camera_id,
                model_version_id=mv.id if mv else None,
                model_version=model_version,
                registered_camera_location=video.camera_location,
                latitude=video.latitude,
                longitude=video.longitude,
                event_category=event.category,
                start_seconds=event.start_seconds,
                end_seconds=event.end_seconds,
                description=event.observable_description,
                people_involved_count=event.people_involved_count,
                visible_distress_cues=event.visible_distress_cues,
                confidence=event.confidence,
                uncertainty_notes=event.uncertainty_notes,
                recommended_review_priority=event.recommended_review_priority,
                evidence_clip_path=storage_service.get_public_url(evidence_clip_disk) if clip_ok else None,
                thumbnail_paths=[storage_service.get_public_url(tp) for tp in thumb_disk_paths],
                face_blur_applied=video.face_blur_requested,
                status="PENDING_REVIEW",
            )
            db.add(incident)
            db.flush()

            if clip_ok:
                db.add(
                    Evidence(
                        id=str(uuid.uuid4()),
                        incident_id=incident_id,
                        evidence_type="CLIP",
                        file_path=evidence_clip_disk,
                        start_seconds=event.start_seconds,
                        end_seconds=event.end_seconds,
                        face_blurred=video.face_blur_requested,
                        checksum_sha256=storage_service.compute_file_sha256(evidence_clip_disk),
                    )
                )

            for tp in thumb_disk_paths:
                db.add(
                    Evidence(
                        id=str(uuid.uuid4()),
                        incident_id=incident_id,
                        evidence_type="THUMBNAIL",
                        file_path=tp,
                        start_seconds=event.start_seconds,
                        end_seconds=event.end_seconds,
                        face_blurred=video.face_blur_requested,
                        checksum_sha256=storage_service.compute_file_sha256(tp),
                    )
                )

            db.add(
                AuditLog(
                    user_id="system-ai",
                    user_role="SYSTEM",
                    action="CANDIDATE_INCIDENT_GENERATED",
                    entity_type="incident",
                    entity_id=incident_id,
                    outcome="SUCCESS",
                    details={
                        "incident_code": incident_code,
                        "category": event.category,
                        "confidence": event.confidence,
                        "model_version": model_version,
                        "time_range": f"{event.start_seconds:.1f}s-{event.end_seconds:.1f}s",
                    },
                )
            )
            created_incidents.append(incident)

        db.commit()
        for inc in created_incidents:
            db.refresh(inc)
        return created_incidents

    def create_manual_demo_event(
        self, db: Session, payload: ManualDemoEventCreate, user_id: str = "operator-demo"
    ) -> Incident:
        incident_id = str(uuid.uuid4())
        incident_code = _next_incident_code(db)
        incident = Incident(
            id=incident_id,
            incident_code=incident_code,
            source="MANUAL_DEMO_EVENT",
            video_id=None,
            camera_id=payload.camera_id,
            model_version="demo-simulator",
            registered_camera_location=f"{payload.location} [DEMO TEST EVENT]",
            latitude=payload.latitude,
            longitude=payload.longitude,
            event_category=payload.event_category,
            start_seconds=payload.start_seconds,
            end_seconds=payload.end_seconds,
            description=f"[DEMO TEST EVENT] {payload.description}",
            people_involved_count=2,
            visible_distress_cues=["simulated cue"],
            confidence=payload.confidence,
            uncertainty_notes=f"[DEMO TEST EVENT] {payload.uncertainty_notes}",
            recommended_review_priority=payload.recommended_review_priority,
            evidence_clip_path=None,
            thumbnail_paths=[],
            face_blur_applied=False,
            status="PENDING_REVIEW",
        )
        db.add(incident)
        db.add(
            AuditLog(
                user_id=user_id,
                user_role="OPERATOR",
                action="MANUAL_DEMO_EVENT_TRIGGERED",
                entity_type="incident",
                entity_id=incident_id,
                outcome="SUCCESS",
                details={"label": "DEMO TEST EVENT", "category": payload.event_category},
            )
        )
        db.commit()
        db.refresh(incident)
        return incident

    def submit_human_review(
        self,
        db: Session,
        incident: Incident,
        decision: str,
        notes: Optional[str],
        reviewer_id: Optional[str],
        reviewer_username: str,
        reviewer_name: str,
        reviewer_role: str,
    ) -> tuple[Incident, Review]:
        """
        Records an immutable human review decision while keeping original AI prediction untouched.
        """
        if reviewer_username.startswith("system") or reviewer_role.upper() == "SYSTEM":
            raise HTTPException(status_code=403, detail="AI/system accounts cannot submit human review decisions.")

        normalized_decision = decision.upper().strip()
        if normalized_decision == "VERIFY":
            normalized_decision = "CONFIRM"

        if normalized_decision == "DISMISS" and (not notes or len(notes.strip()) < 3):
            raise HTTPException(status_code=400, detail="A clear explanatory note is required when dismissing a candidate.")

        status_map = {
            "CONFIRM": "CONFIRMED",
            "DISMISS": "DISMISSED",
            "INCONCLUSIVE": "INCONCLUSIVE",
        }
        if normalized_decision not in status_map:
            raise HTTPException(status_code=400, detail=f"Unsupported review decision '{decision}'.")

        incident.status = status_map[normalized_decision]
        if normalized_decision == "DISMISS":
            incident.dismiss_reason = notes
        elif normalized_decision == "CONFIRM":
            incident.escalation_notes = notes

        review_record = Review(
            id=str(uuid.uuid4()),
            incident_id=incident.id,
            reviewer_id=reviewer_id or None,
            reviewer_username=reviewer_username,
            reviewer_name=reviewer_name,
            decision=normalized_decision,
            notes=notes,
        )
        db.add(review_record)

        db.add(
            AuditLog(
                user_id=reviewer_username,
                user_role=reviewer_role,
                action=f"INCIDENT_REVIEW_{normalized_decision}",
                entity_type="incident",
                entity_id=incident.id,
                outcome="SUCCESS",
                details={
                    "review_id": review_record.id,
                    "decision": normalized_decision,
                    "new_status": incident.status,
                    "reviewer_name": reviewer_name,
                    "notes": notes,
                },
            )
        )
        db.commit()
        db.refresh(incident)
        db.refresh(review_record)
        return incident, review_record

    def process_legacy_action(
        self,
        db: Session,
        incident: Incident,
        action: str,
        notes: Optional[str],
        user_id: str,
        user_role: str,
        reviewer_name: str = "",
        reviewer_db_id: Optional[str] = None,
    ) -> Incident:
        act = action.upper()
        if act in {"CONFIRM", "VERIFY", "DISMISS", "INCONCLUSIVE"}:
            mapped = "CONFIRM" if act == "VERIFY" else act
            updated, _ = self.submit_human_review(
                db=db,
                incident=incident,
                decision=mapped,
                notes=notes,
                reviewer_id=reviewer_db_id,
                reviewer_username=user_id,
                reviewer_name=reviewer_name or user_id,
                reviewer_role=user_role,
            )
            return updated

        if act == "ESCALATE":
            incident.status = "CONFIRMED"
            incident.escalation_notes = notes
        elif act == "CLOSE":
            incident.status = "DISMISSED"
            incident.dismiss_reason = notes or "Closed by reviewer"
        elif act == "APPROVE_ALARM":
            if incident.status not in {"CONFIRMED", "VERIFIED"}:
                db.add(
                    AuditLog(
                        user_id=user_id,
                        user_role=user_role,
                        action="SIMULATED_ALARM_REJECTED",
                        entity_type="incident",
                        entity_id=incident.id,
                        outcome="REJECTED",
                        details={"error": "Simulated notification requires prior human confirmation."},
                    )
                )
                db.commit()
                raise HTTPException(
                    status_code=400,
                    detail="Simulated alarm cannot be approved unless the incident is in CONFIRMED status.",
                )
            incident.alarm_approved = True
            incident.alarm_approved_at = utcnow()
            incident.alarm_approved_by = user_id

        db.add(
            AuditLog(
                user_id=user_id,
                user_role=user_role,
                action=f"INCIDENT_ACTION_{act}",
                entity_type="incident",
                entity_id=incident.id,
                outcome="SUCCESS",
                details={"action": act, "notes": notes, "status": incident.status},
            )
        )
        db.commit()
        db.refresh(incident)
        return incident


incident_service = IncidentService()
