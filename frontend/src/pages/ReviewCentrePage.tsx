import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { AuditLogEntry, Incident, ReviewDecision } from '../types';
import { GesturePanel } from '../components/gesture/GesturePanel';
import { useGestureRecognition } from '../hooks/useGestureRecognition';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Film,
  Info,
  Clock,
  FileText,
  ShieldCheck,
} from 'lucide-react';

export const ReviewCentrePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { incidents, videos, refreshIncidents } = useData();
  const { hasRole } = useAuth();

  const [filterMode, setFilterMode] = useState<'PENDING' | 'ALL'>('PENDING');
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [contextMode, setContextMode] = useState<'FULL_VIDEO' | 'EVIDENCE_CLIP'>('FULL_VIDEO');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [auditHistory, setAuditHistory] = useState<AuditLogEntry[]>([]);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const candidateList = useMemo(() => {
    const vidParam = searchParams.get('videoId');
    let list = incidents;
    if (vidParam) {
      list = list.filter((i) => i.video_id === vidParam);
    }
    if (filterMode === 'PENDING') {
      const pending = list.filter((i) => i.status === 'PENDING_REVIEW');
      return pending.length > 0 ? pending : list;
    }
    return list;
  }, [incidents, filterMode, searchParams]);

  useEffect(() => {
    const incId = searchParams.get('incidentId');
    if (incId) {
      const found = incidents.find((i) => i.id === incId);
      if (found) {
        setSelectedIncident(found);
        return;
      }
    }
    if (!selectedIncident && candidateList.length > 0) {
      setSelectedIncident(candidateList[0]);
    } else if (selectedIncident) {
      const refreshed = incidents.find((i) => i.id === selectedIncident.id);
      if (refreshed) setSelectedIncident(refreshed);
    }
  }, [candidateList, incidents, searchParams, selectedIncident]);

  useEffect(() => {
    if (!selectedIncident) return;
    api
      .getAuditLogs({ limit: 100 })
      .then((logs) => setAuditHistory(logs.filter((l) => l.entity_id === selectedIncident.id)))
      .catch(() => setAuditHistory([]));
  }, [selectedIncident?.id, selectedIncident?.updated_at]);

  const activeVideo = useMemo(
    () => (selectedIncident?.video_id ? videos.find((v) => v.id === selectedIncident.video_id) : undefined),
    [selectedIncident, videos]
  );

  const mediaUrl = useMemo(() => {
    if (!selectedIncident) return '';
    if (contextMode === 'EVIDENCE_CLIP' && selectedIncident.signed_clip_url) {
      return selectedIncident.signed_clip_url;
    }
    if (activeVideo?.signed_stream_url) return activeVideo.signed_stream_url;
    if (selectedIncident.signed_clip_url) return selectedIncident.signed_clip_url;
    return '';
  }, [activeVideo, contextMode, selectedIncident]);

  const handlePlay = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  }, []);

  const handlePause = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  }, []);

  const jumpToCandidateStart = useCallback(
    (inc?: Incident | null) => {
      const target = inc || selectedIncident;
      if (!target || !videoRef.current) return;
      const seekTo = contextMode === 'EVIDENCE_CLIP' ? 0 : Math.max(0, target.start_seconds);
      videoRef.current.currentTime = seekTo;
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    },
    [contextMode, selectedIncident]
  );

  const replayRelevantSegment = useCallback(() => {
    if (!selectedIncident || !videoRef.current) return;
    const start = contextMode === 'EVIDENCE_CLIP' ? 0 : Math.max(0, selectedIncident.start_seconds - 1.5);
    videoRef.current.currentTime = start;
    videoRef.current.play().catch(() => {});
    setIsPlaying(true);
  }, [contextMode, selectedIncident]);

  const selectAdjacentCandidate = useCallback(
    (direction: 1 | -1) => {
      if (candidateList.length === 0) return;
      const currIdx = selectedIncident ? candidateList.findIndex((c) => c.id === selectedIncident.id) : 0;
      const nextIdx = (currIdx + direction + candidateList.length) % candidateList.length;
      setSelectedIncident(candidateList[nextIdx]);
    },
    [candidateList, selectedIncident]
  );

  const gesture = useGestureRecognition({
    onPlay: handlePlay,
    onPause: handlePause,
    onNextCandidate: () => selectAdjacentCandidate(1),
    onPreviousCandidate: () => selectAdjacentCandidate(-1),
  });

  const handleDecision = async (decision: ReviewDecision) => {
    if (!selectedIncident) return;
    setFeedback(null);
    if (decision === 'DISMISS' && notes.trim().length < 3) {
      setFeedback({ type: 'err', text: 'An explanatory review note is required when dismissing a candidate.' });
      return;
    }
    try {
      setSubmitting(true);
      const updated = await api.submitReview(selectedIncident.id, decision, notes.trim() || undefined);
      setSelectedIncident(updated);
      setNotes('');
      await refreshIncidents();
      setFeedback({
        type: 'ok',
        text: `Review recorded: ${decision} (${updated.status}). This is an application review status, not a legal finding.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Failed to record review decision.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            Human Review Centre
          </h1>
          <p className="text-xs text-slate-400">
            Examine AI candidate timestamps against surrounding CCTV context and record human review decisions.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => setFilterMode('PENDING')}
            className={`px-3 py-1.5 rounded font-semibold ${
              filterMode === 'PENDING' ? 'bg-blue-600 text-white' : 'bg-[#111827] text-slate-400 border border-[#1E293B]'
            }`}
          >
            Pending Queue
          </button>
          <button
            onClick={() => setFilterMode('ALL')}
            className={`px-3 py-1.5 rounded font-semibold ${
              filterMode === 'ALL' ? 'bg-blue-600 text-white' : 'bg-[#111827] text-slate-400 border border-[#1E293B]'
            }`}
          >
            All Candidates ({incidents.length})
          </button>
        </div>
      </div>

      {/* 3-Column Top Section: LEFT PANEL | CENTRE PANEL | RIGHT PANEL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT PANEL: Pending Incident Candidates */}
        <div className="lg:col-span-3 bg-[#111827] border border-[#1E293B] rounded-lg flex flex-col max-h-[600px]">
          <div className="px-3.5 py-2.5 border-b border-[#1E293B] bg-[#0A0F1E] flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
              Candidates ({candidateList.length})
            </span>
          </div>
          <div className="overflow-y-auto p-2.5 space-y-2 flex-1">
            {candidateList.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-500">
                No candidate incidents available.
              </div>
            ) : (
              candidateList.map((inc) => {
                const active = selectedIncident?.id === inc.id;
                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => setSelectedIncident(inc)}
                    className={`w-full text-left p-2.5 rounded-md border transition-colors ${
                      active
                        ? 'bg-blue-950/50 border-blue-500 text-white'
                        : 'bg-[#0A0F1E] border-[#1E293B] hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-mono font-bold text-blue-400">
                        {inc.incident_code || inc.id.slice(0, 8)}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                          inc.status === 'CONFIRMED'
                            ? 'bg-emerald-950 text-emerald-300'
                            : inc.status === 'DISMISSED'
                            ? 'bg-slate-800 text-slate-300'
                            : inc.status === 'INCONCLUSIVE'
                            ? 'bg-sky-950 text-sky-300'
                            : 'bg-amber-950 text-amber-300'
                        }`}
                      >
                        {inc.status}
                      </span>
                    </div>
                    <div className="text-xs font-semibold mt-1 truncate">
                      {inc.event_category.replace(/_/g, ' ')}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 flex justify-between">
                      <span>{inc.camera_id} &bull; {inc.start_seconds.toFixed(1)}s</span>
                      <span className="font-mono text-blue-300">{Math.round(inc.confidence * 100)}%</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* CENTRE PANEL: Video Evidence Viewer */}
        <div className="lg:col-span-5 bg-[#111827] border border-[#1E293B] rounded-lg overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-[#1E293B] bg-[#0A0F1E] flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
              Evidence Context Viewer
            </span>
            <div className="flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => setContextMode('FULL_VIDEO')}
                className={`px-2 py-0.5 rounded ${
                  contextMode === 'FULL_VIDEO' ? 'bg-blue-600 text-white' : 'bg-[#111827] text-slate-400'
                }`}
              >
                Full Context
              </button>
              <button
                type="button"
                onClick={() => setContextMode('EVIDENCE_CLIP')}
                className={`px-2 py-0.5 rounded ${
                  contextMode === 'EVIDENCE_CLIP' ? 'bg-blue-600 text-white' : 'bg-[#111827] text-slate-400'
                }`}
              >
                Candidate Clip
              </button>
            </div>
          </div>

          <div className="aspect-video bg-black flex items-center justify-center relative">
            {mediaUrl ? (
              <video
                ref={videoRef}
                src={mediaUrl}
                controls
                onTimeUpdate={() => videoRef.current && setCurrentTime(videoRef.current.currentTime)}
                onLoadedMetadata={() =>
                  videoRef.current && setDuration(videoRef.current.duration || activeVideo?.duration_seconds || 30)
                }
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-center text-xs text-slate-500 p-6">
                <Film className="w-8 h-8 mx-auto mb-2 text-slate-700" />
                {selectedIncident?.source === 'MANUAL_DEMO_EVENT'
                  ? 'Synthetic drill event (no underlying CCTV video file).'
                  : 'Select a candidate incident with video footage.'}
              </div>
            )}
          </div>

          <div className="p-3.5 space-y-3 bg-[#0A0F1E] border-t border-[#1E293B]">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={isPlaying ? handlePause : handlePlay}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-2.5 py-1 rounded flex items-center gap-1 font-semibold"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => jumpToCandidateStart()}
                  className="bg-[#111827] hover:bg-[#1E293B] border border-[#1E293B] text-slate-200 px-2.5 py-1 rounded font-medium"
                >
                  Jump to Start
                </button>
                <button
                  type="button"
                  onClick={replayRelevantSegment}
                  className="bg-[#111827] hover:bg-[#1E293B] border border-[#1E293B] text-slate-200 px-2.5 py-1 rounded flex items-center gap-1 font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Replay Segment
                </button>
              </div>
              <span className="font-mono text-slate-300">
                {currentTime.toFixed(1)}s / {(duration || 0).toFixed(1)}s
              </span>
            </div>

            {/* Interactive Timeline Bar */}
            <div className="relative h-7 bg-[#111827] border border-[#1E293B] rounded overflow-hidden">
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white z-20"
                style={{ left: `${Math.min(100, (currentTime / Math.max(duration, 1)) * 100)}%` }}
              />
              {selectedIncident && (
                <div
                  onClick={() => jumpToCandidateStart()}
                  className="absolute top-1 bottom-1 bg-blue-500/70 border border-blue-300 rounded cursor-pointer z-10 flex items-center justify-center text-[10px] font-bold text-white"
                  style={{
                    left: `${(selectedIncident.start_seconds / Math.max(duration, selectedIncident.end_seconds, 10)) * 100}%`,
                    width: `${Math.max(
                      6,
                      ((selectedIncident.end_seconds - selectedIncident.start_seconds) /
                        Math.max(duration, selectedIncident.end_seconds, 10)) *
                        100
                    )}%`,
                  }}
                >
                  {selectedIncident.start_seconds.toFixed(1)}s
                </div>
              )}
            </div>

            {/* Evidence Thumbnails / References */}
            {selectedIncident?.signed_thumbnail_urls && selectedIncident.signed_thumbnail_urls.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  Authorized Evidence References ({selectedIncident.evidence_items?.length || 0})
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {selectedIncident.signed_thumbnail_urls.map((url, idx) => (
                    <img
                      key={idx}
                      src={url}
                      alt={`Evidence keyframe ${idx + 1}`}
                      className="h-16 w-full object-cover rounded border border-[#1E293B]"
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: AI Explanation & Reviewer Decisions */}
        <div className="lg:col-span-4 bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-4">
          {selectedIncident ? (
            <>
              <div className="flex items-center justify-between border-b border-[#1E293B] pb-2.5">
                <div>
                  <span className="text-[10px] uppercase font-bold text-blue-400 block">
                    AI Candidate Observation
                  </span>
                  <h2 className="text-sm font-bold text-white">
                    {selectedIncident.event_category.replace(/_/g, ' ')}
                  </h2>
                </div>
                <span className="text-xs font-mono bg-blue-950/60 border border-blue-500/30 text-blue-300 px-2 py-1 rounded">
                  Score: {Math.round(selectedIncident.confidence * 100)}%
                </span>
              </div>

              <div className="bg-amber-950/40 border border-amber-800/50 rounded p-2.5 text-[11px] text-amber-200 flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Model confidence is not proof.</strong> An anomaly score indicates visual deviation only;
                  a human reviewer must inspect footage before confirming.
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-2">
                  <span className="text-[10px] text-slate-500 uppercase block">Model Version</span>
                  <span className="font-mono text-slate-200">{selectedIncident.model_version}</span>
                </div>
                <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-2">
                  <span className="text-[10px] text-slate-500 uppercase block">Candidate Window</span>
                  <span className="font-mono text-slate-200">
                    {selectedIncident.start_seconds.toFixed(1)}s - {selectedIncident.end_seconds.toFixed(1)}s
                  </span>
                </div>
              </div>

              <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3 text-xs space-y-1.5">
                <span className="text-[10px] font-bold uppercase text-blue-400 block">
                  Model-Generated Explanation
                </span>
                <p className="text-slate-200 leading-relaxed">{selectedIncident.description}</p>
                <p className="text-[11px] text-slate-400 pt-1 border-t border-[#1E293B]">
                  Uncertainty: {selectedIncident.uncertainty_notes}
                </p>
              </div>

              {feedback && (
                <div
                  className={`p-2.5 rounded text-xs border ${
                    feedback.type === 'ok'
                      ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                      : 'bg-red-950/60 border-red-800 text-red-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {/* Human Decision Controls */}
              <div className="space-y-2.5 pt-2 border-t border-[#1E293B]">
                <label className="block text-[10px] font-bold uppercase text-slate-400">
                  Reviewer Explanatory Note (Mandatory for Dismiss)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe what is actually visible in the footage..."
                  className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded p-2 text-xs text-white focus:outline-none focus:border-blue-500"
                />

                {hasRole(['REVIEWER', 'ADMIN', 'OPERATOR']) ? (
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('CONFIRM')}
                      className="flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2 rounded transition-colors disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('DISMISS')}
                      className="flex items-center justify-center gap-1 bg-slate-700 hover:bg-slate-600 text-white font-semibold py-2 rounded transition-colors disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Dismiss
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('INCONCLUSIVE')}
                      className="flex items-center justify-center gap-1 bg-sky-700 hover:bg-sky-600 text-white font-semibold py-2 rounded transition-colors disabled:opacity-50"
                    >
                      <HelpCircle className="w-3.5 h-3.5" /> Inconclusive
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Read-only role: Reviewer, Operator, or Admin privileges required to submit decisions.
                  </p>
                )}

                <div className="text-[10px] text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                  A confirmed review is an application status, not a legal finding.
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-16 text-xs text-slate-500">
              Select a candidate from the left panel to inspect AI observations and record a decision.
            </div>
          )}
        </div>
      </div>

      {/* Optional Gesture Assist Bar */}
      <GesturePanel
        videoRef={gesture.videoRef}
        state={gesture.state}
        onToggle={gesture.toggleGestureAssist}
      />

      {/* BOTTOM PANEL: Review History & Audit Events */}
      <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-blue-400 flex items-center gap-2">
            <Clock className="w-4 h-4" /> Human Review History & Audit Trail
          </h3>
          {selectedIncident && (
            <a
              href={`/api/v1/incidents/${selectedIncident.id}/report`}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-blue-400 hover:underline flex items-center gap-1"
            >
              <FileText className="w-3.5 h-3.5" /> Export Printable Record
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase text-slate-400 block">
              Recorded Reviewer Decisions ({selectedIncident?.reviews?.length || 0})
            </span>
            {!selectedIncident || !selectedIncident.reviews?.length ? (
              <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3 text-xs text-slate-500">
                No reviewer decisions submitted yet for this candidate.
              </div>
            ) : (
              selectedIncident.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3 text-xs space-y-1"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-blue-300">{rev.decision}</span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {new Date(rev.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-slate-300">
                    Reviewer: <strong>{rev.reviewer_name}</strong> ({rev.reviewer_username})
                  </div>
                  {rev.notes && <p className="text-slate-400 text-[11px]">Note: {rev.notes}</p>}
                </div>
              ))
            )}
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase text-slate-400 block">
              Audit Events ({auditHistory.length})
            </span>
            {auditHistory.length === 0 ? (
              <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3 text-xs text-slate-500">
                No audit events logged for this entity yet.
              </div>
            ) : (
              auditHistory.map((log) => (
                <div
                  key={log.id}
                  className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3 text-xs space-y-1"
                >
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-200">{log.action}</span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Actor: {log.user_id} ({log.user_role}) &bull; Outcome: {log.outcome}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
