import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { ExternalLink, FileText } from 'lucide-react';

export const IncidentTimelinePage: React.FC = () => {
  const { incidents } = useData();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const filtered = incidents.filter((inc) => {
    if (statusFilter !== 'ALL' && inc.status !== statusFilter) return false;
    if (categoryFilter !== 'ALL' && inc.event_category !== categoryFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Incident Timeline</h1>
          <p className="text-xs text-slate-400 mt-1">
            Chronological candidate incidents flagged by PyTorch anomaly scoring. Click any row to inspect in Review Centre.
          </p>
        </div>
        <div className="text-xs text-slate-300 bg-[#111827] border border-[#1E293B] px-3 py-1.5 rounded">
          Showing <strong className="text-blue-400">{filtered.length}</strong> of {incidents.length}
        </div>
      </div>

      <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
        >
          <option value="ALL">All Review Statuses</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="DISMISSED">Dismissed</option>
          <option value="INCONCLUSIVE">Inconclusive</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
        >
          <option value="ALL">All Categories</option>
          <option value="GENERAL_VIDEO_ANOMALY">General Video Anomaly</option>
          <option value="UNUSUAL_CROWD_CONGESTION">Unusual Crowd Congestion</option>
          <option value="POSSIBLE_FALL_OR_DISTRESS">Possible Fall or Distress</option>
          <option value="BLOCKED_WALKWAY">Blocked Walkway</option>
          <option value="ROAD_SAFETY_CONFLICT">Road-Safety Conflict</option>
          <option value="ENVIRONMENTAL_ANOMALY">Environmental Anomaly</option>
        </select>
      </div>

      <div className="bg-[#111827] border border-[#1E293B] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0F1E] border-b border-[#1E293B] text-slate-400 uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">ID & Category</th>
                <th className="px-4 py-3">Camera</th>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Model & Score</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No candidate incidents match filters.
                  </td>
                </tr>
              ) : (
                filtered.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => navigate(`/review?incidentId=${inc.id}`)}
                    className="hover:bg-[#1E293B]/40 cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-blue-400 font-semibold">
                          {inc.incident_code || inc.id.slice(0, 8)}
                        </span>
                        <span className="font-semibold text-white">
                          {inc.event_category.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-1 max-w-md mt-0.5">
                        {inc.description}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      <div>{inc.camera_id}</div>
                      <div className="text-[10px] text-slate-500">{inc.registered_camera_location}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-200">
                      {inc.start_seconds.toFixed(1)}s - {inc.end_seconds.toFixed(1)}s
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-blue-300 font-semibold">
                        {Math.round(inc.confidence * 100)}%
                      </div>
                      <div className="text-[10px] text-slate-500">{inc.model_version}</div>
                    </td>
                    <td className="px-4 py-3">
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
                    </td>
                    <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                      <a
                        href={`/api/v1/incidents/${inc.id}/report`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                      >
                        <FileText className="w-3.5 h-3.5" /> Report
                      </a>
                      <span className="inline-flex items-center gap-1 text-blue-400 font-semibold">
                        Review <ExternalLink className="w-3.5 h-3.5" />
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
