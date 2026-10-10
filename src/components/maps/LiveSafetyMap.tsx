import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Camera, Incident } from '../../types';
import { Cctv, AlertTriangle, CheckCircle2, ZoomIn, ZoomOut, RotateCcw, MapPin, Info, ExternalLink } from 'lucide-react';
import { MapLegend } from './MapLegend';

interface LiveSafetyMapProps {
  cameras: Camera[];
  incidents: Incident[];
  selectedCameraId?: string | null;
  selectedIncidentId?: string | null;
  onSelectCamera: (camera: Camera) => void;
  onSelectIncident: (incident: Incident) => void;
  filterMode?: 'all' | 'cameras' | 'incidents';
  height?: string;
}

export const LiveSafetyMap: React.FC<LiveSafetyMapProps> = ({
  cameras,
  incidents,
  selectedCameraId,
  selectedIncidentId,
  onSelectCamera,
  onSelectIncident,
  filterMode = 'all',
  height = 'h-[580px]',
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [activeInfoWindow, setActiveInfoWindow] = useState<{
    type: 'camera' | 'incident';
    data: Camera | Incident;
    x: number;
    y: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Geographic boundaries around Civic Center (SF demo coordinates)
  // Lat: ~37.770 to 37.795, Lng: -122.425 to -122.390
  const bounds = useMemo(() => {
    return {
      minLat: 37.7700,
      maxLat: 37.7960,
      minLng: -122.4250,
      maxLng: -122.3900,
    };
  }, []);

  // Project lat/lng to percentage coordinates on map canvas
  const projectCoordinates = (lat: number, lng: number) => {
    const latSpan = bounds.maxLat - bounds.minLat;
    const lngSpan = bounds.maxLng - bounds.minLng;

    const xPercent = ((lng - bounds.minLng) / lngSpan) * 100;
    const yPercent = (1 - (lat - bounds.minLat) / latSpan) * 100;

    return { x: Math.max(5, Math.min(95, xPercent)), y: Math.max(5, Math.min(95, yPercent)) };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setActiveInfoWindow(null);
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${height} bg-[#172536] border border-borderSubtle rounded-card overflow-hidden select-none cursor-grab active:cursor-grabbing shadow-card`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Tactical GIS Map Canvas */}
      <div
        className="absolute inset-0 w-full h-full transition-transform duration-75"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Background Grid Pattern */}
        <svg className="w-full h-full absolute inset-0 opacity-20 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#60A5FA" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid-pattern)" />
        </svg>

        {/* Vector Roadways and Districts */}
        <svg className="w-full h-full absolute inset-0 pointer-events-none opacity-40">
          {/* Main Boulevards */}
          <path d="M 50,20 L 600,350 L 950,500" stroke="#38BDF8" strokeWidth="3" fill="none" strokeDasharray="4,4" />
          <path d="M 150,550 L 550,250 L 900,100" stroke="#38BDF8" strokeWidth="2.5" fill="none" />
          <path d="M 300,50 L 350,550" stroke="#64748B" strokeWidth="2" fill="none" />
          <path d="M 750,50 L 700,550" stroke="#64748B" strokeWidth="2" fill="none" />

          {/* District Labels */}
          <text x="180" y="160" fill="#94A3B8" fontSize="11" fontWeight="600" letterSpacing="1">
            CIVIC CENTER DISTRICT [ZONE 1]
          </text>
          <text x="520" y="220" fill="#94A3B8" fontSize="11" fontWeight="600" letterSpacing="1">
            TRANSIT HUB & LEVEL 1 CONCOURSE
          </text>
          <text x="680" y="420" fill="#94A3B8" fontSize="11" fontWeight="600" letterSpacing="1">
            FINANCIAL CORRIDOR [ZONE 3]
          </text>
          <text x="780" y="140" fill="#94A3B8" fontSize="11" fontWeight="600" letterSpacing="1">
            WATERFRONT PERIMETER [PIER 14]
          </text>
        </svg>

        {/* Camera Markers */}
        {(filterMode === 'all' || filterMode === 'cameras') &&
          cameras.map(camera => {
            const { x, y } = projectCoordinates(camera.latitude, camera.longitude);
            const isSelected = selectedCameraId === camera.cameraId;
            const isOnline = camera.status === 'online';

            return (
              <div
                key={camera.cameraId}
                style={{ left: `${x}%`, top: `${y}%` }}
                onClick={e => {
                  e.stopPropagation();
                  onSelectCamera(camera);
                  setActiveInfoWindow({ type: 'camera', data: camera, x, y });
                }}
                className="absolute transform -translate-x-1/2 -translate-y-1/2 cursor-pointer z-10 group"
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform duration-150 shadow-md ${
                    isSelected ? 'ring-4 ring-blue-400 scale-125' : 'hover:scale-110'
                  } ${
                    isOnline ? 'bg-[#2563A6] text-white' : 'bg-[#64748B] text-slate-200'
                  }`}
                >
                  <Cctv className="w-3.5 h-3.5" />
                </div>
                {/* Tooltip on hover */}
                <div className="hidden group-hover:block absolute bottom-8 left-1/2 -translate-x-1/2 bg-white text-slateText-main text-[10px] font-semibold px-2 py-1 rounded shadow-dropdown whitespace-nowrap pointer-events-none z-20 border border-borderSubtle">
                  {camera.name} ({camera.cameraId})
                </div>
              </div>
            );
          })}

        {/* Incident Markers */}
        {(filterMode === 'all' || filterMode === 'incidents') &&
          incidents.map(incident => {
            if (!incident.latitude || !incident.longitude) return null;
            const { x, y } = projectCoordinates(incident.latitude, incident.longitude);
            const isSelected = selectedIncidentId === incident.incidentId;
            const isPending = incident.verificationStatus === 'pending_review';
            const isVerified = incident.verificationStatus === 'verified';

            const bgClass = isPending ? 'bg-[#B42318]' : isVerified ? 'bg-[#237A57]' : 'bg-[#64748B]';

            return (
              <div
                key={incident.incidentId}
                style={{ left: `${x}%`, top: `${y}%` }}
                onClick={e => {
                  e.stopPropagation();
                  onSelectIncident(incident);
                  setActiveInfoWindow({ type: 'incident', data: incident, x, y });
                }}
                className="absolute transform -translate-x-1/2 -translate-y-1/2 cursor-pointer z-20 group ml-3 -mt-3"
              >
                <div
                  className={`w-6 h-6 rounded-control flex items-center justify-center text-white transition-transform shadow-md ${
                    isSelected ? 'ring-4 ring-red-400 scale-125' : 'hover:scale-110'
                  } ${bgClass}`}
                >
                  {isPending ? (
                    <AlertTriangle className="w-3.5 h-3.5 animate-bounce" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                </div>
                {/* Ping ring for pending incident */}
                {isPending && (
                  <span className="absolute -inset-1 rounded-control bg-red-500 opacity-60 animate-ping pointer-events-none" />
                )}
                <div className="hidden group-hover:block absolute bottom-7 left-1/2 -translate-x-1/2 bg-white text-slateText-main text-[10px] font-semibold px-2 py-1 rounded shadow-dropdown whitespace-nowrap pointer-events-none z-30 border border-borderSubtle">
                  {incident.incidentId} — {incident.eventType.replace('_', ' ')}
                </div>
              </div>
            );
          })}

        {/* Selected Marker Info Window */}
        {activeInfoWindow && (
          <div
            style={{
              left: `${activeInfoWindow.x}%`,
              top: `${activeInfoWindow.y}%`,
            }}
            onClick={e => e.stopPropagation()}
            className="absolute z-40 transform -translate-x-1/2 -translate-y-full mb-4 w-64 bg-white border border-borderSubtle rounded-card p-3 shadow-dropdown text-xs"
          >
            <div className="flex items-start justify-between border-b border-borderSubtle pb-1.5 mb-2">
              <span className="font-semibold text-slateText-main text-xs">
                {activeInfoWindow.type === 'camera'
                  ? (activeInfoWindow.data as Camera).name
                  : `Incident ${(activeInfoWindow.data as Incident).incidentId}`}
              </span>
              <button
                onClick={() => setActiveInfoWindow(null)}
                className="text-slateText-muted hover:text-slateText-main text-[10px] font-bold"
              >
                ✕
              </button>
            </div>

            {activeInfoWindow.type === 'camera' ? (
              <div className="space-y-1 text-[11px] text-slateText-muted">
                <p>ID: <strong className="text-slateText-main">{(activeInfoWindow.data as Camera).cameraId}</strong></p>
                <p>Location: {(activeInfoWindow.data as Camera).locationLabel}</p>
                <p>Status: <strong className="text-[#237A57] uppercase">{(activeInfoWindow.data as Camera).status}</strong></p>
              </div>
            ) : (
              <div className="space-y-1 text-[11px] text-slateText-muted">
                <p>Event: <strong className="text-slateText-main capitalize">{(activeInfoWindow.data as Incident).eventType.replace('_', ' ')}</strong></p>
                <p>Status: <strong className="text-brand-primary">{(activeInfoWindow.data as Incident).verificationStatus.replace('_', ' ')}</strong></p>
                <p>Priority: <strong className="text-[#B42318] capitalize">{(activeInfoWindow.data as Incident).reviewPriority}</strong></p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Map Control Buttons */}
      <div className="absolute top-3 right-3 z-30 flex flex-col space-y-1.5 bg-white border border-borderSubtle rounded-control p-1 shadow-subtle">
        <button
          onClick={() => setZoom(prev => Math.min(prev + 0.25, 2.5))}
          title="Zoom In"
          className="p-1.5 text-slateText-muted hover:text-slateText-main hover:bg-slate-100 rounded transition-colors"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => setZoom(prev => Math.max(prev - 0.25, 0.75))}
          title="Zoom Out"
          className="p-1.5 text-slateText-muted hover:text-slateText-main hover:bg-slate-100 rounded transition-colors"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={resetView}
          title="Reset View"
          className="p-1.5 text-slateText-muted hover:text-slateText-main hover:bg-slate-100 rounded transition-colors border-t border-borderSubtle"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Top Banner Notice */}
      <div className="absolute top-3 left-3 z-30 flex items-center space-x-2 bg-white/90 backdrop-blur-sm px-2.5 py-1 rounded-control border border-borderSubtle text-[11px] shadow-sm">
        <span className="w-2 h-2 rounded-full bg-[#237A57] animate-pulse" />
        <span className="font-semibold text-slateText-main">GIS Tactical Coordinates Mode</span>
        <span className="text-slateText-muted hidden sm:inline">• San Francisco Civic Sector</span>
      </div>

      {/* Legend in Bottom Left */}
      <div className="absolute bottom-3 left-3 z-30">
        <MapLegend />
      </div>
    </div>
  );
};
