import React, { useState } from 'react';
import { Evidence } from '../../types';
import { DetailDrawer } from '../common/DetailDrawer';
import { StatusBadge } from '../common/StatusBadge';
import { Play, Pause, RotateCcw, FileVideo, Shield, Film, Download, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';

interface EvidenceViewerDrawerProps {
  evidence: Evidence | null;
  isOpen: boolean;
  onClose: () => void;
}

export const EvidenceViewerDrawer: React.FC<EvidenceViewerDrawerProps> = ({
  evidence,
  isOpen,
  onClose,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);

  if (!evidence) return null;

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={`Evidence ${evidence.evidenceId}`}
      subtitle={`Linked to Incident: ${evidence.incidentId}`}
      width="max-w-xl"
    >
      {/* Video / Image Display */}
      <div className="bg-black rounded-card overflow-hidden border border-borderSubtle shadow-subtle relative aspect-video flex items-center justify-center">
        {evidence.mediaType === 'video/mp4' ? (
          <video
            src={evidence.mediaUrl}
            controls
            poster={evidence.thumbnailUrl}
            className="w-full h-full object-contain"
          />
        ) : (
          <img
            src={evidence.mediaUrl}
            alt="Evidence preview"
            className="w-full h-full object-contain"
          />
        )}
      </div>

      {/* Security Disclaimer Banner */}
      <div className="bg-slate-50 border border-borderSubtle rounded-control p-2.5 text-[11px] text-slateText-muted flex items-center justify-between">
        <div className="flex items-center space-x-1.5">
          <Shield className="w-3.5 h-3.5 text-brand-secondary" />
          <span>Restricted Forensic Telemetry — Authorized Viewing Only</span>
        </div>
        <span className="font-semibold text-brand-primary">{evidence.isSimulated ? 'DEMO RECORD' : 'AUDIT ENCRYPTED'}</span>
      </div>

      {/* Media Metadata Table */}
      <div className="bg-white border border-borderSubtle rounded-card p-3 space-y-2 text-xs">
        <h4 className="text-[11px] font-semibold text-slateText-muted uppercase tracking-wider">
          Ingestion & Technical Metadata
        </h4>
        <div className="grid grid-cols-2 gap-2 text-slateText-muted">
          <div className="p-2 bg-[#F8FAFC] rounded-control border border-borderSubtle">
            <span className="block text-[10px] uppercase">Storage Reference</span>
            <strong className="text-slateText-main break-all">{evidence.storageReference}</strong>
          </div>
          <div className="p-2 bg-[#F8FAFC] rounded-control border border-borderSubtle">
            <span className="block text-[10px] uppercase">Processing State</span>
            <strong className="text-[#237A57] uppercase">{evidence.processingStatus}</strong>
          </div>
          <div className="p-2 bg-[#F8FAFC] rounded-control border border-borderSubtle">
            <span className="block text-[10px] uppercase">Native Resolution</span>
            <strong className="text-slateText-main">{evidence.resolution || '1920x1080 (FHD)'}</strong>
          </div>
          <div className="p-2 bg-[#F8FAFC] rounded-control border border-borderSubtle">
            <span className="block text-[10px] uppercase">Framerate & Duration</span>
            <strong className="text-slateText-main">{evidence.fps || 30} fps • {evidence.durationSeconds || 15}s</strong>
          </div>
        </div>
      </div>

      {/* Extracted Frames Gallery */}
      {evidence.extractedFrames && evidence.extractedFrames.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-[11px] font-semibold text-slateText-muted uppercase tracking-wider flex items-center">
            <Film className="w-3.5 h-3.5 mr-1" />
            Extracted Keyframes ({evidence.extractedFrames.length})
          </h4>
          <div className="grid grid-cols-2 gap-2">
            {evidence.extractedFrames.map((frame, i) => (
              <div key={i} className="border border-borderSubtle rounded-control overflow-hidden bg-black aspect-video">
                <img src={frame} alt={`Keyframe ${i}`} className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Incident Shortcut */}
      <div className="pt-2 border-t border-borderSubtle flex items-center justify-between">
        <Link
          to={`/incidents/${evidence.incidentId}`}
          className="inline-flex items-center text-xs font-semibold text-brand-primary hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5 mr-1" />
          Review Linked Incident ({evidence.incidentId})
        </Link>
      </div>
    </DetailDrawer>
  );
};
