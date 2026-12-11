import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Film,
  Clock,
  CheckSquare,
  Hand,
  Video,
  BarChart3,
  Workflow,
  Settings,
  FileText,
  Shield,
  LogOut,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';

interface SidebarProps {
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onCloseMobile }) => {
  const { user, logout, hasRole } = useAuth();
  const { wsConnected } = useData();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center px-3 py-2 text-xs font-medium rounded-md transition-colors ${
      isActive
        ? 'bg-blue-600/20 text-blue-400 font-semibold border-l-2 border-blue-500'
        : 'text-slate-300 hover:text-white hover:bg-[#1E293B]/60'
    }`;

  return (
    <aside className="w-60 bg-[#111827] text-slate-100 flex flex-col h-full border-r border-[#1E293B] select-none flex-shrink-0">
      <div className="h-16 px-4 flex items-center border-b border-[#1E293B] bg-[#0A0F1E]">
        <div className="w-8 h-8 rounded-md bg-blue-600/20 border border-blue-500/40 flex items-center justify-center mr-2.5 flex-shrink-0">
          <Shield className="w-4 h-4 text-blue-400" />
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-tight text-white">SafeGrid AI</h1>
          <span className="text-[10px] font-semibold text-blue-400 tracking-wider uppercase block">
            SECURITY OPERATIONS
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          <span className="px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
            OPERATIONS
          </span>
          <nav className="space-y-1">
            <NavLink to="/dashboard" onClick={onCloseMobile} className={navClass}>
              <LayoutDashboard className="w-4 h-4 mr-2.5 text-blue-400" />
              Overview
            </NavLink>
            <NavLink to="/videos" onClick={onCloseMobile} className={navClass}>
              <Film className="w-4 h-4 mr-2.5 text-blue-400" />
              Video Library
            </NavLink>
            {hasRole(['OPERATOR', 'ADMIN']) && (
              <NavLink to="/upload" onClick={onCloseMobile} className={navClass}>
                <UploadCloud className="w-4 h-4 mr-2.5 text-blue-400" />
                Upload Footage
              </NavLink>
            )}
            <NavLink to="/timeline" onClick={onCloseMobile} className={navClass}>
              <Clock className="w-4 h-4 mr-2.5 text-blue-400" />
              Incident Timeline
            </NavLink>
            <NavLink to="/review" onClick={onCloseMobile} className={navClass}>
              <CheckSquare className="w-4 h-4 mr-2.5 text-blue-400" />
              Review Centre
            </NavLink>
            <NavLink to="/gesture-assist" onClick={onCloseMobile} className={navClass}>
              <Hand className="w-4 h-4 mr-2.5 text-blue-400" />
              Gesture Assist
            </NavLink>
          </nav>
        </div>

        <div>
          <span className="px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
            INTELLIGENCE & INFRA
          </span>
          <nav className="space-y-1">
            <NavLink to="/cameras" onClick={onCloseMobile} className={navClass}>
              <Video className="w-4 h-4 mr-2.5 text-blue-400" />
              Cameras
            </NavLink>
            <NavLink to="/analytics" onClick={onCloseMobile} className={navClass}>
              <BarChart3 className="w-4 h-4 mr-2.5 text-blue-400" />
              Analytics
            </NavLink>
            <NavLink to="/automation" onClick={onCloseMobile} className={navClass}>
              <Workflow className="w-4 h-4 mr-2.5 text-blue-400" />
              Automation
            </NavLink>
            {hasRole(['ADMIN']) && (
              <NavLink to="/admin" onClick={onCloseMobile} className={navClass}>
                <Settings className="w-4 h-4 mr-2.5 text-blue-400" />
                Admin
              </NavLink>
            )}
            <NavLink to="/audit-logs" onClick={onCloseMobile} className={navClass}>
              <FileText className="w-4 h-4 mr-2.5 text-blue-400" />
              Audit Logs
            </NavLink>
          </nav>
        </div>
      </div>

      <div className="p-3 border-t border-[#1E293B] bg-[#0A0F1E]">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center space-x-2 overflow-hidden">
            <div className="w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-xs font-semibold text-blue-400 flex-shrink-0">
              {user?.username ? user.username[0].toUpperCase() : 'U'}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-medium text-slate-100 truncate leading-tight">
                {user?.display_name || user?.username}
              </p>
              <div className="flex items-center space-x-1.5">
                <span className={`inline-block w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-blue-400' : 'bg-amber-500'}`} />
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  {user?.role}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="text-slate-400 hover:text-white p-1.5 rounded hover:bg-[#1E293B] transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
