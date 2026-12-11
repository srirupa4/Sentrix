import { describe, expect, it } from 'vitest';
import { gestureService } from '../gestureService';

describe('gestureService playback-only mappings', () => {
  it('maps expected MediaPipe gestures to playback commands only', () => {
    expect(gestureService.mapGestureToAction('Open_Palm')).toBe('PLAY_VIDEO');
    expect(gestureService.mapGestureToAction('Closed_Fist')).toBe('PAUSE_VIDEO');
    expect(gestureService.mapGestureToAction('Thumb_Up')).toBe('NEXT_CANDIDATE');
    expect(gestureService.mapGestureToAction('Thumb_Down')).toBe('PREVIOUS_CANDIDATE');
    expect(gestureService.mapGestureToAction('Victory')).toBe('TOGGLE_GESTURE_ASSIST');
    expect(gestureService.mapGestureToAction('None')).toBe('IDLE');
  });
});
