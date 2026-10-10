import React, { useState, useEffect } from 'react';
import { PageHeader } from '../components/layout/PageHeader';
import { SectionCard } from '../components/common/SectionCard';
import { SecondaryButton, PrimaryButton } from '../components/common/Buttons';
import { ConnectionIndicator } from '../components/common/ConnectionIndicator';
import { LoadingState } from '../components/common/LoadingState';
import { api } from '../services/api';
import { SystemHealthStatus } from '../types';
import {
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  Shield,
  Server,
  Database,
  Cpu,
  MapPin,
  Film,
} from 'lucide-react';

export const SystemHealthPage: React.FC = () => {
  const [healthData, setHealthData] = useState<{ status: string; timestamp: string; services: SystemHealthStatus[] } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchHealth = async () => {
    setIsLoading(true);
    try {
      const data = await api.getHealth();
      setHealthData(data);
    } catch (e) {
      console.error('Failed to load system health:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const getServiceIcon = (service: string) => {
    switch (service) {
      case 'backend':
        return <Server className="w-5 h-5 text-brand-primary" />;
      case 'firestore':
        return <Database className="w-5 h-5 text-brand-secondary" />;
      case 'firebase_auth':
        return <Shield className="w-5 h-5 text-indigo-600" />;
      case 'gemini_api':
        return <Cpu className="w-5 h-5 text-purple-600" />;
      case 'google_maps':
        return <MapPin className="w-5 h-5 text-emerald-600" />;
      case 'video_processing':
        return <Film className="w-5 h-5 text-amber-600" />;
      default:
        return <Server className="w-5 h-5 text-slateText-muted" />;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'System', path: '/dashboard' }, { label: 'System Health' }]}
        title="System Health & Diagnostic Telemetry"
        description="Verify service availability, external API credentials, and persistence subsystem status."
        action={
          <SecondaryButton icon={RotateCcw} onClick={fetchHealth} isLoading={isLoading}>
            Run Diagnostic Scan
          </SecondaryButton>
        }
      />

      {isLoading && !healthData ? (
        <LoadingState message="Executing live diagnostic subsystem checks..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {healthData?.services.map(svc => {
            const isConnected = svc.status === 'connected';
            const isNotConfigured = svc.status === 'not_configured';

            return (
              <div
                key={svc.service}
                className="bg-white border border-borderSubtle rounded-card p-4 shadow-subtle flex flex-col justify-between space-y-3"
              >
                <div>
                  {/* Top Bar with Icon and Badge */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-2.5">
                      <div className="p-2 bg-slate-50 border border-borderSubtle rounded-control">
                        {getServiceIcon(svc.service)}
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold text-slateText-main">{svc.displayName}</h4>
                        <span className="text-[10px] text-slateText-muted font-mono">{svc.service}</span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-control ${
                        isConnected
                          ? 'bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]'
                          : isNotConfigured
                          ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]'
                          : 'bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA]'
                      }`}
                    >
                      {isConnected ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 mr-1 text-[#237A57]" />
                          Connected
                        </>
                      ) : isNotConfigured ? (
                        <>
                          <AlertTriangle className="w-3 h-3 mr-1 text-[#B7791F]" />
                          Standby / Fallback
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3 mr-1 text-[#B42318]" />
                          Error
                        </>
                      )}
                    </span>
                  </div>

                  {/* Diagnostic Message */}
                  <p className="mt-3 text-xs text-slateText-muted leading-relaxed bg-[#F8FAFC] p-2.5 rounded-control border border-borderSubtle">
                    {svc.message}
                  </p>
                </div>

                {/* Footer with Timestamp and Action */}
                <div className="pt-2 border-t border-borderSubtle flex items-center justify-between text-[11px] text-slateText-muted">
                  <span>Checked: {new Date(svc.lastCheckTime).toLocaleTimeString()}</span>
                  {svc.setupGuideUrl && (
                    <a
                      href={svc.setupGuideUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-primary hover:underline font-medium inline-flex items-center"
                    >
                      Documentation <ExternalLink className="w-3 h-3 ml-1" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
