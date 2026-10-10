import React, { useState, useEffect } from 'react';
import { PageHeader } from '../components/layout/PageHeader';
import { DataTable, Column } from '../components/common/DataTable';
import { StatusBadge } from '../components/common/StatusBadge';
import { SecondaryButton } from '../components/common/Buttons';
import { FilterBar, FilterSelect } from '../components/common/FilterBar';
import { SearchInput } from '../components/common/SearchInput';
import { AuditDetailDrawer } from '../components/audit/AuditDetailDrawer';
import { api } from '../services/api';
import { AuditLog } from '../types';
import { FileText, Shield, User, Clock, CheckCircle2, Eye, Hash } from 'lucide-react';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAuditLogs();
      setLogs(data);
    } catch (e) {
      console.error('Failed to load audit logs:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const filteredLogs = logs.filter(log => {
    if (actionFilter !== 'all' && log.action !== actionFilter) return false;
    if (entityFilter !== 'all' && log.entityType !== entityFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        log.auditId.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.entityId.toLowerCase().includes(q) ||
        (log.reason && log.reason.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const columns: Column<AuditLog>[] = [
    {
      key: 'auditId',
      header: 'Audit ID',
      width: '120px',
      render: log => <span className="font-mono text-xs font-semibold text-brand-primary">{log.auditId}</span>,
    },
    {
      key: 'timestamp',
      header: 'Timestamp',
      width: '160px',
      render: log => (
        <span className="text-xs text-slateText-muted">
          {new Date(log.timestamp).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Operator / Actor',
      render: log => (
        <div>
          <span className="font-medium text-slateText-main block text-xs">{log.actorName}</span>
          <span className="text-[11px] text-slateText-muted">{log.actorEmail}</span>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action Protocol',
      render: log => (
        <span className="font-mono text-xs text-slate-700 bg-slate-100 px-2 py-0.5 rounded-control">
          {log.action}
        </span>
      ),
    },
    {
      key: 'entity',
      header: 'Target Entity',
      render: log => (
        <div>
          <span className="uppercase text-[10px] text-slateText-muted block font-semibold">{log.entityType}</span>
          <span className="font-mono text-xs text-slateText-main font-medium">{log.entityId}</span>
        </div>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      width: '100px',
      render: log => (
        <span className="inline-flex items-center text-xs font-medium text-[#237A57] bg-[#DCFCE7] border border-[#BBF7D0] px-2 py-0.5 rounded-control capitalize">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          {log.outcome}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Inspection',
      align: 'right',
      width: '90px',
      render: log => (
        <SecondaryButton
          size="sm"
          icon={Eye}
          onClick={e => {
            e.stopPropagation();
            setSelectedLog(log);
          }}
        >
          Details
        </SecondaryButton>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Management', path: '/dashboard' }, { label: 'Audit Logs' }]}
        title="Audit Logs & Regulatory Compliance"
        description="Immutable chronological record of all operator decisions, status modifications, and system events."
      />

      {/* Filter Bar */}
      <FilterBar
        onReset={() => {
          setSearch('');
          setActionFilter('all');
          setEntityFilter('all');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by ID, operator, entity, or rationale..."
          className="w-72"
        />
        <FilterSelect
          label="Action Type"
          value={actionFilter}
          onChange={setActionFilter}
          options={[
            { label: 'All Actions', value: 'all' },
            { label: 'Incident Verified', value: 'incident.verified' },
            { label: 'Incident Dismissed', value: 'incident.dismissed' },
            { label: 'Incident Escalated', value: 'incident.escalated' },
            { label: 'Simulated Response', value: 'incident.simulated_response' },
            { label: 'AI Summary Requested', value: 'ai.summary_requested' },
            { label: 'Camera Created', value: 'camera.created' },
          ]}
        />
        <FilterSelect
          label="Entity Type"
          value={entityFilter}
          onChange={setEntityFilter}
          options={[
            { label: 'All Entities', value: 'all' },
            { label: 'Incident', value: 'incident' },
            { label: 'Camera', value: 'camera' },
            { label: 'System', value: 'system' },
          ]}
        />
      </FilterBar>

      {/* Table */}
      <DataTable
        columns={columns}
        data={filteredLogs}
        keyExtractor={l => l.auditId}
        onRowClick={l => setSelectedLog(l)}
        isLoading={isLoading}
      />

      {/* Detail Drawer */}
      <AuditDetailDrawer
        log={selectedLog}
        isOpen={!!selectedLog}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
};
