import React from 'react';
import { AuditLog } from '../../types';
import { DetailDrawer } from '../common/DetailDrawer';
import { StatusBadge } from '../common/StatusBadge';
import { FileText, User, Shield, Clock, Hash, CheckCircle2 } from 'lucide-react';

interface AuditDetailDrawerProps {
  log: AuditLog | null;
  isOpen: boolean;
  onClose: () => void;
}

export const AuditDetailDrawer: React.FC<AuditDetailDrawerProps> = ({
  log,
  isOpen,
  onClose,
}) => {
  if (!log) return null;

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={`Audit Record ${log.auditId}`}
      subtitle={`Action: ${log.action}`}
      width="max-w-lg"
    >
      {/* Overview Card */}
      <div className="bg-[#F8FAFC] border border-borderSubtle rounded-card p-3 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slateText-muted">Audit ID:</span>
          <span className="font-mono font-bold text-slateText-main">{log.auditId}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slateText-muted">Verification Status:</span>
          <span className="inline-flex items-center text-[#237A57] font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
            Cryptographically Anchored
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slateText-muted">Recorded Timestamp:</span>
          <span className="text-slateText-main">{new Date(log.timestamp).toLocaleString()}</span>
        </div>
      </div>

      {/* Operator Details */}
      <div className="bg-white border border-borderSubtle rounded-card p-3 space-y-2 text-xs">
        <h4 className="text-[11px] font-semibold text-slateText-muted uppercase tracking-wider flex items-center">
          <User className="w-3.5 h-3.5 mr-1 text-brand-primary" />
          Operator & Authentication Identity
        </h4>
        <div className="space-y-1 text-slateText-muted">
          <p>Actor Name: <strong className="text-slateText-main">{log.actorName}</strong></p>
          <p>Actor Email: <strong className="text-slateText-main">{log.actorEmail}</strong></p>
          <p>Actor ID: <span className="font-mono text-slateText-main">{log.actorId}</span></p>
        </div>
      </div>

      {/* Target Entity & Rationale */}
      <div className="bg-white border border-borderSubtle rounded-card p-3 space-y-2 text-xs">
        <h4 className="text-[11px] font-semibold text-slateText-muted uppercase tracking-wider flex items-center">
          <Hash className="w-3.5 h-3.5 mr-1 text-brand-secondary" />
          Target Entity & Outcome
        </h4>
        <div className="space-y-1.5 text-slateText-muted">
          <div className="flex justify-between">
            <span>Entity Type:</span>
            <span className="font-semibold text-slateText-main uppercase">{log.entityType}</span>
          </div>
          <div className="flex justify-between">
            <span>Target Identifier:</span>
            <span className="font-mono font-semibold text-slateText-main">{log.entityId}</span>
          </div>
          <div className="pt-2 border-t border-borderSubtle">
            <span className="block text-[10px] uppercase font-semibold text-slateText-muted mb-1">
              Operator Rationale / Action Rationale
            </span>
            <p className="bg-slate-50 p-2.5 rounded-control border border-borderSubtle text-slateText-main italic">
              "{log.reason || 'No supplementary rationale supplied'}"
            </p>
          </div>
        </div>
      </div>

      {/* Raw Immutable Ledger JSON */}
      <div className="space-y-1 text-xs">
        <h4 className="text-[11px] font-semibold text-slateText-muted uppercase tracking-wider">
          Immutable Ledger Payload
        </h4>
        <pre className="bg-[#172536] text-slate-200 p-3 rounded-control overflow-x-auto text-[11px] font-mono leading-relaxed border border-[#2A3F58]">
          {JSON.stringify(log, null, 2)}
        </pre>
      </div>
    </DetailDrawer>
  );
};
