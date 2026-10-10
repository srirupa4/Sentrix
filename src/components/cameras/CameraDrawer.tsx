import React from 'react';
import { Camera, Incident } from '../../types';
import { DetailDrawer } from '../common/DetailDrawer';
import { StatusBadge } from '../common/StatusBadge';
import { PrimaryButton, SecondaryButton, DangerButton } from '../common/Buttons';
import { MapPin, Cctv, Clock, Shield, AlertTriangle, ExternalLink, Power, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';

interface CameraDrawerProps {
  camera: Camera | null;
  isOpen: boolean;
  onClose: () => void;
  incidents: Incident[];
  onUpdateStatus?: (cameraId: string, newStatus: Camera['status']) => void;
  onDelete?: (cameraId: string) => void;
  userRole?: string;
}

export const CameraDrawer: React.FC<CameraDrawerProps> = ({
  camera,
  isOpen,
  onClose,
  incidents,
  onUpdateStatus,
  onDelete,
  userRole = 'operator',
}) => {
  if (!camera) return null;

  const cameraIncidents = incidents.filter(i => i.cameraId === camera.cameraId);

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={camera.name}
      subtitle={`ID: ${camera.cameraId} • Type: ${camera.cameraType.toUpperCase()}`}
      width="max-w-lg"
    >
      {/* Status & Quick Attributes */}
      <div className="bg-[#F8FAFC] border border-borderSubtle rounded-card p-3 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slateText-muted">Operational State:</span>
          <StatusBadge status={camera.status} />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slateText-muted">Sensor Protocol:</span>
          <span className="font-semibold text-slateText-main uppercase">{camera.cameraType} Optical</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slateText-muted">Last Recorded Telemetry:</span>
          <span className="text-slateText-main">{camera.lastActivity || 'Active'}</span>
        </div>
      </div>

      {/* Geospatial Context */}
      <div className="border border-borderSubtle rounded-card p-3 space-y-2 text-xs bg-white">
        <div className="flex items-center text-slateText-muted font-medium mb-1">
          <MapPin className="w-3.5 h-3.5 mr-1 text-brand-primary" />
          Registered Coordinates
        </div>
        <p className="font-medium text-slateText-main">{camera.locationLabel}</p>
        <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slateText-muted">
          <div className="bg-slate-50 p-2 rounded-control border border-borderSubtle">
            <span>Latitude:</span> <strong className="text-slateText-main">{camera.latitude.toFixed(6)}°</strong>
          </div>
          <div className="bg-slate-50 p-2 rounded-control border border-borderSubtle">
            <span>Longitude:</span> <strong className="text-slateText-main">{camera.longitude.toFixed(6)}°</strong>
          </div>
        </div>
        <div className="pt-1">
          <a
            href={`https://www.google.com/maps?q=${camera.latitude},${camera.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center text-brand-primary hover:underline text-[11px]"
          >
            <ExternalLink className="w-3 h-3 mr-1" />
            Open in Google Maps External Viewer
          </a>
        </div>
      </div>

      {/* Associated Incidents */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-slateText-main uppercase tracking-wider">
            Linked Incidents ({cameraIncidents.length})
          </h4>
        </div>

        {cameraIncidents.length === 0 ? (
          <p className="text-xs text-slateText-muted bg-slate-50 p-3 rounded-control border border-borderSubtle text-center">
            No safety incidents logged for this camera.
          </p>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {cameraIncidents.map(inc => (
              <div
                key={inc.incidentId}
                className="p-2.5 bg-white border border-borderSubtle rounded-control hover:border-brand-primary transition-colors flex items-center justify-between text-xs"
              >
                <div>
                  <Link
                    to={`/incidents/${inc.incidentId}`}
                    className="font-semibold text-brand-primary hover:underline block"
                  >
                    {inc.incidentId}
                  </Link>
                  <span className="text-[11px] text-slateText-muted capitalize">
                    {inc.eventType.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-right space-y-1">
                  <StatusBadge status={inc.verificationStatus} size="sm" />
                  <p className="text-[10px] text-slateText-muted">
                    {new Date(inc.eventTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Operator Actions */}
      <div className="pt-2 border-t border-borderSubtle space-y-2">
        <h4 className="text-[11px] font-semibold text-slateText-muted uppercase tracking-wider">
          Sensor State Override
        </h4>
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => onUpdateStatus && onUpdateStatus(camera.cameraId, 'online')}
            disabled={camera.status === 'online'}
            className="p-2 text-xs rounded-control border border-[#BBF7D0] bg-[#DCFCE7] text-[#166534] hover:bg-[#bbf7d0] disabled:opacity-40 font-medium transition-colors"
          >
            Set Online
          </button>
          <button
            onClick={() => onUpdateStatus && onUpdateStatus(camera.cameraId, 'maintenance')}
            disabled={camera.status === 'maintenance'}
            className="p-2 text-xs rounded-control border border-[#FDE68A] bg-[#FEF3C7] text-[#92400E] hover:bg-[#fde68a] disabled:opacity-40 font-medium transition-colors"
          >
            Maintenance
          </button>
          <button
            onClick={() => onUpdateStatus && onUpdateStatus(camera.cameraId, 'offline')}
            disabled={camera.status === 'offline'}
            className="p-2 text-xs rounded-control border border-[#FECACA] bg-[#FEE2E2] text-[#991B1B] hover:bg-[#fecaca] disabled:opacity-40 font-medium transition-colors"
          >
            Set Offline
          </button>
        </div>

        {userRole === 'admin' && onDelete && (
          <div className="pt-2">
            <DangerButton
              onClick={() => onDelete(camera.cameraId)}
              size="sm"
              className="w-full"
            >
              De-register Camera from SafeGrid
            </DangerButton>
          </div>
        )}
      </div>
    </DetailDrawer>
  );
};
