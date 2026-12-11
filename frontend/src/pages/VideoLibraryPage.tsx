import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Film, Search, Play, RotateCcw, Trash2, Eye, UploadCloud } from 'lucide-react';

export const VideoLibraryPage: React.FC = () => {
  const { videos, jobs, cameras, refreshVideos, refreshJobs, refreshIncidents } = useData();
  const { hasRole } = useAuth();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [cameraFilter, setCameraFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  const filtered = videos.filter((v) => {
    if (cameraFilter !== 'ALL' && v.camera_id !== cameraFilter) return false;
    if (search && !v.original_filename.toLowerCase().includes(search.toLowerCase())) return false;
    if (dateFilter && !v.created_at.startsWith(dateFilter)) return false;
    return true;
  });

  const handleAnalyze = async (videoId: string) => {
    try {
      setBusyId(videoId);
      setMsg('');
      await api.analyzeVideo(videoId);
      await Promise.all([refreshVideos(), refreshJobs()]);
      setMsg('Processing job queued.');
    } catch (e: any) {
      setMsg(e.message || 'Could not start job.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRetry = async (jobId: string) => {
    try {
      setBusyId(jobId);
      setMsg('');
      await api.retryJob(jobId);
      await Promise.all([refreshVideos(), refreshJobs()]);
      setMsg('Failed job requeued safely.');
    } catch (e: any) {
      setMsg(e.message || 'Retry failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (videoId: string) => {
    if (!window.confirm('Purge video and all associated evidence from private storage?')) return;
    await api.deleteVideo(videoId);
    await Promise.all([refreshVideos(), refreshIncidents(), refreshJobs()]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">CCTV Video Library</h1>
          <p className="text-xs text-slate-400 mt-1">
            Private video archive with integrity checksums, camera bindings, and background job controls.
          </p>
        </div>
        {hasRole(['OPERATOR', 'ADMIN']) && (
          <button
            onClick={() => navigate('/upload')}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-3.5 py-2 rounded-md text-xs"
          >
            <UploadCloud className="w-4 h-4" /> Upload CCTV Video
          </button>
        )}
      </div>

      {msg && (
        <div className="bg-blue-950/60 border border-blue-500/40 rounded-md px-3.5 py-2 text-xs text-blue-200">
          {msg}
        </div>
      )}

      <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search filename..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded pl-9 pr-3 py-2 text-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={cameraFilter}
          onChange={(e) => setCameraFilter(e.target.value)}
          className="bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500"
        >
          <option value="ALL">All Cameras</option>
          {cameras.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id} &bull; {c.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500"
        />
      </div>

      <div className="bg-[#111827] border border-[#1E293B] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0F1E] border-b border-[#1E293B] text-slate-400 uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">Video & Checksum</th>
                <th className="px-4 py-3">Camera</th>
                <th className="px-4 py-3">Duration / Size</th>
                <th className="px-4 py-3">Status & Latest Job</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No videos found matching filters.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => {
                  const latestJob = jobs.find((j) => j.video_id === v.id);
                  return (
                    <tr key={v.id} className="hover:bg-[#1E293B]/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white flex items-center gap-2">
                          <Film className="w-3.5 h-3.5 text-blue-400" />
                          {v.original_filename}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                          SHA256: {v.checksum_sha256 ? v.checksum_sha256.slice(0, 16) + '...' : 'legacy'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        <div>{v.camera_id}</div>
                        <div className="text-[10px] text-slate-500">{v.camera_location}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-300">
                        <div>{v.duration_seconds ? `${v.duration_seconds.toFixed(1)}s` : '—'}</div>
                        <div className="text-[10px] text-slate-500">
                          {(v.file_size_bytes / (1024 * 1024)).toFixed(2)} MB
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            v.analysis_status === 'COMPLETED'
                              ? 'bg-emerald-950 text-emerald-300'
                              : v.analysis_status === 'FAILED'
                              ? 'bg-red-950 text-red-300'
                              : 'bg-blue-950 text-blue-300'
                          }`}
                        >
                          {v.analysis_status}
                        </span>
                        {latestJob && (
                          <div className="text-[10px] text-slate-400 mt-1">
                            Job {latestJob.progress}% ({latestJob.current_stage})
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => navigate(`/review?videoId=${v.id}`)}
                          className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-semibold"
                        >
                          <Eye className="w-3.5 h-3.5" /> Review
                        </button>
                        {hasRole(['OPERATOR', 'ADMIN']) && v.analysis_status === 'UPLOADED' && (
                          <button
                            onClick={() => handleAnalyze(v.id)}
                            disabled={busyId === v.id}
                            className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-semibold"
                          >
                            <Play className="w-3.5 h-3.5" /> Analyze
                          </button>
                        )}
                        {hasRole(['OPERATOR', 'ADMIN']) && latestJob?.status === 'FAILED' && (
                          <button
                            onClick={() => handleRetry(latestJob.id)}
                            disabled={busyId === latestJob.id}
                            className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-semibold"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Retry
                          </button>
                        )}
                        {hasRole(['OPERATOR', 'ADMIN']) && (
                          <button
                            onClick={() => handleDelete(v.id)}
                            className="inline-flex items-center gap-1 text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
