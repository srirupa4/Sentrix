import { z } from 'zod';

export type UserRole = 'admin' | 'operator' | 'viewer';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  createdAt: string;
  lastLoginAt: string;
}

export type CameraStatus = 'online' | 'offline' | 'maintenance' | 'degraded';
export type CameraType = 'traffic' | 'surveillance' | 'ptz' | 'perimeter' | 'dome';

export interface Camera {
  cameraId: string;
  name: string;
  locationLabel: string;
  latitude: number;
  longitude: number;
  cameraType: CameraType;
  status: CameraStatus;
  isSimulated?: boolean;
  streamUrl?: string;
  lastActivity: string;
  createdAt: string;
  updatedAt: string;
}

export type EventCategory = 
  | 'crowd_density'
  | 'perimeter_breach'
  | 'unattended_object'
  | 'motion_anomaly'
  | 'hazard_detected'
  | 'distress_signal';

export type DetectionSource = 'demo' | 'model' | 'operator';

export type VerificationStatus = 
  | 'pending_review' 
  | 'verified' 
  | 'dismissed' 
  | 'further_review_needed';

export type ResponseStatus = 
  | 'idle' 
  | 'escalated' 
  | 'simulated_dispatched' 
  | 'closed';

export type ReviewPriority = 'low' | 'medium' | 'high';

export type AIAnalysisStatus = 'not_requested' | 'analyzing' | 'completed' | 'failed';

export const AISummarySchema = z.object({
  summary: z.string().min(5),
  observedActivity: z.array(z.string()),
  uncertainties: z.array(z.string()),
  reviewPriority: z.enum(['low', 'medium', 'high']),
  requiresHumanReview: z.literal(true),
  modelUsed: z.string().optional(),
  generatedAt: z.string().optional(),
});

export type AISummary = z.infer<typeof AISummarySchema>;

export interface Incident {
  incidentId: string;
  cameraId: string;
  cameraName?: string;
  locationLabel?: string;
  latitude?: number;
  longitude?: number;
  eventType: EventCategory;
  eventTimestamp: string;
  detectionSource: DetectionSource;
  verificationStatus: VerificationStatus;
  responseStatus: ResponseStatus;
  reviewPriority: ReviewPriority;
  evidenceReference?: string;
  aiSummary?: AISummary;
  aiAnalysisStatus: AIAnalysisStatus;
  operatorNotes?: string;
  isSimulated: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MediaType = 'video/mp4' | 'image/jpeg' | 'image/png';
export type ProcessingStatus = 'pending' | 'processing' | 'ready' | 'error';

export interface Evidence {
  evidenceId: string;
  incidentId: string;
  cameraId: string;
  storageReference: string;
  mediaType: MediaType;
  processingStatus: ProcessingStatus;
  isSimulated: boolean;
  mediaUrl: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  fileSizeBytes?: number;
  fps?: number;
  resolution?: string;
  extractedFrames?: string[];
  createdAt: string;
}

export type AuditAction = 
  | 'auth.login'
  | 'auth.logout'
  | 'incident.created'
  | 'incident.reviewed'
  | 'incident.verified'
  | 'incident.dismissed'
  | 'incident.escalated'
  | 'incident.closed'
  | 'incident.simulated_response'
  | 'camera.created'
  | 'camera.updated'
  | 'camera.deleted'
  | 'ai.summary_requested'
  | 'system.demo_seed'
  | 'system.demo_reset';

export interface AuditLog {
  auditId: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  action: AuditAction;
  entityType: 'incident' | 'camera' | 'evidence' | 'system' | 'auth';
  entityId: string;
  timestamp: string;
  outcome: 'success' | 'failure' | 'rejected';
  reason?: string;
  metadata?: Record<string, unknown>;
}

export interface SystemHealthStatus {
  service: string;
  displayName: string;
  status: 'connected' | 'not_configured' | 'degraded' | 'error';
  lastCheckTime: string;
  message: string;
  setupGuideUrl?: string;
}

export interface DashboardSummary {
  registeredCameras: number;
  onlineCameras: number;
  pendingReview: number;
  incidentsVerified: number;
  recentIncidents: Incident[];
  cameraStatusCounts: {
    online: number;
    offline: number;
    maintenance: number;
    degraded: number;
  };
  eventCategoryCounts: Record<EventCategory, number>;
}

