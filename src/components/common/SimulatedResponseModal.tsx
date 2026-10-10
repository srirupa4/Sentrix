import React, { useState } from 'react';
import { ShieldAlert, X, AlertOctagon } from 'lucide-react';
import { PrimaryButton, SecondaryButton } from './Buttons';
import { Incident } from '../../types';

interface SimulatedResponseModalProps {
  isOpen: boolean;
  incident: Incident;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export const SimulatedResponseModal: React.FC<SimulatedResponseModalProps> = ({
  isOpen,
  incident,
  onConfirm,
  onCancel,
  isLoading = false,
}) => {
  const [reason, setReason] = useState('Authorized mock emergency dispatch protocol for field demonstration drill.');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-modal border border-borderSubtle max-w-lg w-full shadow-dropdown overflow-hidden">
        {/* Header */}
        <div className="p-4 bg-[#7C3AED] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <ShieldAlert className="w-5 h-5 text-white" />
            <div>
              <h3 className="text-sm font-semibold text-white">Simulated Response Protocol</h3>
              <p className="text-[11px] text-purple-200">Incident {incident.incidentId}</p>
            </div>
          </div>
          <button onClick={onCancel} className="text-purple-200 hover:text-white p-1 rounded transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mandatory Safety Notice */}
        <div className="p-4 space-y-4">
          <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-control flex items-start space-x-3">
            <AlertOctagon className="w-5 h-5 text-[#B42318] flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-[#B42318] uppercase tracking-wide">
                DEMO MODE — SIMULATED RESPONSE ONLY
              </p>
              <p className="text-[11px] text-[#7F1D1D] mt-0.5 font-medium leading-relaxed">
                NO PHYSICAL ALARM OR EMERGENCY DISPATCH. SafeGrid AI operates in demonstration mode. This action records simulated tactical coordination in audit logs without contacting first responders.
              </p>
            </div>
          </div>

          <div className="bg-[#F8FAFC] border border-borderSubtle rounded-control p-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slateText-muted">Target Camera:</span>
              <span className="font-semibold text-slateText-main">{incident.cameraName || incident.cameraId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slateText-muted">Location:</span>
              <span className="text-slateText-main">{incident.locationLabel || 'Civic Sector'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slateText-muted">Event Type:</span>
              <span className="font-medium text-slateText-main capitalize">{incident.eventType.replace('_', ' ')}</span>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slateText-muted uppercase tracking-wider">
              Operator Drill Notes (Recorded in Audit Ledger)
            </label>
            <textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              rows={3}
              className="w-full text-xs p-2.5 border border-borderSubtle rounded-control bg-white text-slateText-main focus:outline-none focus:ring-1 focus:ring-brand-primary"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="p-3 bg-[#F8FAFC] border-t border-borderSubtle flex items-center justify-end space-x-2">
          <SecondaryButton onClick={onCancel} disabled={isLoading}>
            Abort Drill
          </SecondaryButton>
          <PrimaryButton
            onClick={() => onConfirm(reason)}
            isLoading={isLoading}
            className="bg-[#7C3AED] hover:bg-[#6D28D9]"
          >
            Authorize Simulated Response
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
};
