import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { StatusBadge } from '../components/common/StatusBadge';
import { SectionCard } from '../components/common/SectionCard';
import { PrimaryButton, SecondaryButton, DangerButton } from '../components/common/Buttons';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { SimulatedResponseModal } from '../components/common/SimulatedResponseModal';
import { LoadingState } from '../components/common/LoadingState';
import { ErrorState } from '../components/common/ErrorState';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useData } from '../context/DataContext';
import { Incident, Evidence, AISummary } from '../types';
import {
  Cctv,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ShieldAlert,
  MapPin,
  Clock,
  Film,
  FileText,
  User,
  Radio,
  ExternalLink,
} from 'lucide-react';

export const IncidentDetailPage: React.FC = () => {
  const { incidentId } = useParams<{ incidentId: string }>();
  const navigate = useNavigate();
  const { role } = useAuth();
  const { success, error, warning } = useToast();
  const { refreshData } = useData();

  const [incident, setIncident] = useState<Incident | null>(null);
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Dialog states
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [dismissModalOpen, setDismissModalOpen] = useState(false);
  const [escalateModalOpen, setEscalateModalOpen] = useState(false);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [simulatedModalOpen, setSimulatedModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Operator note input
  const [noteInput, setNoteInput] = useState('');

  const fetchDetail = async () => {
    if (!incidentId) return;
    setIsLoading(true);
    setErrorMessage('');
    try {
      const data = await api.getIncidentDetail(incidentId);
      setIncident(data.incident);
      setEvidence(data.evidence);
    } catch (err) {
      setErrorMessage(String(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [incidentId]);

  // Request AI Summary
  const handleRequestAISummary = async () => {
    if (!incident) return;
    setIsSummarizing(true);
    try {
      const updated = await api.summarizeIncident(incident.incidentId);
      setIncident(updated);
      success('AI Summary Generated', `Gemini safety analysis completed for ${incident.incidentId}`);
      await refreshData();
    } catch (err) {
      error('Analysis Failed', String(err));
    } finally {
      setIsSummarizing(false);
    }
  };

  // State machine actions
  const handleVerify = async (reason: string) => {
    if (!incident) return;
    setActionLoading(true);
    try {
      const updated = await api.verifyIncident(incident.incidentId, reason, noteInput);
      setIncident(updated);
      setVerifyModalOpen(false);
      setNoteInput('');
      success('Incident Verified', `Incident ${incident.incidentId} confirmed by operator.`);
      await refreshData();
    } catch (err) {
      error('Verification Error', String(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDismiss = async (reason: string) => {
    if (!incident) return;
    setActionLoading(true);
    try {
      const updated = await api.dismissIncident(incident.incidentId, reason);
      setIncident(updated);
      setDismissModalOpen(false);
      warning('Incident Dismissed', `Incident ${incident.incidentId} dismissed and logged.`);
      await refreshData();
    } catch (err) {
      error('Dismissal Error', String(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleEscalate = async (reason: string) => {
    if (!incident) return;
    setActionLoading(true);
    try {
      const updated = await api.escalateIncident(incident.incidentId, reason);
      setIncident(updated);
      setEscalateModalOpen(false);
      success('Incident Escalated', `Incident ${incident.incidentId} escalated for priority response.`);
      await refreshData();
    } catch (err) {
      error('Escalation Error', String(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleClose = async (reason: string) => {
    if (!incident) return;
    setActionLoading(true);
    try {
      const updated = await api.closeIncident(incident.incidentId, reason);
      setIncident(updated);
      setCloseModalOpen(false);
      success('Incident Closed', `Investigation for ${incident.incidentId} marked as completed.`);
      await refreshData();
    } catch (err) {
      error('Closure Error', String(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSimulatedResponse = async (reason: string) => {
    if (!incident) return;
    setActionLoading(true);
    try {
      const result = await api.dispatchSimulatedResponse(incident.incidentId, reason);
      setIncident(result);
      setSimulatedModalOpen(false);
      success('Simulated Response Executed', result.simulatedNotice);
      await refreshData();
    } catch (err) {
      error('Simulation Error', String(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (isLoading) {
    return <LoadingState message="Retrieving optical telemetry and incident records..." />;
  }

  if (errorMessage || !incident) {
    return (
      <ErrorState
        title="Incident Not Found"
        message={errorMessage || 'The requested incident could not be found.'}
        onRetry={fetchDetail}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        breadcrumbs={[
          { label: 'Incident Center', path: '/incidents' },
          { label: incident.incidentId },
        ]}
        title={`Incident Review — ${incident.incidentId}`}
        description={`Categorized as ${incident.eventType.replace('_', ' ')} on camera ${incident.cameraName || incident.cameraId}.`}
        action={
          <div className="flex items-center space-x-2">
            <StatusBadge status={incident.verificationStatus} />
            <StatusBadge status={incident.responseStatus} />
            {incident.isSimulated && (
              <span className="px-2 py-0.5 rounded-control text-[11px] font-semibold bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
                DEMO RECORD
              </span>
            )}
          </div>
        }
      />

      {/* Main Content: Two Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column — Evidence (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <SectionCard
            title="Optical Evidence & Forensic Playback"
            subtitle={`Source: ${incident.detectionSource.toUpperCase()} • Captured: ${new Date(incident.eventTimestamp).toLocaleString()}`}
          >
            {evidence ? (
              <div className="space-y-3">
                <div className="bg-black rounded-card overflow-hidden border border-borderSubtle aspect-video flex items-center justify-center relative">
                  <video
                    src={evidence.mediaUrl}
                    controls
                    poster={evidence.thumbnailUrl}
                    className="w-full h-full object-contain"
                  />
                </div>

                {/* Evidence Metadata Grid */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2 bg-[#F8FAFC] border border-borderSubtle rounded-control">
                    <span className="text-[10px] text-slateText-muted uppercase block">Evidence ID</span>
                    <strong className="font-mono text-slateText-main">{evidence.evidenceId}</strong>
                  </div>
                  <div className="p-2 bg-[#F8FAFC] border border-borderSubtle rounded-control">
                    <span className="text-[10px] text-slateText-muted uppercase block">Resolution</span>
                    <strong className="text-slateText-main">{evidence.resolution || '1080p FHD'}</strong>
                  </div>
                  <div className="p-2 bg-[#F8FAFC] border border-borderSubtle rounded-control">
                    <span className="text-[10px] text-slateText-muted uppercase block">Status</span>
                    <strong className="text-[#237A57] uppercase">{evidence.processingStatus}</strong>
                  </div>
                </div>

                {/* Extracted Keyframes */}
                {evidence.extractedFrames && evidence.extractedFrames.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-slateText-muted uppercase flex items-center">
                      <Film className="w-3.5 h-3.5 mr-1" />
                      Extracted Candidate Frames
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {evidence.extractedFrames.map((frame, idx) => (
                        <div key={idx} className="border border-borderSubtle rounded-control overflow-hidden bg-black aspect-video">
                          <img src={frame} alt={`Frame ${idx}`} className="w-full h-full object-cover" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slateText-muted bg-slate-50 rounded-control border border-borderSubtle">
                No video attachment stored for this telemetry event.
              </div>
            )}
          </SectionCard>

          {/* Operator Action Bar & State Machine */}
          <SectionCard
            title="Operator Decision Controls"
            subtitle="Consequential review decisions update immutable audit logs"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <PrimaryButton
                  icon={CheckCircle2}
                  onClick={() => setVerifyModalOpen(true)}
                  disabled={incident.verificationStatus === 'verified'}
                  className="bg-[#237A57] hover:bg-[#1b5e43]"
                >
                  Verify Incident
                </PrimaryButton>

                <SecondaryButton
                  icon={XCircle}
                  onClick={() => setDismissModalOpen(true)}
                  disabled={incident.verificationStatus === 'dismissed'}
                >
                  Dismiss Alert
                </SecondaryButton>

                <SecondaryButton
                  icon={AlertTriangle}
                  onClick={() => setEscalateModalOpen(true)}
                  disabled={incident.responseStatus === 'escalated'}
                >
                  Escalate Incident
                </SecondaryButton>

                <PrimaryButton
                  icon={ShieldAlert}
                  onClick={() => setSimulatedModalOpen(true)}
                  className="bg-[#7C3AED] hover:bg-[#6D28D9]"
                >
                  Simulate Response Drill
                </PrimaryButton>

                <SecondaryButton
                  onClick={() => setCloseModalOpen(true)}
                  disabled={incident.responseStatus === 'closed'}
                >
                  Close Incident
                </SecondaryButton>
              </div>

              {/* Operator Notes Box */}
              <div className="pt-2 border-t border-borderSubtle space-y-2">
                <label className="block text-[11px] font-semibold text-slateText-muted uppercase tracking-wider">
                  Operator Investigation Journal
                </label>
                <div className="bg-[#F8FAFC] border border-borderSubtle rounded-control p-3 text-xs text-slateText-main whitespace-pre-wrap leading-relaxed">
                  {incident.operatorNotes || 'No notes currently attached to this incident.'}
                </div>
              </div>
            </div>
          </SectionCard>
        </div>

        {/* Right Column — AI Evaluation & Location Context (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* AI-Assisted Safety Summary */}
          <SectionCard
            title="AI-Assisted Safety Summary"
            subtitle="Objective optical scene analysis powered by Gemini"
            action={
              <PrimaryButton
                size="sm"
                icon={Sparkles}
                onClick={handleRequestAISummary}
                isLoading={isSummarizing}
                className="bg-brand-primary"
              >
                {incident.aiSummary ? 'Re-Analyze with Gemini' : 'Request AI Summary'}
              </PrimaryButton>
            }
          >
            {incident.aiSummary ? (
              <div className="space-y-3 text-xs">
                {/* Summary Statement */}
                <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-control p-3 text-slateText-main leading-relaxed">
                  <p className="font-medium text-brand-primary mb-1 text-[11px] uppercase tracking-wider flex items-center">
                    <Sparkles className="w-3.5 h-3.5 mr-1" />
                    Objective Scene Description
                  </p>
                  <p className="text-xs">{incident.aiSummary.summary}</p>
                </div>

                {/* Observable Details */}
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slateText-muted uppercase tracking-wider">
                    Observable Scene Dynamics
                  </span>
                  <ul className="list-disc pl-4 space-y-1 text-slateText-main text-xs">
                    {incident.aiSummary.observedActivity.map((act, i) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>
                </div>

                {/* Uncertainties & Limitations */}
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#B7791F] uppercase tracking-wider flex items-center">
                    <AlertTriangle className="w-3.5 h-3.5 mr-1" />
                    Uncertainties & Sensor Limitations
                  </span>
                  <ul className="list-disc pl-4 space-y-1 text-slateText-muted text-[11px]">
                    {incident.aiSummary.uncertainties.map((unc, i) => (
                      <li key={i}>{unc}</li>
                    ))}
                  </ul>
                </div>

                {/* Human Review Reminder Footer */}
                <div className="p-2.5 bg-slate-50 border border-borderSubtle rounded-control text-[11px] text-slateText-muted flex items-center justify-between">
                  <span>Evaluator: <strong>{incident.aiSummary.modelUsed}</strong></span>
                  <span className="text-[#237A57] font-semibold">Human Review Required: Yes</span>
                </div>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slateText-muted bg-slate-50 rounded-control border border-borderSubtle space-y-2">
                <Sparkles className="w-6 h-6 text-brand-primary mx-auto" />
                <p className="font-medium text-slateText-main">Gemini Safety Evaluation Pending</p>
                <p className="text-[11px]">Click "Request AI Summary" above to perform a neutral, structured evaluation of this footage.</p>
              </div>
            )}
          </SectionCard>

          {/* Geospatial Context Mini-Card */}
          <SectionCard
            title="Sensor Location Context"
            subtitle={`${incident.locationLabel || 'Civic Sector'}`}
          >
            <div className="space-y-2 text-xs">
              <div className="p-2.5 bg-[#F8FAFC] rounded-control border border-borderSubtle space-y-1">
                <div className="flex justify-between">
                  <span className="text-slateText-muted">Camera ID:</span>
                  <Link to="/cameras" className="font-mono text-brand-primary font-semibold hover:underline">
                    {incident.cameraId}
                  </Link>
                </div>
                <div className="flex justify-between">
                  <span className="text-slateText-muted">Coordinates:</span>
                  <span className="font-mono text-slateText-main">
                    {incident.latitude ? `${incident.latitude.toFixed(4)}°, ${incident.longitude?.toFixed(4)}°` : 'Standard Sector Grid'}
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <button
                  onClick={() => navigate('/map')}
                  className="w-full py-2 px-3 border border-borderSubtle rounded-control text-xs font-medium text-brand-primary hover:bg-slate-50 transition-colors flex items-center justify-center"
                >
                  <MapPin className="w-3.5 h-3.5 mr-1" />
                  View Incident Marker on Live Map
                </button>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        isOpen={verifyModalOpen}
        title="Verify Safety Incident"
        description="Confirming verification indicates that an authorized operator has inspected optical telemetry and validated anomalous scene dynamics."
        confirmLabel="Confirm Verification"
        requireReason={true}
        reasonPlaceholder="Detail visual indicators observed during verification..."
        onConfirm={handleVerify}
        onCancel={() => setVerifyModalOpen(false)}
        isLoading={actionLoading}
      />

      <ConfirmDialog
        isOpen={dismissModalOpen}
        title="Dismiss Safety Alert"
        description="Dismissing will close this candidate incident as a false signal or non-hazardous activity. A rationale must be provided for audit tracking."
        confirmLabel="Dismiss Incident"
        isDestructive={true}
        requireReason={true}
        reasonPlaceholder="Explain rationale for dismissal (e.g. municipal cleaning crew, false motion trigger)..."
        onConfirm={handleDismiss}
        onCancel={() => setDismissModalOpen(false)}
        isLoading={actionLoading}
      />

      <ConfirmDialog
        isOpen={escalateModalOpen}
        title="Escalate Safety Incident"
        description="Escalating flags this verified event for supervisor attention and tactical zone coordinator notification."
        confirmLabel="Escalate to Watch Commander"
        requireReason={true}
        reasonPlaceholder="Specify escalation necessity and immediate next steps..."
        onConfirm={handleEscalate}
        onCancel={() => setEscalateModalOpen(false)}
        isLoading={actionLoading}
      />

      <ConfirmDialog
        isOpen={closeModalOpen}
        title="Close Incident Investigation"
        description="Marking as closed concludes active operational monitoring for this record."
        confirmLabel="Close Record"
        requireReason={true}
        reasonPlaceholder="Resolution summary..."
        onConfirm={handleClose}
        onCancel={() => setCloseModalOpen(false)}
        isLoading={actionLoading}
      />

      {/* Simulated Response Protocol Modal */}
      <SimulatedResponseModal
        isOpen={simulatedModalOpen}
        incident={incident}
        onConfirm={handleSimulatedResponse}
        onCancel={() => setSimulatedModalOpen(false)}
        isLoading={actionLoading}
      />
    </div>
  );
};
