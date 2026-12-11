from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from backend.app.services.notification_service import notification_manager

router = APIRouter(tags=["WebSockets"])


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await notification_manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text('{"type": "pong"}')
    except WebSocketDisconnect:
        notification_manager.disconnect(websocket)
    except Exception:
        notification_manager.disconnect(websocket)


@router.websocket("/ws/jobs/{job_id}")
async def websocket_job_endpoint(websocket: WebSocket, job_id: str):
    await notification_manager.connect_job(job_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text('{"type": "pong", "job_id": "' + job_id + '"}')
    except WebSocketDisconnect:
        notification_manager.disconnect_job(job_id, websocket)
    except Exception:
        notification_manager.disconnect_job(job_id, websocket)
