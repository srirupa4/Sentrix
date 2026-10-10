import React from 'react';
import { Menu, Play, Radio, ShieldCheck, User } from 'lucide-react';
import { PrimaryButton } from '../common/Buttons';
import { ConnectionIndicator } from '../common/ConnectionIndicator';
import { useAuth, DEMO_PROFILES } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';

interface TopbarProps {
  onOpenMobileSidebar: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onOpenMobileSidebar }) => {
  const { currentUser, role, switchProfile } = useAuth();
  const { runDemoSimulation, isSimulating } = useData();

  return (
    <header className="h-16 bg-white border-b border-borderSubtle px-4 flex items-center justify-between sticky top-0 z-30 shadow-subtle">
      {/* Left: Mobile trigger & status */}
      <div className="flex items-center space-x-3">
        <button
          onClick={onOpenMobileSidebar}
          className="md:hidden text-slateText-muted hover:text-slateText-main p-1.5 rounded-control transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-3">
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-control text-[11px] font-semibold bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
            <Radio className="w-3 h-3 mr-1 text-[#B7791F] animate-pulse" />
            DEMO SIMULATION ACTIVE
          </span>
          <div className="hidden lg:block border-l border-borderSubtle h-4" />
          <div className="hidden lg:flex items-center space-x-2">
            <ConnectionIndicator status="connected" label="Telemetry Grid Live" />
          </div>
        </div>
      </div>

      {/* Right: Quick Demo Action & Role Switcher */}
      <div className="flex items-center space-x-3">
        <PrimaryButton
          onClick={() => runDemoSimulation()}
          isLoading={isSimulating}
          icon={Play}
          size="sm"
          className="bg-brand-secondary hover:bg-brand-secondary-hover"
        >
          Run Demo Simulation
        </PrimaryButton>

        {/* Role Switcher Menu */}
        <div className="flex items-center space-x-2 border-l border-borderSubtle pl-3">
          <label className="text-[11px] text-slateText-muted hidden sm:inline">Role:</label>
          <select
            value={currentUser?.uid}
            onChange={e => switchProfile(e.target.value)}
            className="text-xs bg-[#F8FAFC] border border-borderSubtle rounded-control px-2 py-1 text-slateText-main font-medium focus:outline-none focus:ring-1 focus:ring-brand-primary"
          >
            {DEMO_PROFILES.map(p => (
              <option key={p.uid} value={p.uid}>
                {p.displayName} ({p.role.toUpperCase()})
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
};
