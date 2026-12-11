import { useCallback, useEffect, useRef, useState } from 'react';
import { gestureService } from '../services/gestureService';
import {
  GestureControlState,
  PlayerGestureAction,
  SupportedGestureName,
} from '../types/gesture';

interface UseGestureRecognitionOptions {
  onPlay: () => void;
  onPause: () => void;
  onNextCandidate: () => void;
  onPreviousCandidate: () => void;
  stableFramesRequired?: number;
  cooldownMs?: number;
  minConfidence?: number;
}

export function useGestureRecognition({
  onPlay,
  onPause,
  onNextCandidate,
  onPreviousCandidate,
  stableFramesRequired = 4,
  cooldownMs = 1500,
  minConfidence = 0.65,
}: UseGestureRecognitionOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stableCountRef = useRef<{ gesture: SupportedGestureName; count: number }>({
    gesture: 'None',
    count: 0,
  });
  const lastTriggeredRef = useRef<{ gesture: SupportedGestureName; time: number }>({
    gesture: 'None',
    time: 0,
  });

  // Gesture Assist is strictly OFF by default; camera permission requested only on enable
  const [state, setState] = useState<GestureControlState>({
    enabled: false,
    cameraActive: false,
    modelLoading: false,
    permissionStatus: typeof navigator !== 'undefined' && navigator.mediaDevices ? 'prompt' : 'unsupported',
    recognizedGesture: 'None',
    confidence: 0,
    lastAction: 'IDLE',
    errorMessage: null,
  });

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setState((prev) => ({
      ...prev,
      enabled: false,
      cameraActive: false,
      recognizedGesture: 'None',
      confidence: 0,
    }));
  }, []);

  const executePlayerAction = useCallback(
    (action: PlayerGestureAction) => {
      if (action === 'PLAY_VIDEO') onPlay();
      else if (action === 'PAUSE_VIDEO') onPause();
      else if (action === 'NEXT_CANDIDATE') onNextCandidate();
      else if (action === 'PREVIOUS_CANDIDATE') onPreviousCandidate();
    },
    [onPlay, onPause, onNextCandidate, onPreviousCandidate]
  );

  const startLoop = useCallback(() => {
    const step = () => {
      const videoEl = videoRef.current;
      if (!videoEl || !streamRef.current) return;

      if (videoEl.readyState >= 2) {
        let res: ReturnType<typeof gestureService.recognizeFrame>;
        try {
          res = gestureService.recognizeFrame(videoEl, performance.now());
        } catch (error: any) {
          setState((prev) => ({
            ...prev,
            errorMessage: error?.message || 'Gesture recognition stopped unexpectedly. Disable and re-enable Gesture Assist.',
          }));
          stopCamera();
          return;
        }
        if (res.gesture !== 'None' && res.confidence >= minConfidence) {
          if (stableCountRef.current.gesture === res.gesture) {
            stableCountRef.current.count += 1;
          } else {
            stableCountRef.current = { gesture: res.gesture, count: 1 };
          }

          const now = Date.now();
          const cooldownElapsed = now - lastTriggeredRef.current.time >= cooldownMs;
          const isNewOrCooled =
            lastTriggeredRef.current.gesture !== res.gesture || cooldownElapsed;

          if (stableCountRef.current.count >= stableFramesRequired && isNewOrCooled) {
            lastTriggeredRef.current = { gesture: res.gesture, time: now };
            stableCountRef.current.count = 0;
            setState((prev) => ({
              ...prev,
              recognizedGesture: res.gesture,
              confidence: res.confidence,
              lastAction: res.action,
            }));
            executePlayerAction(res.action);
          } else {
            setState((prev) => ({
              ...prev,
              recognizedGesture: res.gesture,
              confidence: res.confidence,
            }));
          }
        } else {
          stableCountRef.current = { gesture: 'None', count: 0 };
          setState((prev) =>
            prev.recognizedGesture !== 'None'
              ? { ...prev, recognizedGesture: 'None', confidence: 0 }
              : prev
          );
        }
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [cooldownMs, executePlayerAction, minConfidence, stableFramesRequired, stopCamera]);

  const toggleGestureAssist = useCallback(async () => {
    if (state.enabled) {
      stopCamera();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setState((prev) => ({
        ...prev,
        permissionStatus: 'unsupported',
        errorMessage: 'Browser MediaDevices API is unavailable in this environment.',
      }));
      return;
    }

    setState((prev) => ({ ...prev, modelLoading: true, errorMessage: null }));
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      await gestureService.initialize();

      setState((prev) => ({
        ...prev,
        enabled: true,
        cameraActive: true,
        modelLoading: false,
        permissionStatus: 'granted',
        errorMessage: null,
      }));
      startLoop();
    } catch (err: any) {
      stopCamera();
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setState((prev) => ({
        ...prev,
        enabled: false,
        cameraActive: false,
        modelLoading: false,
        permissionStatus: denied ? 'denied' : prev.permissionStatus,
        errorMessage: denied
          ? 'Webcam permission was denied. Normal mouse and keyboard controls remain active.'
          : err?.message || 'Unable to initialize local MediaPipe Gesture Recognizer.',
      }));
    }
  }, [startLoop, state.enabled, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return {
    videoRef,
    state,
    toggleGestureAssist,
    stopCamera,
  };
}
