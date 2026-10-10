import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Cctv,
  AlertTriangle,
  Map,
  FileVideo,
  FileText,
  Activity,
  Settings,
  LogOut,
  Shield,
  UserCheck,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onCloseMobile }) => {
  const { currentUser, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItemClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center px-3 py-2 text-xs font-medium rounded-control transition-colors duration-150 ${
      isActive
        ? 'bg-[#2563A6] text-white'
        : 'text-slate-300 hover:text-white hover:bg-[#213449]'
    }`;

  return (
    <aside className="w-60 bg-[#172536] text-white flex flex-col h-full border-r border-[#2A3F58] select-none flex-shrink-0">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center border-b border-[#2A3F58] bg-[#14202E]">
        <div className="w-8 h-8 rounded-control bg-[#2563A6] flex items-center justify-center mr-2.5 shadow-sm flex-shrink-0">
          <Shield className="w-4 h-4 text-white" />
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-tight text-white flex items-center">
            SafeGrid AI
          </h1>
          <span className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase block">
            PUBLIC SAFETY PLATFORM
          </span>
        </div>
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* MONITORING */}
        <div>
          <span className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
            MONITORING
          </span>
          <nav className="space-y-1">
            <NavLink to="/dashboard" onClick={onCloseMobile} className={navItemClass}>
              <LayoutDashboard className="w-4 h-4 mr-2.5 text-slate-300" />
              Overview
            </NavLink>
            <NavLink to="/cameras" onClick={onCloseMobile} className={navItemClass}>
              <Cctv className="w-4 h-4 mr-2.5 text-slate-300" />
              Camera Monitoring
            </NavLink>
            <NavLink to="/incidents" onClick={onCloseMobile} className={navItemClass}>
              <AlertTriangle className="w-4 h-4 mr-2.5 text-slate-300" />
              Incident Center
            </NavLink>
            <NavLink to="/map" onClick={onCloseMobile} className={navItemClass}>
              <Map className="w-4 h-4 mr-2.5 text-slate-300" />
              Live Safety Map
            </NavLink>
          </nav>
        </div>

        {/* MANAGEMENT */}
        <div>
          <span className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
            MANAGEMENT
          </span>
          <nav className="space-y-1">
            <NavLink to="/evidence" onClick={onCloseMobile} className={navItemClass}>
              <FileVideo className="w-4 h-4 mr-2.5 text-slate-300" />
              Evidence Library
            </NavLink>
            <NavLink to="/audit-logs" onClick={onCloseMobile} className={navItemClass}>
              <FileText className="w-4 h-4 mr-2.5 text-slate-300" />
              Audit Logs
            </NavLink>
          </nav>
        </div>

        {/* SYSTEM */}
        <div>
          <span className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
            SYSTEM
          </span>
          <nav className="space-y-1">
            <NavLink to="/system-health" onClick={onCloseMobile} className={navItemClass}>
              <Activity className="w-4 h-4 mr-2.5 text-slate-300" />
              System Health
            </NavLink>
            <NavLink to="/settings" onClick={onCloseMobile} className={navItemClass}>
              <Settings className="w-4 h-4 mr-2.5 text-slate-300" />
              Settings
            </NavLink>
          </nav>
        </div>
      </div>

      {/* Operator Account Footer */}
      <div className="p-3 border-t border-[#2A3F58] bg-[#14202E]">
        <div className="flex items-center justify-between mb-2 px-1">
          <div className="flex items-center space-x-2 overflow-hidden">
            <div className="w-7 h-7 rounded-full bg-[#213449] border border-[#2A3F58] flex items-center justify-center text-xs font-semibold text-slate-200 flex-shrink-0">
              {currentUser?.displayName ? currentUser.displayName[0] : 'U'}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-medium text-white truncate leading-tight">
                {currentUser?.displayName || 'Authorized User'}
              </p>
              <div className="flex items-center space-x-1">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#237A57]" />
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  {role}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out of SafeGrid"
            className="text-slate-400 hover:text-white p-1 rounded hover:bg-[#213449] transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
