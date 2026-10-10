import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { LiveSafetyMap } from '../components/maps/LiveSafetyMap';
import { StatusBadge } from '../components/common/StatusBadge';
import { PrimaryButton, SecondaryButton } from '../components/common/Buttons';
import { FilterBar, FilterSelect } from '../components/common/FilterBar';
import { SectionCard } from '../components/common/SectionCard';
import { ConnectionIndicator } from '../components/common/ConnectionIndicator';
import { useData } from '../context/DataContext';
import { Camera, Incident } from '../types';
import { MapPin, Cctv, AlertTriangle, ExternalLink, ArrowRight, ShieldCheck, Play } from 'lucide-react';

export const LiveMapPage: React.FC = () => {
  const { cameras, incidents, runDemoSimulation, isSimulating } = useData();
  const navigate = useNavigate();

  const [filterMode, setFilterMode] = useState<'all' | 'cameras' | 'incidents'>('all');
  const [selectedCamera, setSelectedCamera] = useState<Camera | null>(cameras[0] || null);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  const handleSelectCamera = (camera: Camera) => {
    setSelectedCamera(camera);
    setSelectedIncident(null);
  };

  const handleSelectIncident = (incident: Incident) => {
    setSelectedIncident(incident);
    const linkedCam = cameras.find(c => c.cameraId === incident.cameraId);
    if (linkedCam) setSelectedCamera(linkedCam);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <PageHeader
        breadcrumbs={[{ label: 'Monitoring', path: '/dashboard' }, { label: 'Live Safety Map' }]}
        title="Live Safety Map"
        description="Explore registered cameras and potential safety incidents with geographic contextualization."
        action={
          <div className="flex items-center space-x-3">
            <ConnectionIndicator status="connected" label="Telemetry Grid Synced" />
            <PrimaryButton
              icon={Play}
              size="sm"
              onClick={() => runDemoSimulation()}
              isLoading={isSimulating}
              className="bg-brand-secondary hover:bg-brand-secondary-hover"
            >
              Simulate Event
            </PrimaryButton>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="flex items-center justify-between bg-white border border-borderSubtle rounded-card p-3 shadow-subtle">
        <div className="flex items-center space-x-2 text-xs">
          <span className="font-medium text-slateText-muted">Layer Visibility:</span>
          <button
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1 rounded-control text-xs font-medium transition-colors ${
              filterMode === 'all'
                ? 'bg-brand-primary text-white shadow-subtle'
                : 'bg-slate-100 text-slateText-muted hover:text-slateText-main'
            }`}
          >
            All Layers ({cameras.length + incidents.length})
          </button>
          <button
            onClick={() => setFilterMode('cameras')}
            className={`px-3 py-1 rounded-control text-xs font-medium transition-colors ${
              filterMode === 'cameras'
                ? 'bg-brand-primary text-white shadow-subtle'
                : 'bg-slate-100 text-slateText-muted hover:text-slateText-main'
            }`}
          >
            Cameras Fleet ({cameras.length})
          </button>
          <button
            onClick={() => setFilterMode('incidents')}
            className={`px-3 py-1 rounded-control text-xs font-medium transition-colors ${
              filterMode === 'incidents'
                ? 'bg-brand-primary text-white shadow-subtle'
                : 'bg-slate-100 text-slateText-muted hover:text-slateText-main'
            }`}
          >
            Safety Incidents ({incidents.length})
          </button>
        </div>

        <div className="text-[11px] text-slateText-muted hidden md:block">
          Click any sensor marker or incident alert on the tactical grid to inspect
        </div>
      </div>

      {/* Main Workspace (70-75% Map vs 25-30% Right Panel) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Map Workspace (~75% / 9 cols) */}
        <div className="lg:col-span-8 xl:col-span-9">
          <LiveSafetyMap
            cameras={cameras}
            incidents={incidents}
            selectedCameraId={selectedCamera?.cameraId}
            selectedIncidentId={selectedIncident?.incidentId}
            onSelectCamera={handleSelectCamera}
            onSelectIncident={handleSelectIncident}
            filterMode={filterMode}
            height="h-[640px]"
          />
        </div>

        {/* Right Inspection Panel (~25% / 3 cols) */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-4">
          {selectedIncident ? (
            <SectionCard
              title={`Incident ${selectedIncident.incidentId}`}
              subtitle={selectedIncident.eventType.replace('_', ' ').toUpperCase()}
              action={<StatusBadge status={selectedIncident.verificationStatus} size="sm" />}
            >
              <div className="space-y-3 text-xs">
                <div className="bg-[#F8FAFC] border border-borderSubtle rounded-control p-2.5 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slateText-muted">Camera:</span>
                    <strong className="text-slateText-main">{selectedIncident.cameraName || selectedIncident.cameraId}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slateText-muted">Priority:</span>
                    <span className="capitalize font-semibold text-[#B42318]">{selectedIncident.reviewPriority}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slateText-muted">Logged:</span>
                    <span className="text-slateText-muted">
                      {new Date(selectedIncident.eventTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-semibold text-slateText-muted uppercase">Location Description</span>
                  <p className="text-slateText-main text-[11px]">{selectedIncident.locationLabel || 'Civic Center Zone'}</p>
                </div>

                {selectedIncident.aiSummary && (
                  <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-control text-[11px] text-slateText-main">
                    <p className="font-semibold text-brand-primary mb-1">AI Evaluator Synopsis:</p>
                    <p className="line-clamp-3">{selectedIncident.aiSummary.summary}</p>
                  </div>
                )}

                <div className="pt-2 border-t border-borderSubtle">
                  <PrimaryButton
                    size="sm"
                    className="w-full"
                    onClick={() => navigate(`/incidents/${selectedIncident.incidentId}`)}
                  >
                    Open Incident Review <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </PrimaryButton>
                </div>
              </div>
            </SectionCard>
          ) : selectedCamera ? (
            <SectionCard
              title={selectedCamera.name}
              subtitle={`ID: ${selectedCamera.cameraId}`}
              action={<StatusBadge status={selectedCamera.status} size="sm" />}
            >
              <div className="space-y-3 text-xs">
                <div className="bg-[#F8FAFC] border border-borderSubtle rounded-control p-2.5 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slateText-muted">Sensor Protocol:</span>
                    <span className="font-semibold text-slateText-main uppercase">{selectedCamera.cameraType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slateText-muted">Location:</span>
                    <span className="text-slateText-main text-right">{selectedCamera.locationLabel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slateText-muted">Coordinates:</span>
                    <span className="font-mono text-slateText-main">
                      {selectedCamera.latitude.toFixed(4)}°, {selectedCamera.longitude.toFixed(4)}°
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slateText-muted uppercase">
                    Incidents in this Sector ({incidents.filter(i => i.cameraId === selectedCamera.cameraId).length})
                  </span>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {incidents.filter(i => i.cameraId === selectedCamera.cameraId).map(inc => (
                      <div
                        key={inc.incidentId}
                        onClick={() => setSelectedIncident(inc)}
                        className="p-2 border border-borderSubtle rounded-control hover:border-brand-primary cursor-pointer transition-colors flex items-center justify-between text-[11px]"
                      >
                        <div>
                          <span className="font-semibold text-brand-primary">{inc.incidentId}</span>
                          <span className="text-slateText-muted block capitalize">{inc.eventType.replace('_', ' ')}</span>
                        </div>
                        <StatusBadge status={inc.verificationStatus} size="sm" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-borderSubtle">
                  <SecondaryButton
                    size="sm"
                    className="w-full"
                    onClick={() => navigate('/cameras')}
                  >
                    Manage Sensor in Camera Hub
                  </SecondaryButton>
                </div>
              </div>
            </SectionCard>
          ) : (
            <SectionCard title="Geospatial Inspector" subtitle="Select a marker on the map to begin">
              <p className="text-xs text-slateText-muted py-6 text-center">
                Click any camera or incident pin on the map to inspect telemetry details.
              </p>
            </SectionCard>
          )}

          {/* Quick External Map Link */}
          <div className="p-3 bg-white border border-borderSubtle rounded-card shadow-subtle text-xs space-y-1.5">
            <span className="text-[10px] font-semibold text-slateText-muted uppercase block">
              Google Maps Environment Notice
            </span>
            <p className="text-[11px] text-slateText-muted leading-relaxed">
              SafeGrid GIS Vector Grid is actively projecting live coordinate anchors. Add <code className="bg-slate-100 px-1 py-0.5 rounded text-[10px]">VITE_GOOGLE_MAPS_API_KEY</code> to enable Google Maps satellite and hybrid street imagery.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
