import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { PrimaryButton, SecondaryButton } from '../components/common/Buttons';
import { SectionCard } from '../components/common/SectionCard';
import { LiveSafetyMap } from '../components/maps/LiveSafetyMap';
import { useData } from '../context/DataContext';
import {
  Cctv,
  Radio,
  Clock,
  CheckCircle2,
  Play,
  ArrowRight,
  ShieldAlert,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

export const DashboardPage: React.FC = () => {
  const { summary, cameras, incidents, runDemoSimulation, isSimulating } = useData();
  const navigate = useNavigate();

  const cameraPieData = [
    { name: 'Online', value: summary?.cameraStatusCounts.online || 0, color: '#237A57' },
    { name: 'Maintenance', value: summary?.cameraStatusCounts.maintenance || 0, color: '#B7791F' },
    { name: 'Offline', value: summary?.cameraStatusCounts.offline || 0, color: '#B42318' },
    { name: 'Degraded', value: summary?.cameraStatusCounts.degraded || 0, color: '#EA580C' },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Row 1: Header */}
      <PageHeader
        title="Command Overview"
        description="Monitor optical camera availability, review potential safety signals, and coordinate tactical response."
        action={
          <div className="flex items-center space-x-2">
            <span className="hidden sm:inline-flex items-center px-2 py-1 rounded-control text-xs font-semibold bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
              <Radio className="w-3.5 h-3.5 mr-1.5 text-[#B7791F] animate-pulse" />
              Demo Mode Active
            </span>
            <PrimaryButton
              icon={Play}
              onClick={() => runDemoSimulation()}
              isLoading={isSimulating}
              className="bg-brand-secondary hover:bg-brand-secondary-hover"
            >
              Run Demo Simulation
            </PrimaryButton>
          </div>
        }
      />

      {/* Row 2: Four-Column Statistics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Registered Cameras"
          value={summary?.registeredCameras ?? 0}
          icon={Cctv}
          subtext="Optical sensor fleet"
          statusColor="#2563A6"
          onClick={() => navigate('/cameras')}
        />
        <StatCard
          label="Online Cameras"
          value={summary?.onlineCameras ?? 0}
          icon={Radio}
          subtext={`${Math.round(((summary?.onlineCameras || 0) / Math.max(summary?.registeredCameras || 1, 1)) * 100)}% telemetry online`}
          statusColor="#237A57"
          onClick={() => navigate('/cameras')}
        />
        <StatCard
          label="Pending Review"
          value={summary?.pendingReview ?? 0}
          icon={Clock}
          subtext="Awaiting operator triage"
          statusColor="#B7791F"
          onClick={() => navigate('/incidents')}
        />
        <StatCard
          label="Incidents Verified"
          value={summary?.incidentsVerified ?? 0}
          icon={CheckCircle2}
          subtext="Confirmed safety events"
          statusColor="#237A57"
          onClick={() => navigate('/incidents')}
        />
      </div>

      {/* Row 3: Two-Column Layout (Recent Incidents 60% vs Camera Status 40%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Recent Incidents table (~60%) */}
        <div className="lg:col-span-7">
          <SectionCard
            title="Recent Safety Signals"
            subtitle="Latest candidate and verified events requiring situational awareness"
            action={
              <button
                onClick={() => navigate('/incidents')}
                className="text-xs font-medium text-brand-primary hover:underline flex items-center"
              >
                View all incidents <ArrowRight className="w-3 h-3 ml-1" />
              </button>
            }
          >
            {(!summary?.recentIncidents || summary.recentIncidents.length === 0) ? (
              <p className="text-xs text-slateText-muted py-6 text-center">No recent incidents recorded.</p>
            ) : (
              <div className="divide-y divide-borderSubtle">
                {summary.recentIncidents.map(inc => (
                  <div
                    key={inc.incidentId}
                    onClick={() => navigate(`/incidents/${inc.incidentId}`)}
                    className="py-3 flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors px-1 rounded-control"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center space-x-2">
                        <span className="font-semibold text-xs text-brand-primary">{inc.incidentId}</span>
                        <span className="text-xs text-slateText-main font-medium capitalize">
                          {inc.eventType.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slateText-muted">
                        {inc.cameraName || inc.cameraId} • {new Date(inc.eventTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <StatusBadge status={inc.verificationStatus} size="sm" />
                      <StatusBadge status={inc.reviewPriority} size="sm" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        {/* Right: Camera Status Distribution Panel (~40%) */}
        <div className="lg:col-span-5">
          <SectionCard
            title="Sensor Availability & Health"
            subtitle="Optical sensor network operational telemetry"
            action={
              <button
                onClick={() => navigate('/cameras')}
                className="text-xs font-medium text-brand-primary hover:underline flex items-center"
              >
                Manage <ArrowRight className="w-3 h-3 ml-1" />
              </button>
            }
          >
            <div className="flex items-center justify-between pt-1 pb-3">
              <div className="h-40 w-40 relative flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={cameraPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={36}
                      outerRadius={58}
                      paddingAngle={3}
                    >
                      {cameraPieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 flex-1 pl-4 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#237A57]" />
                    <span className="text-slateText-muted">Online</span>
                  </div>
                  <strong className="text-slateText-main">{summary?.cameraStatusCounts.online || 0}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#B7791F]" />
                    <span className="text-slateText-muted">Maintenance</span>
                  </div>
                  <strong className="text-slateText-main">{summary?.cameraStatusCounts.maintenance || 0}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#B42318]" />
                    <span className="text-slateText-muted">Offline</span>
                  </div>
                  <strong className="text-slateText-main">{summary?.cameraStatusCounts.offline || 0}</strong>
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-borderSubtle rounded-control text-[11px] text-slateText-muted flex items-start space-x-2">
              <Activity className="w-4 h-4 text-brand-primary flex-shrink-0 mt-0.5" />
              <span>
                All sensors operating with optical timestamp synchronization. No packet drop registered in the last 60 minutes.
              </span>
            </div>
          </SectionCard>
        </div>
      </div>

      {/* Row 4: Interactive Tactical GIS Map Preview */}
      <div>
        <SectionCard
          title="Live Tactical Safety Map"
          subtitle="Real-time geographic distribution of registered optical sensors and active incidents"
          action={
            <button
              onClick={() => navigate('/map')}
              className="text-xs font-medium text-brand-primary hover:underline flex items-center"
            >
              Open Full Map Workspace <ArrowRight className="w-3 h-3 ml-1" />
            </button>
          }
        >
          <LiveSafetyMap
            cameras={cameras}
            incidents={incidents}
            onSelectCamera={c => navigate('/cameras')}
            onSelectIncident={i => navigate(`/incidents/${i.incidentId}`)}
            height="h-[420px]"
          />
        </SectionCard>
      </div>
    </div>
  );
};
