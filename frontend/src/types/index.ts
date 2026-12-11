export type UserRole = 'OPERATOR' | 'REVIEWER' | 'ADMIN' | 'VIEWER';

export interface UserProfile {
  id?: string;
  user_id?: string;
  username: string;
  email?: string;
  role: UserRole;
  display_name: string;
  is_active?: boolean;
  token?: string;
}

export type EventCategory =
  | 'GENERAL_VIDEO_ANOMALY'
  | 'UNUSUAL_CROWD_CONGESTION'
  | 'POSSIBLE_FALL_OR_DISTRESS'
  | 'BLOCKED_WALKWAY'
  | 'ROAD_SAFETY_CONFLICT'
  | 'ENVIRONMENTAL_ANOMALY'
  | 'NO_EVENT_DETECTED';

export type IncidentStatus =
  | 'PENDING_REVIEW'
  | 'CONFIRMED'
  | 'DISMISSED'
  | 'INCONCLUSIVE';

export type ReviewDecision = 'CONFIRM' | 'DISMISS' | 'INCONCLUSIVE';

export interface EvidenceRecord {
  id: string;
  incident_id: string;
  evidence_type: string;
  file_path: string;
  signed_url?: string | null;
  start_seconds?: number | null;
  end_seconds?: number | null;
  face_blurred: boolean;
  checksum_sha256?: string | null;
  created_at: string;
}

export interface ReviewRecord {
  id: string;
  incident_id: string;
  reviewer_id?: string | null;
  reviewer_username: string;
  reviewer_name: string;
  decision: ReviewDecision | string;
  notes?: string | null;
  created_at: string;
}

export interface Incident {
  id: string;
  incident_code?: string | null;
  source: 'UPLOADED_VIDEO_AI_ANALYSIS' | 'MANUAL_DEMO_EVENT' | string;
  video_id?: string | null;
  camera_id: string;
  model_version: string;
  registered_camera_location: string;
  latitude: number;
  longitude: number;
  event_category: EventCategory | string;
  start_seconds: number;
  end_seconds: number;
  description: string;
  people_involved_count: number;
  visible_distress_cues: string[];
  confidence: number;
  uncertainty_notes: string;
  recommended_review_priority: 'low' | 'medium' | 'high' | string;
  evidence_clip_path?: string | null;
  signed_clip_url?: string | null;
  thumbnail_paths: string[];
  signed_thumbnail_urls?: string[];
  face_blur_applied: boolean;
  status: IncidentStatus | string;
  dismiss_reason?: string | null;
  escalation_notes?: string | null;
  created_at: string;
  updated_at: string;
  reviews: ReviewRecord[];
  evidence_items: EvidenceRecord[];
}

export interface VideoRecord {
  id: string;
  uploaded_by?: string | null;
  original_filename: string;
  stored_path: string;
  normalized_path?: string | null;
  signed_stream_url?: string | null;
  checksum_sha256?: string | null;
  duration_seconds?: number | null;
  fps?: number | null;
  width?: number | null;
  height?: number | null;
  file_size_bytes: number;
  camera_id: string;
  camera_location: string;
  latitude: number;
  longitude: number;
  face_blur_requested: boolean;
  analysis_status: string;
  overall_summary?: string | null;
  limitations?: string | null;
  error_message?: string | null;
  retention_expires_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProcessingJob {
  id: string;
  video_id: string;
  celery_task_id?: string | null;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | string;
  progress: number;
  current_stage: string;
  error_message?: string | null;
  retry_count: number;
  latency_ms?: number | null;
  started_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Camera {
  id: string;
  name: string;
  location_label: string;
  zone: string;
  latitude: number;
  longitude: number;
  status: string;
  is_demo: boolean;
  created_at?: string;
}

export interface AuditLogEntry {
  id: string;
  user_id: string;
  user_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  outcome: string;
  details?: Record<string, any>;
  created_at: string;
}

export interface DatasetStatus {
  dataset_name: string;
  root_dir: string;
  root_exists: boolean;
  validation_status: string;
  videos_found: number;
  videos_missing: number;
  training_video_count: number;
  testing_video_count: number;
  malformed_entries_count: number;
  excluded_categories_count: number;
  processing_status: string;
  manifest_path?: string | null;
  missing_examples: string[];
  malformed_examples: string[];
  excluded_categories: string[];
  last_validated_at?: string | null;
}

export interface SystemHealth {
  status: string;
  backend: string;
  database: string;
  redis: string;
  gemini_configured: boolean;
  gemini_model: string;
  pytorch_ready: boolean;
  active_model_version: string;
  storage: string;
  camera_mode: string;
  limitations_notice: string;
  evidence_disclaimer: string;
  alarm_notice: string;
  timestamp: string;
}

export interface AnalyticsSummary {
  video_metrics: {
    total_uploaded_videos: number;
    total_processed_videos: number;
    active_processing_jobs: number;
    processing_failures: number;
    average_processing_time_ms: number;
  };
  reviewer_activity_metrics: {
    total_candidate_incidents: number;
    pending_review: number;
    confirmed_candidates: number;
    dismissed_candidates: number;
    inconclusive_candidates: number;
    reviews_recorded: number;
    reviews_by_user: { reviewer: string; count: number }[];
  };
  breakdowns: {
    by_category: { category: string; count: number }[];
    by_camera: { camera_id: string; count: number }[];
    by_status: { status: string; count: number }[];
  };
  note: string;
}

export interface WorkflowExecution {
  id: string;
  workflow_name: string;
  incident_id?: string | null;
  notification_id?: string | null;
  execution_id?: string | null;
  status: string;
  attempt_count: number;
  request_payload?: Record<string, any>;
  response_payload?: Record<string, any>;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
}
