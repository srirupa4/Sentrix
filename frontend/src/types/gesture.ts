export type SupportedGestureName =
  | 'Open_Palm'
  | 'Closed_Fist'
  | 'Thumb_Up'
  | 'Thumb_Down'
  | 'Victory'
  | 'None';

export type PlayerGestureAction =
  | 'PLAY_VIDEO'
  | 'PAUSE_VIDEO'
  | 'NEXT_CANDIDATE'
  | 'PREVIOUS_CANDIDATE'
  | 'TOGGLE_GESTURE_ASSIST'
  | 'IDLE';

export type WebcamPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

export interface GestureCommandEvent {
  gesture: SupportedGestureName;
  action: PlayerGestureAction;
  confidence: number;
  timestamp: number;
}

export interface GestureControlState {
  enabled: boolean;
  cameraActive: boolean;
  modelLoading: boolean;
  permissionStatus: WebcamPermissionState;
  recognizedGesture: SupportedGestureName;
  confidence: number;
  lastAction: PlayerGestureAction;
  errorMessage: string | null;
}
