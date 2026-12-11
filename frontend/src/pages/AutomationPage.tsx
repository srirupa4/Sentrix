import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { WorkflowExecution } from '../types';
import { Workflow, Play, AlertTriangle, CheckCircle2, RefreshCw, Info } from 'lucide-react';

export const AutomationPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { incidents } = useData();
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');
  const [error, setError] = useState<string>('');

  const loadData = async () => {
    try {
      const [execs, notifs] = await Promise.all([api.getWorkflowExecutions(), api.getNotifications()]);
      setExecutions(execs);
      setNotifications(notifs);
      if (!selectedIncidentId && incidents.length > 0) {
        setSelectedIncidentId(incidents[0].id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, [incidents.length]);

  const runTest = async (workflow: string, simulateFailure = false) => {
    setFeedback('');
    setError('');
    try {
      const res = await api.testWorkflow(workflow, selectedIncidentId || undefined, simulateFailure);
      setFeedback(`Executed ${res.workflow_name} -> Status: ${res.status} (Attempt ${res.attempt_count})`);
      await loadData();
    } catch (e: any) {
      setError(e.message || 'Workflow execution blocked or failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">n8n Automation & Workflows</h1>
          <p className="text-xs text-slate-400 mt-1">
            HMAC-authenticated webhooks with payload deduplication, retry policy, and simulated demo notifications.
          </p>
        </div>
        <button
          onClick={loadData}
          className="flex items-center gap-1.5 bg-[#111827] hover:bg-[#1E293B] border border-[#1E293B] text-slate-200 px-3 py-1.5 rounded text-xs"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-3.5 text-xs text-slate-300 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
        <span>
          <strong>Safety Rule:</strong> Unverified AI candidates are never sent to external authorities.
          Workflow B requires explicit human confirmation, and all notifications route to a simulated hackathon endpoint.
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-2">
          <div className="font-bold text-blue-400 flex items-center gap-1.5">
            <Workflow className="w-4 h-4" /> Workflow A: Candidate Notification
          </div>
          <p className="text-slate-400">
            FastAPI candidate created &rarr; HMAC webhook &rarr; deduplicate &rarr; notify reviewer &rarr; record status.
          </p>
          {hasRole(['OPERATOR', 'ADMIN']) && (
            <button
              onClick={() => runTest('WORKFLOW_A_CANDIDATE_NOTIFICATION', false)}
              className="w-full mt-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-1.5 rounded flex items-center justify-center gap-1"
            >
              <Play className="w-3.5 h-3.5" /> Test Workflow A
            </button>
          )}
        </div>

        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-2">
          <div className="font-bold text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Workflow B: Approved Notification
          </div>
          <p className="text-slate-400">
            Human CONFIRMS incident &rarr; authorization checked &rarr; n8n simulated notification &rarr; save result.
          </p>
          {hasRole(['OPERATOR', 'ADMIN']) && (
            <button
              onClick={() => runTest('WORKFLOW_B_APPROVED_NOTIFICATION', false)}
              className="w-full mt-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-1.5 rounded flex items-center justify-center gap-1"
            >
              <Play className="w-3.5 h-3.5" /> Test Workflow B
            </button>
          )}
        </div>

        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-4 space-y-2">
          <div className="font-bold text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> Workflow C: Failure & Retry
          </div>
          <p className="text-slate-400">
            Delivery fails &rarr; record error &rarr; retry per configured policy &rarr; deduplicate &rarr; record final status.
          </p>
          {hasRole(['OPERATOR', 'ADMIN']) && (
            <button
              onClick={() => runTest('WORKFLOW_A_CANDIDATE_NOTIFICATION', true)}
              className="w-full mt-2 bg-amber-600 hover:bg-amber-500 text-white font-semibold py-1.5 rounded flex items-center justify-center gap-1"
            >
              <Play className="w-3.5 h-3.5" /> Simulate Failure & Retry
            </button>
          )}
        </div>
      </div>

      {incidents.length > 0 && (
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-3 flex items-center gap-3 text-xs">
          <span className="text-slate-400 font-semibold">Target Incident for Test:</span>
          <select
            value={selectedIncidentId}
            onChange={(e) => setSelectedIncidentId(e.target.value)}
            className="bg-[#0A0F1E] border border-[#1E293B] rounded px-3 py-1.5 text-white flex-1 max-w-md"
          >
            {incidents.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.incident_code || inc.id.slice(0, 8)} &bull; {inc.event_category} ({inc.status})
              </option>
            ))}
          </select>
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-950/60 border border-emerald-700 rounded p-3 text-xs text-emerald-200">
          {feedback}
        </div>
      )}
      {error && (
        <div className="bg-red-950/60 border border-red-800 rounded p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#111827] border border-[#1E293B] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#0A0F1E] border-b border-[#1E293B] text-xs font-bold uppercase text-blue-400">
            Workflow Executions ({executions.length})
          </div>
          <div className="divide-y divide-[#1E293B] max-h-80 overflow-y-auto text-xs">
            {executions.length === 0 ? (
              <div className="p-6 text-center text-slate-500">No workflow executions yet.</div>
            ) : (
              executions.map((ex) => (
                <div key={ex.id} className="p-3 space-y-1">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">{ex.workflow_name}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        ex.status === 'SUCCESS'
                          ? 'bg-emerald-950 text-emerald-300'
                          : ex.status === 'RETRYING'
                          ? 'bg-amber-950 text-amber-300'
                          : 'bg-red-950 text-red-300'
                      }`}
                    >
                      {ex.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Attempt #{ex.attempt_count} &bull; {new Date(ex.created_at).toLocaleString()}
                  </div>
                  {ex.error_message && <div className="text-[11px] text-red-300">{ex.error_message}</div>}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-[#111827] border border-[#1E293B] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#0A0F1E] border-b border-[#1E293B] text-xs font-bold uppercase text-blue-400">
            Deduplicated Notifications ({notifications.length})
          </div>
          <div className="divide-y divide-[#1E293B] max-h-80 overflow-y-auto text-xs">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-slate-500">No notifications dispatched yet.</div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="p-3 space-y-1">
                  <div className="flex justify-between">
                    <span className="font-semibold text-white">{n.channel} &rarr; {n.recipient_role}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-950 text-blue-300">
                      {n.status}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-500">
                    Dedup Key: {n.idempotency_key} (Retries: {n.retry_count})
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
