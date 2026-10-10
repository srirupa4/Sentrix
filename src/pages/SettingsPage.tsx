import React, { useState } from 'react';
import { PageHeader } from '../components/layout/PageHeader';
import { SectionCard } from '../components/common/SectionCard';
import { PrimaryButton, SecondaryButton, DangerButton } from '../components/common/Buttons';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useAuth, DEMO_PROFILES } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useData } from '../context/DataContext';
import { api } from '../services/api';
import { UserProfile } from '../types';
import {
  User,
  Shield,
  Key,
  Lock,
  Database,
  RotateCcw,
  Info,
  CheckCircle2,
  ExternalLink,
  Cpu,
  MapPin,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { currentUser, role, switchProfile } = useAuth();
  const { success, error } = useToast();
  const { refreshData } = useData();

  const [activeSection, setActiveSection] = useState<'profile' | 'account' | 'integrations' | 'privacy' | 'demo' | 'about'>('profile');
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const handleResetDemoData = async () => {
    setIsResetting(true);
    try {
      await api.resetDemoSeed();
      success('Demo Dataset Restored', 'All camera records, incidents, and audit logs reset to deterministic seed.');
      setResetModalOpen(false);
      await refreshData();
    } catch (e) {
      error('Reset Failed', String(e));
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'System', path: '/dashboard' }, { label: 'Settings' }]}
        title="System Administration & Configuration"
        description="Configure operator profiles, check API integrations, manage privacy policies, and control demo mode."
      />

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left Section Navigation (3 cols) */}
        <div className="md:col-span-3 bg-white border border-borderSubtle rounded-card p-2 shadow-subtle space-y-1">
          <button
            onClick={() => setActiveSection('profile')}
            className={`w-full text-left px-3 py-2 rounded-control text-xs font-medium flex items-center transition-colors ${
              activeSection === 'profile'
                ? 'bg-[#2563A6] text-white shadow-subtle'
                : 'text-slateText-muted hover:bg-slate-50 hover:text-slateText-main'
            }`}
          >
            <User className="w-4 h-4 mr-2" />
            Operator Profile
          </button>

          <button
            onClick={() => setActiveSection('account')}
            className={`w-full text-left px-3 py-2 rounded-control text-xs font-medium flex items-center transition-colors ${
              activeSection === 'account'
                ? 'bg-[#2563A6] text-white shadow-subtle'
                : 'text-slateText-muted hover:bg-slate-50 hover:text-slateText-main'
            }`}
          >
            <Shield className="w-4 h-4 mr-2" />
            Roles & Authorization
          </button>

          <button
            onClick={() => setActiveSection('integrations')}
            className={`w-full text-left px-3 py-2 rounded-control text-xs font-medium flex items-center transition-colors ${
              activeSection === 'integrations'
                ? 'bg-[#2563A6] text-white shadow-subtle'
                : 'text-slateText-muted hover:bg-slate-50 hover:text-slateText-main'
            }`}
          >
            <Key className="w-4 h-4 mr-2" />
            Service Integrations
          </button>

          <button
            onClick={() => setActiveSection('privacy')}
            className={`w-full text-left px-3 py-2 rounded-control text-xs font-medium flex items-center transition-colors ${
              activeSection === 'privacy'
                ? 'bg-[#2563A6] text-white shadow-subtle'
                : 'text-slateText-muted hover:bg-slate-50 hover:text-slateText-main'
            }`}
          >
            <Lock className="w-4 h-4 mr-2" />
            Privacy & Ethics
          </button>

          <button
            onClick={() => setActiveSection('demo')}
            className={`w-full text-left px-3 py-2 rounded-control text-xs font-medium flex items-center transition-colors ${
              activeSection === 'demo'
                ? 'bg-[#2563A6] text-white shadow-subtle'
                : 'text-slateText-muted hover:bg-slate-50 hover:text-slateText-main'
            }`}
          >
            <Database className="w-4 h-4 mr-2" />
            Demo Mode & Dataset
          </button>

          <button
            onClick={() => setActiveSection('about')}
            className={`w-full text-left px-3 py-2 rounded-control text-xs font-medium flex items-center transition-colors ${
              activeSection === 'about'
                ? 'bg-[#2563A6] text-white shadow-subtle'
                : 'text-slateText-muted hover:bg-slate-50 hover:text-slateText-main'
            }`}
          >
            <Info className="w-4 h-4 mr-2" />
            About SafeGrid AI
          </button>
        </div>

        {/* Right Content Panel (9 cols) */}
        <div className="md:col-span-9 space-y-4">
          {/* Section: Profile */}
          {activeSection === 'profile' && (
            <SectionCard title="Active Operator Profile" subtitle="Your credentials and identity badge">
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-semibold text-slateText-muted uppercase block">Full Name</label>
                    <p className="mt-1 font-medium text-slateText-main text-sm">{currentUser?.displayName}</p>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slateText-muted uppercase block">Department Email</label>
                    <p className="mt-1 font-mono text-slateText-main">{currentUser?.email}</p>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slateText-muted uppercase block">User ID</label>
                    <p className="mt-1 font-mono text-slateText-main">{currentUser?.uid}</p>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slateText-muted uppercase block">Active Access Role</label>
                    <span className="mt-1 inline-block uppercase font-bold text-brand-primary tracking-wide">
                      {role}
                    </span>
                  </div>
                </div>
              </div>
            </SectionCard>
          )}

          {/* Section: Roles & Authorization */}
          {activeSection === 'account' && (
            <SectionCard title="Role-Based Access Control (RBAC)" subtitle="Simulated personnel accounts with distinct permission scopes">
              <div className="space-y-3 text-xs">
                <p className="text-slateText-muted">
                  SafeGrid AI implements granular privilege separation between administrative watch commanders, operational incident analysts, and compliance auditors.
                </p>

                <div className="divide-y divide-borderSubtle border border-borderSubtle rounded-control">
                  {DEMO_PROFILES.map((prof: UserProfile) => (
                    <div key={prof.uid} className="p-3 flex items-center justify-between">
                      <div>
                        <span className="font-semibold text-slateText-main block">{prof.displayName}</span>
                        <span className="text-[11px] text-slateText-muted">{prof.email}</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <span className="font-mono text-[11px] uppercase bg-slate-100 px-2 py-0.5 rounded font-semibold text-slate-700">
                          {prof.role}
                        </span>
                        <SecondaryButton
                          size="sm"
                          onClick={() => switchProfile(prof.uid)}
                          disabled={currentUser?.uid === prof.uid}
                        >
                          {currentUser?.uid === prof.uid ? 'Active' : 'Switch'}
                        </SecondaryButton>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </SectionCard>
          )}

          {/* Section: Integrations */}
          {activeSection === 'integrations' && (
            <SectionCard title="Service Integrations" subtitle="Cloud infrastructure configuration without exposed credentials">
              <div className="space-y-4 text-xs">
                <div className="p-3 bg-slate-50 border border-borderSubtle rounded-control space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slateText-main flex items-center">
                      <Cpu className="w-4 h-4 mr-1.5 text-purple-600" />
                      Google Gemini AI
                    </span>
                    <span className="text-xs text-[#237A57] font-semibold">Server-Side Verified</span>
                  </div>
                  <p className="text-slateText-muted leading-relaxed">
                    Used exclusively on the backend for objective structured evaluations. Requires <code className="bg-slate-200 px-1 py-0.5 rounded">GEMINI_API_KEY</code>. Never exposed to browser bundle.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 border border-borderSubtle rounded-control space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slateText-main flex items-center">
                      <MapPin className="w-4 h-4 mr-1.5 text-emerald-600" />
                      Google Maps JavaScript API
                    </span>
                    <span className="text-xs text-[#237A57] font-semibold">Active & Fallback-Ready</span>
                  </div>
                  <p className="text-slateText-muted leading-relaxed">
                    Configured via <code className="bg-slate-200 px-1 py-0.5 rounded">VITE_GOOGLE_MAPS_API_KEY</code>. High-fidelity GIS vector coordinate fallback activates automatically when API key is unsupplied.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 border border-borderSubtle rounded-control space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slateText-main flex items-center">
                      <Database className="w-4 h-4 mr-1.5 text-brand-primary" />
                      Cloud Firestore & Firebase Auth
                    </span>
                    <span className="text-xs text-[#237A57] font-semibold">Dual-Mode Architecture</span>
                  </div>
                  <p className="text-slateText-muted leading-relaxed">
                    Connects directly to Firebase when configured, with seamless persistent local JSON store support out of the box so all demo actions persist across browser sessions.
                  </p>
                </div>
              </div>
            </SectionCard>
          )}

          {/* Section: Privacy */}
          {activeSection === 'privacy' && (
            <SectionCard title="Privacy & Ethical Guardrails" subtitle="System boundaries and civil liberties compliance">
              <div className="space-y-3 text-xs text-slateText-muted leading-relaxed">
                <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-control">
                  <p className="font-bold text-[#B42318] uppercase tracking-wide mb-1">
                    MANDATORY ETHICAL RESTRICTIONS
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[#7F1D1D]">
                    <li>SafeGrid AI does NOT perform facial recognition or identity resolution.</li>
                    <li>Does NOT infer individual guilt, culpability, or emotional intent.</li>
                    <li>Does NOT automatically dispatch emergency physical response units.</li>
                    <li>All Gemini models are bound by strict neutral description instructions.</li>
                  </ul>
                </div>

                <p>
                  Video evidence is stored with restricted tokenized references. Audit logs record every consequential operator interaction in an immutable ledger for oversight compliance.
                </p>
              </div>
            </SectionCard>
          )}

          {/* Section: Demo Mode */}
          {activeSection === 'demo' && (
            <SectionCard title="Demonstration Dataset Management" subtitle="Manage synthetic cameras, incidents, and audit events">
              <div className="space-y-4 text-xs">
                <p className="text-slateText-muted leading-relaxed">
                  You can restore SafeGrid AI to its clean deterministic baseline state at any time. This re-populates registered sample cameras, baseline incidents across different review statuses, and standard audit logs.
                </p>

                <div className="pt-2">
                  <DangerButton
                    icon={RotateCcw}
                    onClick={() => setResetModalOpen(true)}
                    disabled={role !== 'admin'}
                  >
                    Reset Demo Dataset to Factory Baseline
                  </DangerButton>
                  {role !== 'admin' && (
                    <p className="text-[11px] text-[#B42318] mt-1">
                      (Requires Admin role. Switch to Chief Sarah Jenkins to authorize demo resets.)
                    </p>
                  )}
                </div>
              </div>
            </SectionCard>
          )}

          {/* Section: About */}
          {activeSection === 'about' && (
            <SectionCard title="About SafeGrid AI" subtitle="Platform specifications & architecture">
              <div className="space-y-3 text-xs text-slateText-muted leading-relaxed">
                <div className="p-3 bg-slate-50 border border-borderSubtle rounded-control space-y-1">
                  <span className="font-bold text-slateText-main text-sm">SafeGrid AI Platform v1.0.0</span>
                  <p className="italic text-brand-primary font-medium">"See the signal. Verify the incident. Coordinate the response."</p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div className="p-2 border border-borderSubtle rounded-control">
                    <span className="font-semibold text-slateText-main block">Frontend:</span>
                    React 18, TypeScript, Tailwind CSS, Vite, Lucide Icons, Recharts
                  </div>
                  <div className="p-2 border border-borderSubtle rounded-control">
                    <span className="font-semibold text-slateText-main block">Backend:</span>
                    Node.js, Express, TypeScript, Zod Schema Validation
                  </div>
                  <div className="p-2 border border-borderSubtle rounded-control">
                    <span className="font-semibold text-slateText-main block">AI Integration:</span>
                    Google Gemini 1.5 Pro via Official Generative AI SDK
                  </div>
                  <div className="p-2 border border-borderSubtle rounded-control">
                    <span className="font-semibold text-slateText-main block">Geospatial:</span>
                    Google Maps JavaScript API + Vector Tactical GIS Engine
                  </div>
                </div>
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      {/* Reset Confirmation Dialog */}
      <ConfirmDialog
        isOpen={resetModalOpen}
        title="Confirm Reset of Demo Dataset"
        description="This will restore all camera records, incidents, and audit logs to the initial deterministic demo seed. Any manually added sensors or incident decisions will be reset."
        confirmLabel="Reset Everything"
        isDestructive={true}
        onConfirm={handleResetDemoData}
        onCancel={() => setResetModalOpen(false)}
        isLoading={isResetting}
      />
    </div>
  );
};
