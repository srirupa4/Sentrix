import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { AuditLogEntry } from '../types';
import { Search } from 'lucide-react';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api
      .getAuditLogs({ limit: 200 })
      .then(setLogs)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = logs.filter((l) => {
    if (!search) return true;
    const t = search.toLowerCase();
    return (
      l.action.toLowerCase().includes(t) ||
      l.user_id.toLowerCase().includes(t) ||
      l.entity_id.toLowerCase().includes(t)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Audit Logs</h1>
          <p className="text-xs text-slate-400 mt-1">
            Immutable operational record of uploads, AI candidate generation, human reviews, and admin updates.
          </p>
        </div>
        <span className="text-xs bg-[#111827] border border-[#1E293B] px-3 py-1.5 rounded text-slate-300">
          Events: <strong className="text-blue-400">{logs.length}</strong>
        </span>
      </div>

      <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-3 flex items-center gap-2">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search action, actor, or entity ID..."
          className="bg-transparent text-xs text-white w-full focus:outline-none"
        />
      </div>

      <div className="bg-[#111827] border border-[#1E293B] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0F1E] border-b border-[#1E293B] text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Actor & Role</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading audit logs...
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-[#1E293B]/40">
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(l.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-semibold text-blue-400">{l.action}</td>
                    <td className="px-4 py-3 text-slate-200">
                      {l.user_id} <span className="text-[10px] text-slate-500">({l.user_role})</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-300">
                      {l.entity_type}:{l.entity_id.slice(0, 12)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          l.outcome === 'SUCCESS' ? 'bg-emerald-950 text-emerald-300' : 'bg-red-950 text-red-300'
                        }`}
                      >
                        {l.outcome}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-400 max-w-xs truncate">
                      {l.details ? JSON.stringify(l.details) : '—'}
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
