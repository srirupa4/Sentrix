import fs from 'fs';
import path from 'path';
import { Camera, Incident, Evidence, AuditLog, UserProfile } from '../types';
import { config } from '../config';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'safegrid_store.json');

interface DatabaseStore {
  users: UserProfile[];
  cameras: Camera[];
  incidents: Incident[];
  evidence: Evidence[];
  auditLogs: AuditLog[];
}

export const INITIAL_USERS: UserProfile[] = [
  {
    uid: 'usr-admin-01',
    displayName: 'Chief Sarah Jenkins',
    email: 's.jenkins@safegrid.gov',
    role: 'admin',
    createdAt: '2026-09-01T08:00:00Z',
    lastLoginAt: new Date().toISOString(),
  },
  {
    uid: 'usr-op-01',
    displayName: 'Officer Marcus Vance',
    email: 'm.vance@safegrid.gov',
    role: 'operator',
    createdAt: '2026-09-15T09:30:00Z',
    lastLoginAt: new Date().toISOString(),
  },
  {
    uid: 'usr-view-01',
    displayName: 'Auditor Elena Rostova',
    email: 'e.rostova@safegrid.gov',
    role: 'viewer',
    createdAt: '2026-10-01T10:00:00Z',
    lastLoginAt: new Date().toISOString(),
  },
];

export const INITIAL_CAMERAS: Camera[] = [
  {
    cameraId: 'CAM-101',
    name: 'Downtown Civic Plaza - North Entrance',
    locationLabel: 'Civic Center District, Zone 1',
    latitude: 37.7749,
    longitude: -122.4194,
    cameraType: 'ptz',
    status: 'online',
    isSimulated: true,
    lastActivity: '2 minutes ago',
    createdAt: '2026-09-10T08:00:00Z',
    updatedAt: new Date().toISOString(),
  },
  {
    cameraId: 'CAM-102',
    name: 'Metro Transit Terminal - Main Concourse',
    locationLabel: 'Transit Hub Level 1',
    latitude: 37.7833,
    longitude: -122.4089,
    cameraType: 'surveillance',
    status: 'online',
    isSimulated: true,
    lastActivity: 'Just now',
    createdAt: '2026-09-12T11:20:00Z',
    updatedAt: new Date().toISOString(),
  },
  {
    cameraId: 'CAM-103',
    name: 'City Hall Boulevard & 4th Avenue',
    locationLabel: 'Public Way Intersection',
    latitude: 37.7794,
    longitude: -122.4172,
    cameraType: 'traffic',
    status: 'online',
    isSimulated: true,
    lastActivity: '1 minute ago',
    createdAt: '2026-09-15T14:45:00Z',
    updatedAt: new Date().toISOString(),
  },
  {
    cameraId: 'CAM-104',
    name: 'Riverfront Boardwalk - Pier 14 Access',
    locationLabel: 'Waterfront Perimeter',
    latitude: 37.7915,
    longitude: -122.3922,
    cameraType: 'dome',
    status: 'maintenance',
    isSimulated: true,
    lastActivity: '3 hours ago',
    createdAt: '2026-09-20T09:00:00Z',
    updatedAt: new Date().toISOString(),
  },
  {
    cameraId: 'CAM-105',
    name: 'Financial District Pedestrian Mall',
    locationLabel: 'Market Corridor, Zone 3',
    latitude: 37.7897,
    longitude: -122.4011,
    cameraType: 'surveillance',
    status: 'online',
    isSimulated: true,
    lastActivity: '4 minutes ago',
    createdAt: '2026-09-25T16:10:00Z',
    updatedAt: new Date().toISOString(),
  },
];

export const INITIAL_EVIDENCE: Evidence[] = [
  {
    evidenceId: 'EVD-9001',
    incidentId: 'INC-2026-001',
    cameraId: 'CAM-102',
    storageReference: 'evidence/demo_crowd_surge.mp4',
    mediaType: 'video/mp4',
    processingStatus: 'ready',
    isSimulated: true,
    mediaUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    thumbnailUrl: 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=640&q=80',
    durationSeconds: 15,
    fileSizeBytes: 2450000,
    fps: 30,
    resolution: '1920x1080',
    extractedFrames: [
      'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=480&q=80',
      'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=480&q=80',
    ],
    createdAt: '2026-10-10T14:30:00Z',
  },
  {
    evidenceId: 'EVD-9002',
    incidentId: 'INC-2026-002',
    cameraId: 'CAM-101',
    storageReference: 'evidence/demo_perimeter_breach.mp4',
    mediaType: 'video/mp4',
    processingStatus: 'ready',
    isSimulated: true,
    mediaUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    thumbnailUrl: 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=640&q=80',
    durationSeconds: 12,
    fileSizeBytes: 1980000,
    fps: 30,
    resolution: '1920x1080',
    extractedFrames: [
      'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=480&q=80',
    ],
    createdAt: '2026-10-10T11:15:00Z',
  },
  {
    evidenceId: 'EVD-9003',
    incidentId: 'INC-2026-003',
    cameraId: 'CAM-103',
    storageReference: 'evidence/demo_unattended_bag.mp4',
    mediaType: 'video/mp4',
    processingStatus: 'ready',
    isSimulated: true,
    mediaUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4',
    thumbnailUrl: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=640&q=80',
    durationSeconds: 18,
    fileSizeBytes: 3100000,
    fps: 30,
    resolution: '1920x1080',
    extractedFrames: [
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=480&q=80',
    ],
    createdAt: '2026-10-10T09:40:00Z',
  },
];

export const INITIAL_INCIDENTS: Incident[] = [
  {
    incidentId: 'INC-2026-001',
    cameraId: 'CAM-102',
    cameraName: 'Metro Transit Terminal - Main Concourse',
    locationLabel: 'Transit Hub Level 1',
    latitude: 37.7833,
    longitude: -122.4089,
    eventType: 'crowd_density',
    eventTimestamp: '2026-10-10T14:30:00Z',
    detectionSource: 'demo',
    verificationStatus: 'pending_review',
    responseStatus: 'idle',
    reviewPriority: 'high',
    evidenceReference: 'EVD-9001',
    aiAnalysisStatus: 'completed',
    aiSummary: {
      summary: 'Demonstration video exhibits rapid pedestrian gathering along transit concourse platform area exceeding standard baseline density thresholds.',
      observedActivity: [
        'Congestion observed near central turnstiles',
        'Pedestrian flow rate reduced by approximately 65%',
        'No physical damage or barrier disruption noted',
      ],
      uncertainties: [
        'Camera angle obscures eastern exit vestibule',
        'Causative factor cannot be determined from optical feed alone',
      ],
      reviewPriority: 'high',
      requiresHumanReview: true,
      modelUsed: 'gemini-1.5-pro-safety-evaluator',
      generatedAt: '2026-10-10T14:31:10Z',
    },
    operatorNotes: 'Initial automated alert flagged during evening rush window. Verification requested by Watch Desk.',
    isSimulated: true,
    createdAt: '2026-10-10T14:30:00Z',
    updatedAt: '2026-10-10T14:31:10Z',
  },
  {
    incidentId: 'INC-2026-002',
    cameraId: 'CAM-101',
    cameraName: 'Downtown Civic Plaza - North Entrance',
    locationLabel: 'Civic Center District, Zone 1',
    latitude: 37.7749,
    longitude: -122.4194,
    eventType: 'perimeter_breach',
    eventTimestamp: '2026-10-10T11:15:00Z',
    detectionSource: 'demo',
    verificationStatus: 'verified',
    responseStatus: 'escalated',
    reviewPriority: 'high',
    evidenceReference: 'EVD-9002',
    aiAnalysisStatus: 'completed',
    aiSummary: {
      summary: 'Movement detected crossing after-hours restricted bollard barrier at the North Civic Plaza gate.',
      observedActivity: [
        'Access point crossed outside authorized operational hours',
        'Physical gate latch shows visual displacement',
      ],
      uncertainties: [
        'Lighting conditions under awning introduce partial glare',
        'Optical feed does not identify personnel or credentials',
      ],
      reviewPriority: 'high',
      requiresHumanReview: true,
      modelUsed: 'gemini-1.5-pro-safety-evaluator',
      generatedAt: '2026-10-10T11:16:00Z',
    },
    operatorNotes: 'Verified by Officer Marcus Vance. Guard post alerted via internal safety intercom.',
    isSimulated: true,
    createdAt: '2026-10-10T11:15:00Z',
    updatedAt: '2026-10-10T11:22:00Z',
  },
  {
    incidentId: 'INC-2026-003',
    cameraId: 'CAM-103',
    cameraName: 'City Hall Boulevard & 4th Avenue',
    locationLabel: 'Public Way Intersection',
    latitude: 37.7794,
    longitude: -122.4172,
    eventType: 'unattended_object',
    eventTimestamp: '2026-10-10T09:40:00Z',
    detectionSource: 'demo',
    verificationStatus: 'pending_review',
    responseStatus: 'idle',
    reviewPriority: 'medium',
    evidenceReference: 'EVD-9003',
    aiAnalysisStatus: 'not_requested',
    operatorNotes: 'Package observed stationary on transit bench for over 25 minutes.',
    isSimulated: true,
    createdAt: '2026-10-10T09:40:00Z',
    updatedAt: '2026-10-10T09:40:00Z',
  },
  {
    incidentId: 'INC-2026-004',
    cameraId: 'CAM-105',
    cameraName: 'Financial District Pedestrian Mall',
    locationLabel: 'Market Corridor, Zone 3',
    latitude: 37.7897,
    longitude: -122.4011,
    eventType: 'motion_anomaly',
    eventTimestamp: '2026-10-09T22:15:00Z',
    detectionSource: 'demo',
    verificationStatus: 'dismissed',
    responseStatus: 'closed',
    reviewPriority: 'low',
    aiAnalysisStatus: 'completed',
    aiSummary: {
      summary: 'Abrupt motion sensor trigger verified as street maintenance sweeper vehicle crossing zone.',
      observedActivity: [
        'Scheduled municipal cleaning utility observed',
        'No unauthorized pedestrian or vehicle hazard',
      ],
      uncertainties: [
        'Reflective vest caused optical flare on lens',
      ],
      reviewPriority: 'low',
      requiresHumanReview: true,
      modelUsed: 'gemini-1.5-pro-safety-evaluator',
      generatedAt: '2026-10-09T22:18:00Z',
    },
    operatorNotes: 'Routine cleaning contractor. Dismissed and closed by Officer Marcus Vance.',
    isSimulated: true,
    createdAt: '2026-10-09T22:15:00Z',
    updatedAt: '2026-10-09T22:25:00Z',
  },
];

export const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    auditId: 'AUD-8001',
    actorId: 'usr-admin-01',
    actorName: 'Chief Sarah Jenkins',
    actorEmail: 's.jenkins@safegrid.gov',
    action: 'system.demo_seed',
    entityType: 'system',
    entityId: 'SYSTEM-ROOT',
    timestamp: '2026-10-10T08:00:00Z',
    outcome: 'success',
    reason: 'Initialized deterministic demo dataset for shift evaluation',
  },
  {
    auditId: 'AUD-8002',
    actorId: 'usr-op-01',
    actorName: 'Officer Marcus Vance',
    actorEmail: 'm.vance@safegrid.gov',
    action: 'incident.verified',
    entityType: 'incident',
    entityId: 'INC-2026-002',
    timestamp: '2026-10-10T11:20:00Z',
    outcome: 'success',
    reason: 'Reviewed optical evidence and confirmed after-hours restricted bollard breach',
  },
  {
    auditId: 'AUD-8003',
    actorId: 'usr-op-01',
    actorName: 'Officer Marcus Vance',
    actorEmail: 'm.vance@safegrid.gov',
    action: 'incident.escalated',
    entityType: 'incident',
    entityId: 'INC-2026-002',
    timestamp: '2026-10-10T11:22:00Z',
    outcome: 'success',
    reason: 'Escalated to local zone dispatch for onsite inspection',
  },
  {
    auditId: 'AUD-8004',
    actorId: 'usr-op-01',
    actorName: 'Officer Marcus Vance',
    actorEmail: 'm.vance@safegrid.gov',
    action: 'incident.dismissed',
    entityType: 'incident',
    entityId: 'INC-2026-004',
    timestamp: '2026-10-09T22:25:00Z',
    outcome: 'success',
    reason: 'Confirmed scheduled sanitation sweeper vehicle; dismissed false alert',
  },
];

class FirestoreService {
  private store: DatabaseStore;

  constructor() {
    this.store = this.loadData();
  }

  private loadData(): DatabaseStore {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn('[FirestoreService] Could not read existing store file, initializing fresh:', e);
    }

    const freshStore: DatabaseStore = {
      users: INITIAL_USERS,
      cameras: INITIAL_CAMERAS,
      incidents: INITIAL_INCIDENTS,
      evidence: INITIAL_EVIDENCE,
      auditLogs: INITIAL_AUDIT_LOGS,
    };
    this.saveData(freshStore);
    return freshStore;
  }

  private saveData(data: DatabaseStore) {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error('[FirestoreService] Failed to write data store:', e);
    }
  }

  // --- Users ---
  public async getUsers(): Promise<UserProfile[]> {
    return [...this.store.users];
  }

  public async getUserById(uid: string): Promise<UserProfile | undefined> {
    return this.store.users.find(u => u.uid === uid);
  }

  public async getUserByEmail(email: string): Promise<UserProfile | undefined> {
    return this.store.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  // --- Cameras ---
  public async getCameras(): Promise<Camera[]> {
    return [...this.store.cameras];
  }

  public async getCameraById(cameraId: string): Promise<Camera | undefined> {
    return this.store.cameras.find(c => c.cameraId === cameraId);
  }

  public async createCamera(camera: Omit<Camera, 'createdAt' | 'updatedAt'>): Promise<Camera> {
    const newCamera: Camera = {
      ...camera,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.store.cameras.unshift(newCamera);
    this.saveData(this.store);
    return newCamera;
  }

  public async updateCamera(cameraId: string, updates: Partial<Camera>): Promise<Camera | null> {
    const index = this.store.cameras.findIndex(c => c.cameraId === cameraId);
    if (index === -1) return null;
    this.store.cameras[index] = {
      ...this.store.cameras[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.saveData(this.store);
    return this.store.cameras[index];
  }

  public async deleteCamera(cameraId: string): Promise<boolean> {
    const initialLen = this.store.cameras.length;
    this.store.cameras = this.store.cameras.filter(c => c.cameraId !== cameraId);
    if (this.store.cameras.length !== initialLen) {
      this.saveData(this.store);
      return true;
    }
    return false;
  }

  // --- Incidents ---
  public async getIncidents(): Promise<Incident[]> {
    return [...this.store.incidents];
  }

  public async getIncidentById(incidentId: string): Promise<Incident | undefined> {
    return this.store.incidents.find(i => i.incidentId === incidentId);
  }

  public async createIncident(incidentData: Omit<Incident, 'createdAt' | 'updatedAt'>): Promise<Incident> {
    const newIncident: Incident = {
      ...incidentData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.store.incidents.unshift(newIncident);
    this.saveData(this.store);
    return newIncident;
  }

  public async updateIncident(incidentId: string, updates: Partial<Incident>): Promise<Incident | null> {
    const index = this.store.incidents.findIndex(i => i.incidentId === incidentId);
    if (index === -1) return null;
    this.store.incidents[index] = {
      ...this.store.incidents[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.saveData(this.store);
    return this.store.incidents[index];
  }

  // --- Evidence ---
  public async getEvidence(): Promise<Evidence[]> {
    return [...this.store.evidence];
  }

  public async getEvidenceById(evidenceId: string): Promise<Evidence | undefined> {
    return this.store.evidence.find(e => e.evidenceId === evidenceId);
  }

  public async getEvidenceByIncidentId(incidentId: string): Promise<Evidence | undefined> {
    return this.store.evidence.find(e => e.incidentId === incidentId);
  }

  public async createEvidence(evidenceData: Evidence): Promise<Evidence> {
    this.store.evidence.unshift(evidenceData);
    this.saveData(this.store);
    return evidenceData;
  }

  // --- Audit Logs ---
  public async getAuditLogs(): Promise<AuditLog[]> {
    return [...this.store.auditLogs];
  }

  public async createAuditLog(logData: Omit<AuditLog, 'auditId' | 'timestamp'>): Promise<AuditLog> {
    const newLog: AuditLog = {
      ...logData,
      auditId: `AUD-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
    };
    this.store.auditLogs.unshift(newLog);
    this.saveData(this.store);
    return newLog;
  }

  // --- Reset & Deterministic Seed ---
  public async resetDemoSeed(): Promise<void> {
    this.store = {
      users: INITIAL_USERS,
      cameras: INITIAL_CAMERAS,
      incidents: INITIAL_INCIDENTS,
      evidence: INITIAL_EVIDENCE,
      auditLogs: INITIAL_AUDIT_LOGS,
    };
    this.saveData(this.store);
  }
}

export const firestoreService = new FirestoreService();
