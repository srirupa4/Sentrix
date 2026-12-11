import React from 'react';
import { GestureCamera } from './GestureCamera';
import { GestureStatus } from './GestureStatus';
import { GestureControlState } from '../../types/gesture';
import { Hand, Power, AlertCircle, ShieldCheck } from 'lucide-react';

interface GesturePanelProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  state: GestureControlState;
  onToggle: () => void;
  compact?: boolean;
}

export const GesturePanel: React.FC<GesturePanelProps> = ({
  videoRef,
  state,
  onToggle,
  compact = false,
}) => {
  return (
    <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-md bg-blue-950/60 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <Hand className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100">
              Gesture Assist (Playback Control)
            </h3>
            <p className="text-[11px] text-slate-400">
              Local MediaPipe Gesture Recognizer &bull; Never confirms or escalates incidents
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggle}
          disabled={state.modelLoading}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
            state.enabled
              ? 'bg-blue-600 hover:bg-blue-500 text-white'
              : 'bg-[#0A0F1E] hover:bg-[#1E293B] text-slate-200 border border-[#1E293B]'
          }`}
        >
          <Power className="w-3.5 h-3.5" />
          {state.modelLoading
            ? 'Loading Model...'
            : state.enabled
            ? 'Disable Gesture Assist'
            : 'Enable Gesture Assist'}
        </button>
      </div>

      {state.errorMessage && (
        <div className="bg-red-950/50 border border-red-800/60 rounded-md p-2.5 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
          <span>{state.errorMessage}</span>
        </div>
      )}

      <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-3'} gap-3 items-start`}>
        <div className={compact ? '' : 'md:col-span-1'}>
          <GestureCamera videoRef={videoRef} cameraActive={state.cameraActive} />
        </div>
        <div className={`${compact ? '' : 'md:col-span-2'} space-y-3`}>
          <GestureStatus state={state} />
          <div className="bg-[#0A0F1E] border border-[#1E293B] rounded-md p-3 text-[11px] text-slate-300 space-y-1.5">
            <div className="font-semibold text-blue-400 uppercase text-[10px]">
              Mapped Playback Commands (Stable-Frame + 1.5s Cooldown)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-slate-400">
              <span><strong className="text-slate-200">Open Palm:</strong> Play</span>
              <span><strong className="text-slate-200">Closed Fist:</strong> Pause</span>
              <span><strong className="text-slate-200">Thumb Up:</strong> Next Candidate</span>
              <span><strong className="text-slate-200">Thumb Down:</strong> Prev Candidate</span>
              <span><strong className="text-slate-200">Victory:</strong> Toggle Assist</span>
            </div>
            <div className="pt-1 flex items-center gap-1.5 text-[10px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              Webcam frames stay strictly on-device; mouse & keyboard controls remain active.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
