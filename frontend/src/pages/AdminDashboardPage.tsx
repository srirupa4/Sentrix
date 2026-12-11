import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useData } from '../context/DataContext';
import { AuditLogEntry, DatasetStatus, SystemHealth, UserProfile } from '../types';
import {
  Users,
  Video,
  Film,
  Cpu,
  Database,
  Layers,
  BarChart3,
  Bell,
  FileText,
  Shield,
  Activity,
  LayoutGrid,
  RefreshCw,
  Trash2,
  Play,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type AdminTab =
  | 'overview'
  | 'users'
  | 'cameras'
  | 'videos'
  | 'jobs'
  | 'dataset'
  | 'models'
  | 'analytics'
  | 'notifications'
  | 'audit'
  | 'privacy'
  | 'health';

export const AdminDashboardPage: React.FC = () => {
  const { videos, jobs, cameras, incidents, refreshAll } = useData();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [dataset, setDataset] = useState<DatasetStatus | null>(null);
  const [datasetRootInput, setDatasetRootInput] = useState('');
  const [models, setModels] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [sysHealth, setSysHealth] = useState<SystemHealth | null>(null);
  const [settingsMap, setSettingsMap] = useState<Record<string, any>>({});
  const [retentionDays, setRetentionDays] = useState<number>(30);
  const [feedback, setFeedback] = useState<string>('');

  const [newUser, setNewUser] = useState({ username: '', email: '', password: '', role: 'REVIEWER', display_name: '' });
  const [newCam, setNewCam] = useState({
    id: '',
    name: '',
    location_label: '',
    zone: 'Concourse',
    latitude: 12.9716,
    longitude: 77.5946,
    status: 'ONLINE',
    is_demo: true,
  });

  const loadAdminData = async () => {
    try {
      const [uRes, dRes, mRes, aRes, hRes, sRes] = await Promise.all([
        api.getUsers(),
        api.getDatasetStatus(),
        api.getModels(),
        api.getAuditLogs({ limit: 100 }),
        api.getAdminHealth(),
        api.getSettings(),
      ]);
      setUsers(uRes);
      setDataset(dRes);
      setDatasetRootInput(dRes.root_dir);
      setModels(mRes);
      setAuditLogs(aRes);
      setSysHealth(hRes);
      setSettingsMap(sRes);
      if (sRes.retention_policy?.retention_days) {
        setRetentionDays(Number(sRes.retention_policy.retention_days));
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    await api.createUser(newUser);
    setNewUser({ username: '', email: '', password: '', role: 'REVIEWER', display_name: '' });
    setFeedback('User created.');
    await loadAdminData();
  };

  const handleCreateCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    await api.createCamera(newCam);
    setNewCam({ ...newCam, id: '', name: '', location_label: '' });
    setFeedback('Camera registered.');
    await refreshAll();
  };

  const handleValidateDataset = async () => {
    setFeedback('Validating UCF-Crime directory & generating manifest...');
    const res = await api.configureDatasetRoot(datasetRootInput);
    setDataset(res);
    setFeedback(`Dataset status: ${res.validation_status}`);
  };

  const handleEvaluateModel = async () => {
    setFeedback('Running PyTorch evaluation on held-out test set...');
    const rep = await api.runModelEvaluation();
    setFeedback(
      `Evaluated ${rep.model_version}: ROC-AUC=${rep.metrics.roc_auc}, F1=${rep.metrics.f1_score} (${
        rep.is_synthetic_benchmark ? 'Synthetic Benchmark' : 'UCF-Crime'
      })`
    );
    await loadAdminData();
  };

  const handleSaveRetention = async () => {
    await api.updateSettings({
      retention_policy: { retention_days: retentionDays, auto_purge_enabled: true },
    });
    setFeedback(`Retention policy updated to ${retentionDays} days.`);
    await loadAdminData();
  };

  const handlePurgeExpired = async () => {
    const res = await api.purgeExpiredVideos();
    setFeedback(`Purged ${res.purged_videos} expired video(s) from private storage.`);
    await refreshAll();
  };

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: '1. Overview', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'users', label: '2. Users', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'cameras', label: '3. Cameras', icon: <Video className="w-3.5 h-3.5" /> },
    { id: 'videos', label: '4. Videos', icon: <Film className="w-3.5 h-3.5" /> },
    { id: 'jobs', label: '5. Jobs', icon: <Cpu className="w-3.5 h-3.5" /> },
    { id: 'dataset', label: '6. UCF-Crime Dataset', icon: <Database className="w-3.5 h-3.5" /> },
    { id: 'models', label: '7. Model Versions', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'analytics', label: '8. Analytics', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'notifications', label: '9. Notifications', icon: <Bell className="w-3.5 h-3.5" /> },
    { id: 'audit', label: '10. Audit Logs', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'privacy', label: '11. Privacy & Retention', icon: <Shield className="w-3.5 h-3.5" /> },
    { id: 'health', label: '12. System Health', icon: <Activity className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Administration Console</h1>
        <p className="text-xs text-slate-400 mt-1">
          Role-restricted configuration for users, cameras, UCF-Crime validation, PyTorch models, retention, and health.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 bg-[#111827] border border-[#1E293B] p-2 rounded-lg">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${
              tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-[#1E293B]'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="bg-blue-950/60 border border-blue-500/40 rounded p-3 text-xs text-blue-200">
          {feedback}
        </div>
      )}

      {tab === 'overview' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
            <span className="text-slate-400 uppercase text-[10px] font-bold">Users</span>
            <div className="text-2xl font-bold text-white mt-1">{users.length}</div>
          </div>
          <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
            <span className="text-slate-400 uppercase text-[10px] font-bold">Cameras</span>
            <div className="text-2xl font-bold text-white mt-1">{cameras.length}</div>
          </div>
          <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
            <span className="text-slate-400 uppercase text-[10px] font-bold">Videos / Candidates</span>
            <div className="text-2xl font-bold text-blue-400 mt-1">
              {videos.length} / {incidents.length}
            </div>
          </div>
          <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4">
            <span className="text-slate-400 uppercase text-[10px] font-bold">Active Model</span>
            <div className="text-sm font-mono font-bold text-emerald-300 mt-2">
              {sysHealth?.active_model_version || 'temporal-anomaly-v1'}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          <form onSubmit={handleCreateUser} className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-3">
            <h3 className="font-bold uppercase text-blue-400">Create User</h3>
            <input
              placeholder="Username"
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
              required
            />
            <input
              placeholder="Display Name"
              value={newUser.display_name}
              onChange={(e) => setNewUser({ ...newUser, display_name: e.target.value })}
              className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
              required
            />
            <select
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
            >
              <option value="OPERATOR">OPERATOR</option>
              <option value="REVIEWER">REVIEWER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <button type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 rounded">
              Add User
            </button>
          </form>

          <div className="lg:col-span-2 bg-[#111827] border border-[#1E293B] rounded-lg overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-[#0A0F1E] border-b border-[#1E293B] text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">Username</th>
                  <th className="px-4 py-2.5">Display Name</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]">
                {users.map((u) => (
                  <tr key={u.username}>
                    <td className="px-4 py-2.5 font-mono text-white">{u.username}</td>
                    <td className="px-4 py-2.5 text-slate-300">{u.display_name}</td>
                    <td className="px-4 py-2.5 text-blue-400 font-semibold">{u.role}</td>
                    <td className="px-4 py-2.5">{u.is_active ? 'Active' : 'Disabled'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'cameras' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          <form onSubmit={handleCreateCamera} className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-3">
            <h3 className="font-bold uppercase text-blue-400">Register Camera</h3>
            <input
              placeholder="Camera ID (e.g. CAM-05)"
              value={newCam.id}
              onChange={(e) => setNewCam({ ...newCam, id: e.target.value })}
              className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
              required
            />
            <input
              placeholder="Name"
              value={newCam.name}
              onChange={(e) => setNewCam({ ...newCam, name: e.target.value })}
              className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
              required
            />
            <input
              placeholder="Location Label"
              value={newCam.location_label}
              onChange={(e) => setNewCam({ ...newCam, location_label: e.target.value })}
              className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white"
              required
            />
            <button type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 rounded">
              Register Camera
            </button>
          </form>

          <div className="lg:col-span-2 bg-[#111827] border border-[#1E293B] rounded-lg overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-[#0A0F1E] border-b border-[#1E293B] text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">ID</th>
                  <th className="px-4 py-2.5">Name & Location</th>
                  <th className="px-4 py-2.5">Zone</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]">
                {cameras.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5 font-mono text-blue-400">{c.id}</td>
                    <td className="px-4 py-2.5 text-white">{c.name} &bull; {c.location_label}</td>
                    <td className="px-4 py-2.5 text-slate-400">{c.zone}</td>
                    <td className="px-4 py-2.5 text-emerald-300">{c.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'videos' && (
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-3 text-xs">
          <div className="flex justify-between items-center">
            <h3 className="font-bold uppercase text-blue-400">Managed Videos ({videos.length})</h3>
            <button onClick={() => navigate('/videos')} className="text-blue-400 underline">
              Open Full Video Library
            </button>
          </div>
          {videos.map((v) => (
            <div key={v.id} className="bg-[#0A0F1E] border border-[#1E293B] rounded p-2.5 flex justify-between">
              <span className="text-white">{v.original_filename} ({v.camera_id})</span>
              <span className="font-mono text-slate-400">{v.analysis_status}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'jobs' && (
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-2 text-xs">
          <h3 className="font-bold uppercase text-blue-400 mb-2">Background Processing Jobs ({jobs.length})</h3>
          {jobs.map((j) => (
            <div key={j.id} className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3 flex items-center justify-between">
              <div>
                <div className="font-mono text-white">{j.id} &bull; {j.current_stage}</div>
                <div className="text-[11px] text-slate-400">Video: {j.video_id} &bull; Progress: {j.progress}%</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-blue-300">{j.status}</span>
                {j.status === 'FAILED' && (
                  <button
                    onClick={async () => {
                      await api.retryJob(j.id);
                      await refreshAll();
                    }}
                    className="px-2 py-1 rounded bg-amber-600 text-white font-semibold"
                  >
                    Retry
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'dataset' && dataset && (
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-5 space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row justify-between gap-3">
            <div>
              <h3 className="font-bold uppercase text-blue-400">{dataset.dataset_name}</h3>
              <p className="text-slate-400 mt-0.5">
                Configure locally extracted UCF-Crime root directory, validate split files (handling Anomaly_Train.txt issues), and exclude violent/weapon classes.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded bg-blue-950 text-blue-300 font-bold self-start">
              {dataset.validation_status}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={datasetRootInput}
              onChange={(e) => setDatasetRootInput(e.target.value)}
              className="flex-1 bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-2 text-white font-mono"
              placeholder="Local path to extracted UCF-Crime directory"
            />
            <button
              onClick={handleValidateDataset}
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-4 py-2 rounded flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Save & Validate
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3">
              <span className="text-[10px] uppercase text-slate-400 block">Videos Found</span>
              <span className="text-lg font-bold text-emerald-300">{dataset.videos_found}</span>
            </div>
            <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3">
              <span className="text-[10px] uppercase text-slate-400 block">Videos Missing</span>
              <span className="text-lg font-bold text-amber-300">{dataset.videos_missing}</span>
            </div>
            <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3">
              <span className="text-[10px] uppercase text-slate-400 block">Training / Testing</span>
              <span className="text-lg font-bold text-white">
                {dataset.training_video_count} / {dataset.testing_video_count}
              </span>
            </div>
            <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3">
              <span className="text-[10px] uppercase text-slate-400 block">Safety-Excluded Classes</span>
              <span className="text-lg font-bold text-slate-300">{dataset.excluded_categories_count}</span>
            </div>
          </div>

          <div className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3 space-y-1 text-[11px] text-slate-300">
            <div><strong>Processing Status:</strong> {dataset.processing_status}</div>
            <div><strong>Excluded Violent/Weapon Categories:</strong> {dataset.excluded_categories.join(', ')}</div>
          </div>
        </div>
      )}

      {tab === 'models' && (
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-5 space-y-4 text-xs">
          <div className="flex justify-between items-center">
            <h3 className="font-bold uppercase text-blue-400">PyTorch Model Versions</h3>
            <button
              onClick={handleEvaluateModel}
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-3.5 py-1.5 rounded flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> Run Held-Out Evaluation
            </button>
          </div>
          {models.map((m) => (
            <div key={m.id} className="bg-[#0A0F1E] border border-[#1E293B] rounded p-4 space-y-2">
              <div className="flex justify-between">
                <span className="font-bold text-white">{m.name} ({m.version})</span>
                <span className="text-emerald-300 font-semibold">{m.is_active ? 'ACTIVE' : 'ARCHIVED'}</span>
              </div>
              <div className="text-slate-400">Architecture: {m.architecture} &bull; Dataset: {m.dataset_name}</div>
              {m.metrics_json && Object.keys(m.metrics_json).length > 0 && (
                <pre className="bg-[#111827] p-2 rounded text-[11px] text-blue-300 overflow-x-auto">
                  {JSON.stringify(m.metrics_json, null, 2)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'analytics' && (
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-5 text-xs space-y-3">
          <p className="text-slate-300">
            Full operational and model evaluation analytics with CSV/JSON exports are hosted in the Analytics module.
          </p>
          <button
            onClick={() => navigate('/analytics')}
            className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-4 py-2 rounded"
          >
            Open Analytics & Reports
          </button>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-5 text-xs space-y-3">
          <h3 className="font-bold uppercase text-blue-400">Notification & n8n Policy</h3>
          <pre className="bg-[#0A0F1E] border border-[#1E293B] rounded p-3 text-slate-300">
            {JSON.stringify(settingsMap.notification_policy || {}, null, 2)}
          </pre>
          <button
            onClick={() => navigate('/automation')}
            className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-4 py-2 rounded"
          >
            Open n8n Automation Console
          </button>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 text-xs space-y-2 max-h-96 overflow-y-auto">
          {auditLogs.map((l) => (
            <div key={l.id} className="bg-[#0A0F1E] border border-[#1E293B] rounded p-2.5 flex justify-between">
              <span className="text-white font-semibold">{l.action} ({l.user_id})</span>
              <span className="text-slate-400 font-mono">{new Date(l.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'privacy' && (
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-5 space-y-4 text-xs">
          <h3 className="font-bold uppercase text-blue-400">Privacy & Data Retention Controls</h3>
          <p className="text-slate-400">
            Configure video retention period and purge expired recordings & evidence clips. Webcam Gesture Assist never stores frames.
          </p>
          <div className="flex items-center gap-3">
            <label className="text-slate-300">Retention Window (days):</label>
            <input
              type="number"
              min={1}
              max={365}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="w-24 bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-1.5 text-white"
            />
            <button onClick={handleSaveRetention} className="bg-blue-600 hover:bg-blue-500 text-white px-3.5 py-1.5 rounded font-semibold">
              Save Policy
            </button>
            <button onClick={handlePurgeExpired} className="bg-red-700 hover:bg-red-600 text-white px-3.5 py-1.5 rounded font-semibold flex items-center gap-1">
              <Trash2 className="w-3.5 h-3.5" /> Purge Expired
            </button>
          </div>
        </div>
      )}

      {tab === 'health' && sysHealth && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-1">
            <span className="font-bold text-blue-400 uppercase">Database & Queue</span>
            <div>Database: <strong className="text-emerald-300">{sysHealth.database}</strong></div>
            <div>Redis / Celery: <strong className="text-slate-200">{sysHealth.redis}</strong></div>
          </div>
          <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-1">
            <span className="font-bold text-blue-400 uppercase">AI & Storage</span>
            <div>PyTorch Engine: <strong className="text-emerald-300">{sysHealth.pytorch_ready ? 'Ready' : 'Unavailable'}</strong></div>
            <div>Gemini Enrichment: <strong className="text-slate-200">{sysHealth.gemini_configured ? 'Configured' : 'Optional (Not Set)'}</strong></div>
            <div>Storage: <strong className="text-emerald-300">{sysHealth.storage}</strong></div>
          </div>
        </div>
      )}
    </div>
  );
};
