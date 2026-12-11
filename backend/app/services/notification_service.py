import json
import logging
from collections import defaultdict
from typing import Any, Dict, List
from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.job_connections: Dict[str, List[WebSocket]] = defaultdict(list)

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def connect_job(self, job_id: str, websocket: WebSocket):
        await websocket.accept()
        self.job_connections[job_id].append(websocket)

    def disconnect_job(self, job_id: str, websocket: WebSocket):
        if websocket in self.job_connections.get(job_id, []):
            self.job_connections[job_id].remove(websocket)

    async def broadcast(self, message: Dict[str, Any]):
        dead: List[WebSocket] = []
        payload = json.dumps(message)
        for conn in self.active_connections:
            try:
                await conn.send_text(payload)
            except Exception:
                dead.append(conn)
        for conn in dead:
            self.disconnect(conn)

    async def send_job_update(self, job_id: str, message: Dict[str, Any]):
        dead: List[WebSocket] = []
        payload = json.dumps(message)
        for conn in list(self.job_connections.get(job_id, [])):
            try:
                await conn.send_text(payload)
            except Exception:
                dead.append(conn)
        for conn in dead:
            self.disconnect_job(job_id, conn)
        await self.broadcast(message)

    async def notify_new_incident(self, incident: Dict[str, Any]):
        await self.broadcast(
            {
                "type": "NEW_INCIDENT",
                "data": incident,
                "notice": "AI-generated candidate observation; model confidence is not proof and requires human review.",
            }
        )

    async def notify_incident_updated(self, incident_id: str, status: str, action: str):
        await self.broadcast(
            {
                "type": "INCIDENT_STATUS_CHANGE",
                "data": {"incident_id": incident_id, "status": status, "action": action},
            }
        )

    async def notify_simulated_alarm(self, incident_id: str, location: str, approved_by: str):
        await self.broadcast(
            {
                "type": "SIMULATED_ALARM",
                "data": {
                    "incident_id": incident_id,
                    "location": location,
                    "approved_by": approved_by,
                    "banner_text": "SIMULATED NOTIFICATION DISPATCHED (No real alarm or emergency service connected)",
                },
                "disclaimer": "SIMULATED, no real alarm or emergency service is connected.",
            }
        )

    async def notify_analysis_progress(
        self,
        video_id: str,
        status: str,
        progress: int,
        message: str = "",
        job_id: str = "",
    ):
        msg = {
            "type": "ANALYSIS_PROGRESS",
            "data": {
                "job_id": job_id,
                "video_id": video_id,
                "status": status,
                "progress": progress,
                "message": message,
            },
        }
        if job_id:
            await self.send_job_update(job_id, msg)
        else:
            await self.broadcast(msg)


notification_manager = ConnectionManager()
