import React from 'react';
import { 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Radio, 
  AlertCircle,
  HelpCircle,
  Power,
  Wrench,
  ShieldAlert
} from 'lucide-react';
import { VerificationStatus, ResponseStatus, CameraStatus, ReviewPriority } from '../../types';

interface StatusBadgeProps {
  status: VerificationStatus | ResponseStatus | CameraStatus | ReviewPriority | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const pad = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  switch (status) {
    // Verification statuses
    case 'pending_review':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#FDE68A] bg-[#FEF3C7] text-[#92400E] ${pad}`}>
          <Clock className="w-3 h-3 mr-1 text-[#B7791F]" />
          Pending Review
        </span>
      );
    case 'verified':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#BBF7D0] bg-[#DCFCE7] text-[#166534] ${pad}`}>
          <CheckCircle2 className="w-3 h-3 mr-1 text-[#237A57]" />
          Verified
        </span>
      );
    case 'dismissed':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#E2E8F0] bg-[#F1F5F9] text-[#475569] ${pad}`}>
          <XCircle className="w-3 h-3 mr-1 text-[#64748B]" />
          Dismissed
        </span>
      );
    case 'further_review_needed':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#FED7AA] bg-[#FFEDD5] text-[#9A3412] ${pad}`}>
          <HelpCircle className="w-3 h-3 mr-1 text-[#C2410C]" />
          Review Needed
        </span>
      );

    // Response statuses
    case 'escalated':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#FECACA] bg-[#FEE2E2] text-[#991B1B] ${pad}`}>
          <AlertCircle className="w-3 h-3 mr-1 text-[#B42318]" />
          Escalated
        </span>
      );
    case 'simulated_dispatched':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#DDD6FE] bg-[#EDE9FE] text-[#5B21B6] ${pad}`}>
          <ShieldAlert className="w-3 h-3 mr-1 text-[#7C3AED]" />
          Simulated Dispatched
        </span>
      );
    case 'closed':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] ${pad}`}>
          <CheckCircle2 className="w-3 h-3 mr-1 text-[#64748B]" />
          Closed
        </span>
      );
    case 'idle':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] ${pad}`}>
          Idle
        </span>
      );

    // Camera statuses
    case 'online':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#BBF7D0] bg-[#DCFCE7] text-[#166534] ${pad}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-[#237A57] mr-1.5 animate-pulse" />
          Online
        </span>
      );
    case 'offline':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#FECACA] bg-[#FEE2E2] text-[#991B1B] ${pad}`}>
          <Power className="w-3 h-3 mr-1 text-[#B42318]" />
          Offline
        </span>
      );
    case 'maintenance':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#FDE68A] bg-[#FEF3C7] text-[#92400E] ${pad}`}>
          <Wrench className="w-3 h-3 mr-1 text-[#B7791F]" />
          Maintenance
        </span>
      );
    case 'degraded':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#FED7AA] bg-[#FFEDD5] text-[#9A3412] ${pad}`}>
          <AlertTriangle className="w-3 h-3 mr-1 text-[#EA580C]" />
          Degraded
        </span>
      );

    // Priority
    case 'high':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#FECACA] bg-[#FEE2E2] text-[#991B1B] ${pad}`}>
          <AlertTriangle className="w-3 h-3 mr-1 text-[#B42318]" />
          High
        </span>
      );
    case 'medium':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#FDE68A] bg-[#FEF3C7] text-[#92400E] ${pad}`}>
          Medium
        </span>
      );
    case 'low':
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-[#E2E8F0] bg-[#F1F5F9] text-[#475569] ${pad}`}>
          Low
        </span>
      );

    default:
      return (
        <span className={`inline-flex items-center font-medium rounded-control border border-borderSubtle bg-white text-slateText-muted ${pad}`}>
          {status}
        </span>
      );
  }
};
