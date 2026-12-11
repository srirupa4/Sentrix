import axios from 'axios';
import {
  AnalyticsSummary,
  AuditLogEntry,
  Camera,
  DatasetStatus,
  EvidenceRecord,
  Incident,
  ProcessingJob,
  ReviewDecision,
  ReviewRecord,
  SystemHealth,
  UserProfile,
  VideoRecord,
  WorkflowExecution,
} from '../types';

const client = axios.create({
  baseURL: '/api/v1',
  timeout: 60000,
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('safegrid_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function extractError(err: any, fallback: string): Error {
  const detail = err?.response?.data?.detail;
  return new Error(detail || err?.message || fallback);
}

export const api = {
  // Auth
  login: async (username: string, password: string): Promise<UserProfile> => {
    try {
      const { data } = await client.post<UserProfile>('/auth/login', { username, password });
      if (data.token) {
        localStorage.setItem('safegrid_token', data.token);
      }
      return data;
    } catch (err) {
      throw extractError(err, 'Authentication failed');
    }
  },

  getCurrentUser: async (): Promise<UserProfile> => {
    const { data } = await client.get<UserProfile>('/auth/me');
    return data;
  },

  logout: () => {
    localStorage.removeItem('safegrid_token');
  },

  // Health
  getHealth: async (): Promise<SystemHealth> => {
    const { data } = await axios.get<SystemHealth>('/api/health');
    return data;
  },

  getAdminHealth: async (): Promise<SystemHealth> => {
    const { data } = await client.get<SystemHealth>('/admin/system-health');
    return data;
  },

  // Videos
  uploadVideo: async (
    formData: FormData,
    onProgress?: (pct: number) => void
  ): Promise<VideoRecord> => {
    try {
      const { data } = await client.post<VideoRecord>('/videos/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (onProgress && evt.total) {
            onProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });
      return data;
    } catch (err) {
      throw extractError(err, 'Video upload failed');
    }
  },

  analyzeVideo: async (videoId: string): Promise<ProcessingJob> => {
    try {
      const { data } = await client.post<ProcessingJob>(`/videos/${videoId}/analyze`);
      return data;
    } catch (err) {
      throw extractError(err, 'Failed to start analysis job');
    }
  },

  getVideos: async (params?: Record<string, string>): Promise<VideoRecord[]> => {
    const { data } = await client.get<VideoRecord[]>('/videos', { params });
    return data;
  },

  getVideo: async (videoId: string): Promise<VideoRecord> => {
    const { data } = await client.get<VideoRecord>(`/videos/${videoId}`);
    return data;
  },

  deleteVideo: async (videoId: string): Promise<void> => {
    await client.delete(`/videos/${videoId}`);
  },

  // Processing Jobs
  getJobs: async (params?: Record<string, string>): Promise<ProcessingJob[]> => {
    const { data } = await client.get<ProcessingJob[]>('/jobs', { params });
    return data;
  },

  getJob: async (jobId: string): Promise<ProcessingJob> => {
    const { data } = await client.get<ProcessingJob>(`/jobs/${jobId}`);
    return data;
  },

  retryJob: async (jobId: string): Promise<ProcessingJob> => {
    try {
      const { data } = await client.post<ProcessingJob>(`/jobs/${jobId}/retry`);
      return data;
    } catch (err) {
      throw extractError(err, 'Job retry failed');
    }
  },

  // Incidents & Reviews
  getIncidents: async (filters?: Record<string, string>): Promise<Incident[]> => {
    const { data } = await client.get<Incident[]>('/incidents', { params: filters });
    return data;
  },

  getIncident: async (incidentId: string): Promise<Incident> => {
    const { data } = await client.get<Incident>(`/incidents/${incidentId}`);
    return data;
  },

  getIncidentEvidence: async (incidentId: string): Promise<EvidenceRecord[]> => {
    const { data } = await client.get<EvidenceRecord[]>(`/incidents/${incidentId}/evidence`);
    return data;
  },

  getIncidentReviews: async (incidentId: string): Promise<ReviewRecord[]> => {
    const { data } = await client.get<ReviewRecord[]>(`/incidents/${incidentId}/reviews`);
    return data;
  },

  submitReview: async (
    incidentId: string,
    decision: ReviewDecision,
    notes?: string
  ): Promise<Incident> => {
    try {
      const { data } = await client.post<Incident>(`/incidents/${incidentId}/review`, {
        decision,
        notes,
      });
      return data;
    } catch (err) {
      throw extractError(err, 'Failed to submit human review');
    }
  },

  createDemoEvent: async (payload: {
    event_category: string;
    camera_id: string;
    location: string;
    description: string;
    confidence: number;
    recommended_review_priority: string;
  }): Promise<Incident> => {
    const { data } = await client.post<Incident>('/incidents/demo-event', payload);
    return data;
  },

  // Cameras
  getCameras: async (): Promise<Camera[]> => {
    const { data } = await client.get<Camera[]>('/cameras');
    return data;
  },

  // Analytics
  getAnalyticsSummary: async (params?: Record<string, string>): Promise<AnalyticsSummary> => {
    const { data } = await client.get<AnalyticsSummary>('/analytics/summary', { params });
    return data;
  },

  getModelPerformance: async (): Promise<any> => {
    const { data } = await client.get('/analytics/model-performance');
    return data;
  },

  exportReviewSummaryUrl: (format: 'csv' | 'json' = 'csv') => `/api/v1/analytics/export?format=${format}`,

  // Datasets
  getDatasetStatus: async (): Promise<DatasetStatus> => {
    const { data } = await client.get<DatasetStatus>('/datasets/status');
    return data;
  },

  validateDataset: async (): Promise<DatasetStatus> => {
    const { data } = await client.post<DatasetStatus>('/datasets/validate');
    return data;
  },

  configureDatasetRoot: async (rootDir: string): Promise<DatasetStatus> => {
    const { data } = await client.post<DatasetStatus>('/datasets/config', { root_dir: rootDir });
    return data;
  },

  // Admin
  getUsers: async (): Promise<UserProfile[]> => {
    const { data } = await client.get<UserProfile[]>('/admin/users');
    return data;
  },

  createUser: async (payload: {
    username: string;
    email?: string;
    password: string;
    role: string;
    display_name: string;
  }): Promise<UserProfile> => {
    try {
      const { data } = await client.post<UserProfile>('/admin/users', payload);
      return data;
    } catch (err) {
      throw extractError(err, 'Failed to create user');
    }
  },

  updateUser: async (userId: string, payload: Record<string, any>): Promise<UserProfile> => {
    const { data } = await client.patch<UserProfile>(`/admin/users/${userId}`, payload);
    return data;
  },

  createCamera: async (payload: Camera): Promise<Camera> => {
    try {
      const { data } = await client.post<Camera>('/admin/cameras', payload);
      return data;
    } catch (err) {
      throw extractError(err, 'Failed to register camera');
    }
  },

  getModels: async (): Promise<any[]> => {
    const { data } = await client.get('/admin/models');
    return data;
  },

  runModelEvaluation: async (): Promise<any> => {
    const { data } = await client.post('/admin/models/evaluate');
    return data;
  },

  getSettings: async (): Promise<Record<string, any>> => {
    const { data } = await client.get('/admin/settings');
    return data;
  },

  updateSettings: async (settingsPayload: Record<string, any>): Promise<any> => {
    const { data } = await client.put('/admin/settings', { settings: settingsPayload });
    return data;
  },

  purgeExpiredVideos: async (): Promise<{ purged_videos: number }> => {
    const { data } = await client.post('/admin/retention/purge');
    return data;
  },

  // Audit Logs
  getAuditLogs: async (params?: Record<string, any>): Promise<AuditLogEntry[]> => {
    const { data } = await client.get<AuditLogEntry[]>('/audit-logs', { params });
    return data;
  },

  // Automation (n8n)
  getWorkflowExecutions: async (): Promise<WorkflowExecution[]> => {
    const { data } = await client.get<WorkflowExecution[]>('/automation/executions');
    return data;
  },

  getNotifications: async (): Promise<any[]> => {
    const { data } = await client.get('/automation/notifications');
    return data;
  },

  testWorkflow: async (workflow: string, incidentId?: string, simulateFailure = false): Promise<WorkflowExecution> => {
    try {
      const { data } = await client.post<WorkflowExecution>('/automation/test-workflow', {
        workflow,
        incident_id: incidentId,
        simulate_failure: simulateFailure,
      });
      return data;
    } catch (err) {
      throw extractError(err, 'Workflow test failed');
    }
  },
};
