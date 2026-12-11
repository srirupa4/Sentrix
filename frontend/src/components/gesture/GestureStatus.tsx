import React from 'react';
import { GestureControlState } from '../../types/gesture';
import { Camera, Hand, Activity, ShieldAlert } from 'lucide-react';

interface GestureStatusProps {
  state: GestureControlState;
}

const ACTION_LABELS: Record<string, string> = {
  PLAY_VIDEO: 'Play Video',
  PAUSE_VIDEO: 'Pause Video',
  NEXT_CANDIDATE: 'Next Candidate',
  PREVIOUS_CANDIDATE: 'Previous Candidate',
  TOGGLE_GESTURE_ASSIST: 'Toggle Gesture Assist',
  IDLE: 'Waiting for Gesture',
};

export const GestureStatus: React.FC<GestureStatusProps> = ({ state }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
      <div className="bg-[#0A0F1E] border border-[#1E293B] rounded-md p-2.5">
        <span className="text-[10px] uppercase text-slate-400 font-semibold block">Webcam Status</span>
        <div className="mt-1 flex items-center gap-1.5 font-medium text-slate-100">
          <span
            className={`w-2 h-2 rounded-full ${
              state.cameraActive ? 'bg-blue-400 animate-pulse' : 'bg-slate-600'
            }`}
          />
          <span>{state.cameraActive ? 'Camera Active' : 'Camera Off'}</span>
        </div>
        <span className="text-[10px] text-slate-500 mt-0.5 block">
          Perm: {state.permissionStatus}
        </span>
      </div>

      <div className="bg-[#0A0F1E] border border-[#1E293B] rounded-md p-2.5">
        <span className="text-[10px] uppercase text-slate-400 font-semibold block">Recognised Gesture</span>
        <div className="mt-1 flex items-center gap-1.5 font-semibold text-blue-400">
          <Hand className="w-3.5 h-3.5" />
          <span className="truncate">{state.recognizedGesture.replace(/_/g, ' ')}</span>
        </div>
      </div>

      <div className="bg-[#0A0F1E] border border-[#1E293B] rounded-md p-2.5">
        <span className="text-[10px] uppercase text-slate-400 font-semibold block">Gesture Confidence</span>
        <div className="mt-1 font-mono font-bold text-slate-100">
          {Math.round(state.confidence * 100)}%
        </div>
      </div>

      <div className="bg-[#0A0F1E] border border-[#1E293B] rounded-md p-2.5">
        <span className="text-[10px] uppercase text-slate-400 font-semibold block">Player Action</span>
        <div className="mt-1 flex items-center gap-1.5 font-medium text-sky-300">
          <Activity className="w-3.5 h-3.5" />
          <span className="truncate">{ACTION_LABELS[state.lastAction] || state.lastAction}</span>
        </div>
      </div>
    </div>
  );
};
