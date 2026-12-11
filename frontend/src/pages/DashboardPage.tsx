import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import {
  Film,
  CheckCircle2,
  Cpu,
  AlertTriangle,
  XOctagon,
  UploadCloud,
  ArrowRight,
  Info,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { videos, jobs, incidents } = useData();
  const { hasRole } = useAuth();
  const navigate = useNavigate();

  const totalVideos = videos.length;
  const videosProcessed = videos.filter((v) => v.analysis_status === 'COMPLETED').length;
  const activeJobs = jobs.filter((j) => j.status === 'QUEUED' || j.status === 'RUNNING').length;
  const pendingReview = incidents.filter((i) => i.status === 'PENDING_REVIEW').length;
  const failedJobs = jobs.filter((j) => j.status === 'FAILED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            SafeGrid AI &bull; Operations Overview
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Monitor CCTV ingestion, PyTorch anomaly-scoring jobs, and human-reviewed candidate incidents.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasRole(['OPERATOR', 'ADMIN']) && (
            <button
              onClick={() => navigate('/upload')}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-3.5 py-2 rounded-md text-xs transition-colors"
            >
              <UploadCloud className="w-4 h-4" />
              Upload CCTV Video
            </button>
          )}
          <button
            onClick={() => navigate('/review')}
            className="flex items-center gap-1.5 bg-[#111827] hover:bg-[#1E293B] text-blue-400 border border-[#1E293B] font-semibold px-3.5 py-2 rounded-md text-xs transition-colors"
          >
            Open Review Centre
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 text-xs text-slate-300 flex items-start gap-3">
        <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-blue-400">HUMAN-IN-THE-LOOP MANDATE:</span>
          <p className="mt-0.5 leading-relaxed">
            AI identifies. Humans decide. SafeGrid records the evidence and decision. Anomaly scores highlight
            non-violent public-safety intervals for reviewer examination and never determine guilt.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs uppercase font-semibold">Total Videos</span>
            <Film className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-white">{totalVideos}</div>
          <div className="text-[11px] text-slate-500 mt-1">Stored in private archive</div>
        </div>

        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs uppercase font-semibold">Videos Processed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-300">{videosProcessed}</div>
          <div className="text-[11px] text-slate-500 mt-1">Completed inference</div>
        </div>

        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs uppercase font-semibold">Processing Jobs</span>
            <Cpu className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold text-sky-300">{activeJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Active queued / running</div>
        </div>

        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs uppercase font-semibold">Pending Review</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-300">{pendingReview}</div>
          <div className="text-[11px] text-slate-500 mt-1">Candidate incidents awaiting human</div>
        </div>

        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs uppercase font-semibold">Failed Jobs</span>
            <XOctagon className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-2xl font-bold text-red-300">{failedJobs}</div>
          <div className="text-[11px] text-slate-500 mt-1">Available for safe retry</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-400">
              Recent Candidate Incidents
            </h2>
            <button
              onClick={() => navigate('/timeline')}
              className="text-xs text-blue-400 hover:underline flex items-center gap-1 font-semibold"
            >
              View All ({incidents.length}) <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {incidents.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No candidate incidents yet. Upload a CCTV video or inject a demo event.
            </div>
          ) : (
            <div className="space-y-2.5">
              {incidents.slice(0, 6).map((inc) => (
                <div
                  key={inc.id}
                  onClick={() => navigate(`/review?incidentId=${inc.id}`)}
                  className="bg-[#0A0F1E] border border-[#1E293B] hover:border-blue-500/60 rounded-md p-3 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-blue-400 font-semibold">
                        {inc.incident_code || inc.id.slice(0, 8)}
                      </span>
                      <span className="text-xs font-semibold text-white truncate">
                        {inc.event_category.replace(/_/g, ' ')}
                      </span>
                      {inc.source === 'MANUAL_DEMO_EVENT' && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-950/70 text-amber-300 text-[10px] font-bold">
                          SIMULATED DEMO
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {inc.camera_id} &bull; {inc.start_seconds.toFixed(1)}s - {inc.end_seconds.toFixed(1)}s
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-xs font-mono text-slate-300">
                      {Math.round(inc.confidence * 100)}%
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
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
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-400">
              Recent Processing Jobs
            </h2>
            <button
              onClick={() => navigate('/videos')}
              className="text-xs text-blue-400 hover:underline flex items-center gap-1 font-semibold"
            >
              Video Library <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {jobs.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No background processing jobs recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {jobs.slice(0, 6).map((j) => (
                <div
                  key={j.id}
                  className="bg-[#0A0F1E] border border-[#1E293B] rounded-md p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white flex items-center gap-2">
                      <span className="font-mono text-blue-400">{j.id.slice(0, 8)}</span>
                      <span>{j.current_stage}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Video {j.video_id.slice(0, 8)} &bull; Retries: {j.retry_count}
                      {j.latency_ms ? ` • ${j.latency_ms.toFixed(0)}ms` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-300">{j.progress}%</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        j.status === 'COMPLETED'
                          ? 'bg-emerald-950 text-emerald-300'
                          : j.status === 'FAILED'
                          ? 'bg-red-950 text-red-300'
                          : 'bg-blue-950 text-blue-300'
                      }`}
                    >
                      {j.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
