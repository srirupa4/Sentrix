"""Video decoder, frame sampler, and preprocessing utilities using OpenCV."""

from __future__ import annotations

from dataclasses import dataclass
from typing import List, Tuple
import cv2
import numpy as np


@dataclass
class SampledSegment:
    segment_index: int
    start_seconds: float
    end_seconds: float
    frames: List[np.ndarray]


class VideoDecoder:
    def __init__(self, target_size: Tuple[int, int] = (224, 224), sample_fps: float = 2.0, segment_seconds: float = 4.0):
        self.target_size = target_size
        self.sample_fps = sample_fps
        self.segment_seconds = segment_seconds

    def decode_and_sample(self, video_path: str, max_segments: int = 120) -> Tuple[List[SampledSegment], DictMeta]:
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError(f"Unable to open video file for decoding: {video_path}")

        native_fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        duration = float(total_frames / native_fps) if native_fps > 0 and total_frames > 0 else 0.0

        step = max(1, int(round(native_fps / max(self.sample_fps, 0.5))))
        frames_with_ts: List[Tuple[float, np.ndarray]] = []

        frame_idx = 0
        while True:
            ok, frame = cap.read()
            if not ok or frame is None:
                break
            if frame_idx % step == 0:
                resized = cv2.resize(frame, self.target_size, interpolation=cv2.INTER_AREA)
                ts = float(frame_idx / native_fps) if native_fps > 0 else float(len(frames_with_ts))
                frames_with_ts.append((ts, resized))
                if len(frames_with_ts) >= max_segments * max(1, int(self.sample_fps * self.segment_seconds)):
                    break
            frame_idx += 1

        cap.release()
        if duration <= 0.0 and frames_with_ts:
            duration = frames_with_ts[-1][0] + (1.0 / self.sample_fps)

        frames_per_segment = max(2, int(round(self.sample_fps * self.segment_seconds)))
        segments: List[SampledSegment] = []
        for idx in range(0, len(frames_with_ts), frames_per_segment):
            chunk = frames_with_ts[idx : idx + frames_per_segment]
            if not chunk:
                continue
            start_s = round(chunk[0][0], 2)
            end_s = round(max(chunk[-1][0] + 0.5, start_s + 1.0), 2)
            segments.append(
                SampledSegment(
                    segment_index=len(segments),
                    start_seconds=start_s,
                    end_seconds=end_s,
                    frames=[item[1] for item in chunk],
                )
            )

        meta = {
            "native_fps": native_fps,
            "duration_seconds": round(duration, 2),
            "sampled_frames": len(frames_with_ts),
            "segment_count": len(segments),
        }
        return segments, meta


DictMeta = dict
