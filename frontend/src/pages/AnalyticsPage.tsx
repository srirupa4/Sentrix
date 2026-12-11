import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { AnalyticsSummary } from '../types';
import { useData } from '../context/DataContext';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Download, RefreshCw, Info } from 'lucide-react';

const COLORS = ['#3B82F6', '#10B981', '#64748B', '#38BDF8', '#F59E0B'];

export const AnalyticsPage: React.FC = () => {
  const { cameras } = useData();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [modelPerf, setModelPerf] = useState<any>(null);
  const [cameraFilter, setCameraFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (cameraFilter) params.camera_id = cameraFilter;
      if (statusFilter) params.status = statusFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (modelFilter) params.model_version = modelFilter;

      const [sumRes, perfRes] = await Promise.all([
        api.getAnalyticsSummary(params),
        api.getModelPerformance(),
      ]);
      setSummary(sumRes);
      setModelPerf(perfRes);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [cameraFilter, statusFilter, categoryFilter, modelFilter]);

  const evalReport = modelPerf?.latest_evaluation_report;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Analytics & Reports</h1>
          <p className="text-xs text-slate-400 mt-1">
            Operational reviewer activity kept strictly separate from held-out PyTorch model evaluation metrics.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <a
            href={api.exportReviewSummaryUrl('csv')}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-3 py-2 rounded-md"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </a>
          <a
            href={api.exportReviewSummaryUrl('json')}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 bg-[#111827] hover:bg-[#1E293B] border border-[#1E293B] text-slate-200 font-semibold px-3 py-2 rounded-md"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </a>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <select
          value={cameraFilter}
          onChange={(e) => setCameraFilter(e.target.value)}
          className="bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
        >
          <option value="">All Cameras</option>
          {cameras.map((c) => (
            <option key={c.id} value={c.id}>{c.id}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
        >
          <option value="">All Review Statuses</option>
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
          <option value="">All Categories</option>
          <option value="GENERAL_VIDEO_ANOMALY">General Video Anomaly</option>
          <option value="UNUSUAL_CROWD_CONGESTION">Crowd Congestion</option>
          <option value="POSSIBLE_FALL_OR_DISTRESS">Possible Fall / Distress</option>
          <option value="BLOCKED_WALKWAY">Blocked Walkway</option>
          <option value="ROAD_SAFETY_CONFLICT">Road-Safety Conflict</option>
        </select>

        <input
          type="text"
          placeholder="Filter model version..."
          value={modelFilter}
          onChange={(e) => setModelFilter(e.target.value)}
          className="bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
        />
      </div>

      {/* Section 1: Operational Video & Reviewer Activity Metrics */}
      {summary && (
        <div className="space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-blue-400">
            1. Operational Processing & Human Reviewer Activity
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
            {[
              { label: 'Uploaded Videos', val: summary.video_metrics.total_uploaded_videos },
              { label: 'Processed Videos', val: summary.video_metrics.total_processed_videos },
              { label: 'Candidates', val: summary.reviewer_activity_metrics.total_candidate_incidents },
              { label: 'Confirmed', val: summary.reviewer_activity_metrics.confirmed_candidates },
              { label: 'Dismissed', val: summary.reviewer_activity_metrics.dismissed_candidates },
              { label: 'Inconclusive', val: summary.reviewer_activity_metrics.inconclusive_candidates },
              { label: 'Failed Jobs', val: summary.video_metrics.processing_failures },
              { label: 'Avg Latency', val: `${summary.video_metrics.average_processing_time_ms.toFixed(0)}ms` },
            ].map((item) => (
              <div key={item.label} className="bg-[#111827] border border-[#1E293B] rounded-lg p-3">
                <div className="text-[10px] uppercase text-slate-400 font-semibold">{item.label}</div>
                <div className="text-lg font-bold text-white mt-1">{item.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
              <h3 className="text-xs font-bold uppercase text-slate-300 mb-3">
                Candidates by Category
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.breakdowns.by_category}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="category" stroke="#94A3B8" fontSize={10} />
                    <YAxis stroke="#94A3B8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0A0F1E', borderColor: '#1E293B' }} />
                    <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
              <h3 className="text-xs font-bold uppercase text-slate-300 mb-3">
                Reviewer Decision Breakdown
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.breakdowns.by_status}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label
                    >
                      {summary.breakdowns.by_status.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#0A0F1E', borderColor: '#1E293B' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Separate AI Model Evaluation Metrics */}
      <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-blue-400">
            2. AI Model Evaluation Metrics (Held-Out Benchmark Only)
          </h2>
          <button
            onClick={fetchData}
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3 text-xs text-slate-300 flex items-start gap-2">
          <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
          <span>{modelPerf?.disclaimer}</span>
        </div>

        {evalReport ? (
          <div className="space-y-3">
            <div className="text-xs text-slate-300">
              Dataset: <strong>{evalReport.dataset_evaluated}</strong> &bull; Model:{' '}
              <span className="font-mono text-blue-400">{evalReport.model_version}</span>
              {evalReport.is_synthetic_benchmark && (
                <span className="ml-2 px-2 py-0.5 rounded bg-amber-950 text-amber-300 text-[10px] font-bold">
                  SYNTHETIC BENCHMARK (UCF-CRIME RAW NOT MOUNTED)
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3">
                <span className="text-[10px] uppercase text-slate-400 block">ROC-AUC</span>
                <span className="text-lg font-bold text-blue-400">{evalReport.metrics.roc_auc}</span>
              </div>
              <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3">
                <span className="text-[10px] uppercase text-slate-400 block">Precision</span>
                <span className="text-lg font-bold text-white">{evalReport.metrics.precision}</span>
              </div>
              <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3">
                <span className="text-[10px] uppercase text-slate-400 block">Recall</span>
                <span className="text-lg font-bold text-white">{evalReport.metrics.recall}</span>
              </div>
              <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3">
                <span className="text-[10px] uppercase text-slate-400 block">F1-Score</span>
                <span className="text-lg font-bold text-white">{evalReport.metrics.f1_score}</span>
              </div>
              <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3">
                <span className="text-[10px] uppercase text-slate-400 block">False Positive Rate</span>
                <span className="text-lg font-bold text-amber-300">{evalReport.metrics.false_positive_rate}</span>
              </div>
              <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3">
                <span className="text-[10px] uppercase text-slate-400 block">Latency / Seg</span>
                <span className="text-lg font-bold text-sky-300">
                  {evalReport.metrics.processing_latency_ms_per_segment}ms
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-500 py-4">
            {loading ? 'Loading evaluation report...' : 'No held-out evaluation report generated yet. Run evaluation in Admin > Model Versions.'}
          </div>
        )}
      </div>
    </div>
  );
};
