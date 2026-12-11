import React from 'react';
import { VideoOff } from 'lucide-react';

interface GestureCameraProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  cameraActive: boolean;
}

export const GestureCamera: React.FC<GestureCameraProps> = ({ videoRef, cameraActive }) => {
  return (
    <div className="relative aspect-video bg-[#060A14] border border-[#1E293B] rounded-lg overflow-hidden flex items-center justify-center">
      <video
        ref={videoRef}
        muted
        playsInline
        className={`w-full h-full object-cover scale-x-[-1] ${cameraActive ? 'block' : 'hidden'}`}
      />
      {!cameraActive && (
        <div className="text-center p-4 text-xs text-slate-400">
          <VideoOff className="w-7 h-7 mx-auto mb-1.5 text-slate-600" />
          <p className="font-medium text-slate-300">Webcam Inactive (Privacy Default)</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Local MediaPipe processing only. No frames are uploaded or stored.
          </p>
        </div>
      )}
      {cameraActive && (
        <div className="absolute top-2 left-2 bg-[#0A0F1E]/85 border border-blue-500/40 px-2 py-0.5 rounded text-[10px] font-semibold text-blue-300 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping" />
          LOCAL IN-BROWSER FEED
        </div>
      )}
    </div>
  );
};
