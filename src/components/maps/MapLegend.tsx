import React from 'react';
import { Cctv, AlertTriangle, CheckCircle2, XCircle, Power } from 'lucide-react';

export const MapLegend: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`bg-white/95 backdrop-blur-sm border border-borderSubtle rounded-control p-3 shadow-dropdown text-xs ${className}`}>
      <span className="text-[10px] font-bold text-slateText-muted uppercase tracking-wider block mb-2">
        Geospatial Legend
      </span>
      <div className="space-y-1.5">
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-[#2563A6] border border-white shadow-sm flex items-center justify-center">
            <span className="w-1 h-1 rounded-full bg-white" />
          </span>
          <span className="text-slateText-main text-[11px]">Active Camera (Online)</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-[#B42318] border border-white shadow-sm flex items-center justify-center">
            <span className="w-1 h-1 rounded-full bg-white animate-ping" />
          </span>
          <span className="text-slateText-main text-[11px]">Pending Incident Alert</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-[#237A57] border border-white shadow-sm flex items-center justify-center">
            <span className="w-1 h-1 rounded-full bg-white" />
          </span>
          <span className="text-slateText-main text-[11px]">Verified Safety Incident</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-[#64748B] border border-white shadow-sm flex items-center justify-center">
            <span className="w-1 h-1 rounded-full bg-white" />
          </span>
          <span className="text-slateText-main text-[11px]">Offline / Maintenance</span>
        </div>
      </div>
    </div>
  );
};
