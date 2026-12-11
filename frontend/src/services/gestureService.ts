import { FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision';
import { PlayerGestureAction, SupportedGestureName } from '../types/gesture';

const GESTURE_TO_ACTION: Record<SupportedGestureName, PlayerGestureAction> = {
  Open_Palm: 'PLAY_VIDEO',
  Closed_Fist: 'PAUSE_VIDEO',
  Thumb_Up: 'NEXT_CANDIDATE',
  Thumb_Down: 'PREVIOUS_CANDIDATE',
  None: 'IDLE',
};

class GestureService {
  private recognizer: GestureRecognizer | null = null;
  private loadingPromise: Promise<GestureRecognizer> | null = null;

  async initialize(): Promise<GestureRecognizer> {
    if (this.recognizer) return this.recognizer;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm'
      );
      const modelAssetPath =
        'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
      let recognizer: GestureRecognizer;
      try {
        recognizer = await GestureRecognizer.createFromOptions(vision, {
          baseOptions: { modelAssetPath, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 1,
        });
      } catch (gpuError) {
        // CPU fallback supports devices without WebGL/GPU delegate support.
        console.warn('MediaPipe GPU delegate unavailable; retrying with CPU.', gpuError);
        recognizer = await GestureRecognizer.createFromOptions(vision, {
          baseOptions: { modelAssetPath, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 1,
        });
      }
      this.recognizer = recognizer;
      return recognizer;
    })();

    try {
      return await this.loadingPromise;
    } catch (err) {
      this.loadingPromise = null;
      throw err;
    }
  }

  recognizeFrame(
    videoElement: HTMLVideoElement,
    timestampMs: number
  ): { gesture: SupportedGestureName; confidence: number; action: PlayerGestureAction } {
    if (!this.recognizer || videoElement.readyState < 2) {
      return { gesture: 'None', confidence: 0, action: 'IDLE' };
    }
    const result = this.recognizer.recognizeForVideo(videoElement, timestampMs);
    const top = result.gestures?.[0]?.[0];
    if (!top) {
      return { gesture: 'None', confidence: 0, action: 'IDLE' };
    }
    const rawName = top.categoryName as SupportedGestureName;
    const supported: SupportedGestureName =
      rawName in GESTURE_TO_ACTION ? rawName : 'None';
    return {
      gesture: supported,
      confidence: Number((top.score || 0).toFixed(3)),
      action: GESTURE_TO_ACTION[supported],
    };
  }

  mapGestureToAction(gesture: SupportedGestureName): PlayerGestureAction {
    return GESTURE_TO_ACTION[gesture] || 'IDLE';
  }
}

export const gestureService = new GestureService();
