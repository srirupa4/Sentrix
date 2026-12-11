import React, { useState } from 'react';
import { Menu, Play, Radio } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { api } from '../../services/api';

interface TopbarProps {
  onOpenMobileSidebar: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onOpenMobileSidebar }) => {
  const { user, login, hasRole } = useAuth();
  const { wsConnected, refreshIncidents } = useData();
  const [triggeringDemo, setTriggeringDemo] = useState(false);

  const handleTriggerDemo = async () => {
    try {
      setTriggeringDemo(true);
      await api.createDemoEvent({
        event_category: 'UNUSUAL_CROWD_CONGESTION',
        camera_id: 'CAM-DEMO-01',
        location: 'Concourse Gate 4 North (DEMO TEST EVENT)',
        description: 'Simulated control room drill: unusual crowd congestion near concourse exit.',
        confidence: 0.86,
        recommended_review_priority: 'high',
      });
      await refreshIncidents();
    } catch (e) {
      console.error(e);
    } finally {
      setTriggeringDemo(false);
    }
  };

  const handleRoleSwitch = async (role: 'OPERATOR' | 'REVIEWER' | 'ADMIN') => {
    const creds = {
      OPERATOR: { u: 'operator', p: 'operator123' },
      REVIEWER: { u: 'reviewer', p: 'reviewer123' },
      ADMIN: { u: 'admin', p: 'admin123' },
    }[role];
    try {
      await login(creds.u, creds.p);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <header className="h-16 bg-[#111827] border-b border-[#1E293B] px-4 flex items-center justify-between sticky top-0 z-30 select-none">
      <div className="flex items-center space-x-3">
        <button
          onClick={onOpenMobileSidebar}
          className="md:hidden text-slate-400 hover:text-white p-1.5 rounded transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-semibold bg-blue-950/60 text-blue-300 border border-blue-500/30">
          <Radio className={`w-3 h-3 mr-1.5 ${wsConnected ? 'text-blue-400 animate-pulse' : 'text-amber-400'}`} />
          {wsConnected ? 'LIVE TELEMETRY' : 'RECONNECTING'}
        </span>
        <span className="hidden md:inline text-xs text-slate-400">
          AI identifies. Humans decide. SafeGrid records the evidence and decision.
        </span>
      </div>

      <div className="flex items-center space-x-3">
        {hasRole(['OPERATOR', 'ADMIN']) && (
          <button
            onClick={handleTriggerDemo}
            disabled={triggeringDemo}
            className="flex items-center space-x-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 px-3 py-1.5 rounded-md text-xs font-semibold transition-all disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 text-blue-400" />
            <span>{triggeringDemo ? 'Injecting...' : 'Trigger Demo Event'}</span>
          </button>
        )}

        <div className="flex items-center space-x-2 border-l border-[#1E293B] pl-3">
          <label className="text-[11px] text-slate-400 hidden lg:inline">Demo Switch:</label>
          <select
            value={user?.role || 'OPERATOR'}
            onChange={(e) => handleRoleSwitch(e.target.value as any)}
            className="text-xs bg-[#0A0F1E] border border-[#1E293B] rounded px-2 py-1 text-slate-200 font-medium focus:outline-none focus:border-blue-500"
          >
            <option value="OPERATOR">Operator</option>
            <option value="REVIEWER">Reviewer</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>
      </div>
    </header>
  );
};
