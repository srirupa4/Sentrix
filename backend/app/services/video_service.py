import json
import os
import shutil
import subprocess
from typing import List, Optional, Tuple
import cv2
from backend.app.services.storage_service import storage_service


class VideoService:
    def __init__(self):
        cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        self.face_cascade = cv2.CascadeClassifier(cascade_path) if os.path.exists(cascade_path) else None

    def validate_readability(self, file_path: str) -> Tuple[bool, dict]:
        """
        Verify file readability, duration, fps, and frame dimensions using ffprobe and OpenCV.
        """
        meta = {"duration": 0.0, "fps": 0.0, "width": 0, "height": 0, "frame_count": 0, "readable": False}
        if not os.path.exists(file_path) or os.path.getsize(file_path) == 0:
            return False, meta

        # Probe via OpenCV first
        cap = cv2.VideoCapture(file_path)
        if cap.isOpened():
            fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
            frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
            width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
            height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
            ok_frame, _ = cap.read()
            cap.release()
            duration = float(frame_count / fps) if fps > 0 and frame_count > 0 else 0.0
            meta.update(
                {
                    "duration": duration,
                    "fps": fps or 25.0,
                    "width": width,
                    "height": height,
                    "frame_count": frame_count,
                    "readable": bool(ok_frame and width > 0 and height > 0),
                }
            )
            if meta["readable"]:
                return True, meta

        # Fallback probe via ffprobe
        try:
            cmd = [
                "ffprobe",
                "-v",
                "quiet",
                "-print_format",
                "json",
                "-show_format",
                "-show_streams",
                file_path,
            ]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=15)
            if res.returncode == 0 and res.stdout:
                info = json.loads(res.stdout)
                streams = [s for s in info.get("streams", []) if s.get("codec_type") == "video"]
                if streams:
                    vstream = streams[0]
                    dur = float(info.get("format", {}).get("duration") or vstream.get("duration") or 0.0)
                    meta.update(
                        {
                            "duration": dur,
                            "width": int(vstream.get("width") or 0),
                            "height": int(vstream.get("height") or 0),
                            "readable": True,
                        }
                    )
                    return True, meta
        except Exception:
            pass

        return False, meta

    def get_video_metadata(self, file_path: str) -> Tuple[float, int, int]:
        """Returns (duration_seconds, width, height)."""
        _, meta = self.validate_readability(file_path)
        return float(meta["duration"]), int(meta["width"]), int(meta["height"])

    def normalize_video(self, input_path: str, output_path: str) -> bool:
        """Normalize video via FFmpeg to browser-seekable H.264 MP4 with faststart."""
        try:
            cmd = [
                "ffmpeg",
                "-y",
                "-i",
                input_path,
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "23",
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-movflags",
                "+faststart",
                output_path,
            ]
            result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=180)
            if result.returncode == 0 and os.path.exists(output_path):
                return True
        except Exception:
            pass

        try:
            shutil.copyfile(input_path, output_path)
            return True
        except Exception:
            return False

    def cut_evidence_clip(
        self,
        source_video: str,
        start_seconds: float,
        end_seconds: float,
        output_clip_path: str,
        pad_seconds: float = 2.0,
    ) -> bool:
        """Extract evidence clip around [start - pad, end + pad] using FFmpeg."""
        clip_start = max(0.0, start_seconds - pad_seconds)
        clip_duration = max(1.0, (end_seconds - start_seconds) + (pad_seconds * 2))
        try:
            cmd = [
                "ffmpeg",
                "-y",
                "-ss",
                str(clip_start),
                "-t",
                str(clip_duration),
                "-i",
                source_video,
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-c:a",
                "aac",
                "-movflags",
                "+faststart",
                output_clip_path,
            ]
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=60)
            return res.returncode == 0 and os.path.exists(output_clip_path)
        except Exception:
            return False

    def extract_thumbnails(
        self,
        video_path: str,
        start_seconds: float,
        end_seconds: float,
        base_filename_stem: str,
        blur_faces: bool = False,
    ) -> List[str]:
        """Extract keyframe thumbnails across [start, mid, end], returning disk paths."""
        thumbnails: List[str] = []
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            return thumbnails

        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        timestamps = [
            max(0.0, start_seconds),
            max(0.0, start_seconds + (end_seconds - start_seconds) / 2.0),
            max(0.0, end_seconds),
        ]

        for idx, ts in enumerate(timestamps):
            frame_num = int(ts * fps)
            cap.set(cv2.CAP_PROP_POS_FRAMES, frame_num)
            success, frame = cap.read()
            if not success or frame is None:
                continue

            if blur_faces and self.face_cascade is not None:
                frame = self._apply_face_blur(frame)

            thumb_filename = f"{base_filename_stem}_thumb_{idx}.jpg"
            thumb_path = (storage_service.thumbnails_dir / thumb_filename).resolve()
            cv2.imwrite(str(thumb_path), frame, [cv2.IMWRITE_JPEG_QUALITY, 85])
            thumbnails.append(str(thumb_path))

        cap.release()
        return thumbnails

    def _apply_face_blur(self, frame):
        try:
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            faces = self.face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=4, minSize=(30, 30))
            for (x, y, w, h) in faces:
                face_roi = frame[y : y + h, x : x + w]
                frame[y : y + h, x : x + w] = cv2.GaussianBlur(face_roi, (51, 51), 30)
        except Exception:
            pass
        return frame


video_service = VideoService()
