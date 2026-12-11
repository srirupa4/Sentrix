import React, { useRef, useState } from 'react';
import { GesturePanel } from '../components/gesture/GesturePanel';
import { useGestureRecognition } from '../hooks/useGestureRecognition';
import { useData } from '../context/DataContext';
import { Play, Pause, SkipForward, SkipBack, ShieldCheck } from 'lucide-react';

export const GestureAssistPage: React.FC = () => {
  const { videos, incidents } = useData();
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const playerRef = useRef<HTMLVideoElement | null>(null);

  const currentCandidate = incidents[candidateIdx] || null;
  const activeVideo =
    videos.find((v) => v.id === currentCandidate?.video_id && v.signed_stream_url) ||
    videos.find((v) => v.signed_stream_url);

  const gesture = useGestureRecognition({
    onPlay: () => {
      playerRef.current?.play().catch(() => {});
      setIsPlaying(true);
    },
    onPause: () => {
      playerRef.current?.pause();
      setIsPlaying(false);
    },
    onNextCandidate: () => {
      if (incidents.length > 0) {
        setCandidateIdx((prev) => (prev + 1) % incidents.length);
      }
    },
    onPreviousCandidate: () => {
      if (incidents.length > 0) {
        setCandidateIdx((prev) => (prev - 1 + incidents.length) % incidents.length);
      }
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Gesture-Assisted Incident Review
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Use hand gestures to play/pause footage and move between review candidates. OFF by default; webcam frames stay local and are not stored.
        </p>
      </div>

      <GesturePanel
        videoRef={gesture.videoRef}
        state={gesture.state}
        onToggle={gesture.toggleGestureAssist}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-400">
              Controlled Playback Preview
            </h2>
            <span className="text-xs text-slate-400">
              State: <strong className="text-white">{isPlaying ? 'PLAYING' : 'PAUSED'}</strong>
            </span>
          </div>
          <div className="aspect-video bg-black rounded overflow-hidden flex items-center justify-center">
            {activeVideo?.signed_stream_url ? (
              <video
                ref={playerRef}
                src={activeVideo.signed_stream_url}
                controls
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-xs text-slate-500 p-6 text-center">
                Upload a video in Video Library to preview gesture-controlled playback.
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => playerRef.current?.play().catch(() => {})}
              className="px-3 py-1.5 rounded bg-blue-600 text-white font-semibold flex items-center gap-1"
            >
              <Play className="w-3.5 h-3.5" /> Play
            </button>
            <button
              onClick={() => playerRef.current?.pause()}
              className="px-3 py-1.5 rounded bg-[#0A0F1E] border border-[#1E293B] text-slate-200 flex items-center gap-1"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
            <button
              onClick={() => incidents.length && setCandidateIdx((p) => (p - 1 + incidents.length) % incidents.length)}
              className="px-3 py-1.5 rounded bg-[#0A0F1E] border border-[#1E293B] text-slate-200 flex items-center gap-1"
            >
              <SkipBack className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              onClick={() => incidents.length && setCandidateIdx((p) => (p + 1) % incidents.length)}
              className="px-3 py-1.5 rounded bg-[#0A0F1E] border border-[#1E293B] text-slate-200 flex items-center gap-1"
            >
              <SkipForward className="w-3.5 h-3.5" /> Next
            </button>
          </div>
        </div>

        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-blue-400">
            Selected Candidate ({incidents.length ? `${candidateIdx + 1} / ${incidents.length}` : '0'})
          </h2>
          {currentCandidate ? (
            <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-4 space-y-2 text-xs">
              <div className="font-mono text-blue-400 font-bold">
                {currentCandidate.incident_code || currentCandidate.id.slice(0, 8)}
              </div>
              <div className="text-sm font-semibold text-white">
                {currentCandidate.event_category.replace(/_/g, ' ')}
              </div>
              <p className="text-slate-300">{currentCandidate.description}</p>
              <div className="text-slate-400">
                Window: {currentCandidate.start_seconds.toFixed(1)}s - {currentCandidate.end_seconds.toFixed(1)}s
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500">No candidates available to cycle.</div>
          )}

          <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3 text-[11px] text-slate-400 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
            <span>
              Safety Guardrail: Gesture commands are strictly isolated to video playback & candidate browsing.
              Incidents can only be confirmed, dismissed, or marked inconclusive via explicit review button clicks.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
