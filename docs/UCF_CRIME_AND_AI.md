# UCF-Crime Integration, PyTorch Baseline & Gesture Assist

## UCF-Crime Dataset Setup
- Paper: *Real-World Anomaly Detection in Surveillance Videos* (Sultani, Chen, Shah, CVPR 2018).
- Official page: https://www.crcv.ucf.edu/research/real-world-anomaly-detection-in-surveillance-videos/
- Place the locally extracted dataset outside the repository (configured via `UCF_CRIME_ROOT_DIR` or Admin > UCF-Crime Dataset).
- `ai/datasets/ucf_crime.py` checks `Anomaly_Train_Corrected.txt` / `Anomaly_Train_Fixed.txt` / `Anomaly_Train.txt`, `Anomaly_Test.txt`, and `Temporal_Anomaly_Annotation_for_Testing_Videos.txt`.
- Corrupted/duplicate entries from `Anomaly_Train.txt` and malformed annotation lines are reported cleanly in the manifest (`ai/datasets/manifests/ucf_crime_manifest.json`).
- Violent or weapon categories (`Abuse`, `Arson`, `Assault`, `Explosion`, `Fighting`, `Robbery`, `Shooting`) are flagged `excluded_for_safety: true` and excluded from inference and UI demonstrations.

## Gesture Assist (MediaPipe)
- Implemented in `frontend/src/hooks/useGestureRecognition.ts` and `frontend/src/services/gestureService.ts` using `@mediapipe/tasks-vision`.
- OFF by default; requests webcam permission only when enabled by the reviewer.
- Runs 100% locally in the browser; never stores or uploads webcam frames.
- Requires 4 consecutive stable frames and enforces a 1500ms cooldown per action.
- Mappings:
  - `Open_Palm` -> Play video
  - `Closed_Fist` -> Pause video
  - `Thumb_Up` -> Next candidate
  - `Thumb_Down` -> Previous candidate
  - `Victory` -> Enable / disable Gesture Assist
