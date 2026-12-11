import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { Info, X } from 'lucide-react';

export const AppShell: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0A0F1E] text-slate-100">
      <div className="hidden md:flex flex-shrink-0">
        <Sidebar />
      </div>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-[#111827] border-r border-[#1E293B] z-10">
            <div className="absolute top-0 right-0 -mr-12 pt-2">
              <button
                onClick={() => setMobileSidebarOpen(false)}
                className="ml-1 flex items-center justify-center h-10 w-10 rounded-full text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <Sidebar onCloseMobile={() => setMobileSidebarOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar onOpenMobileSidebar={() => setMobileSidebarOpen(true)} />

        <div className="bg-[#111827]/80 border-b border-[#1E293B] px-4 py-1.5 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center space-x-2">
            <Info className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
            <span>
              <strong className="text-slate-200">Core Principle:</strong> AI identifies. Humans decide. SafeGrid records the evidence and decision. Model confidence is NOT proof.
            </span>
          </div>
          <span className="hidden sm:inline text-[11px] text-slate-500">
            Non-violent public-safety scope &bull; No facial recognition
          </span>
        </div>

        <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#0A0F1E]">
          <div className="max-w-7xl mx-auto">
            {children || <Outlet />}
          </div>
        </main>
      </div>
    </div>
  );
};
