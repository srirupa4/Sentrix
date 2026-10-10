import { Incident, Evidence, DetectionSource, EventCategory, ReviewPriority } from '../types';
import { firestoreService } from './firestoreService';

export interface IngestionOptions {
  cameraId: string;
  source: DetectionSource;
  eventType: EventCategory;
  priority?: ReviewPriority;
  notes?: string;
  mediaUrl?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  fileSizeBytes?: number;
}

class VideoService {
  public async processSampleIngestion(options: IngestionOptions): Promise<{ incident: Incident; evidence: Evidence }> {
    const camera = await firestoreService.getCameraById(options.cameraId);
    if (!camera) {
      throw new Error(`Camera with ID ${options.cameraId} not found.`);
    }

    // Deduplication check: verify no identical category is active within recent timeframe
    const existingIncidents = await firestoreService.getIncidents();
    const isDuplicate = existingIncidents.some(
      i => i.cameraId === options.cameraId &&
           i.eventType === options.eventType &&
           i.verificationStatus === 'pending_review' &&
           Date.now() - new Date(i.createdAt).getTime() < 1000 * 60 * 15 // within 15 mins
    );

    if (isDuplicate) {
      console.warn(`[VideoService] Deduplication warning: Recent active event for ${options.cameraId} and ${options.eventType} already exists.`);
    }

    const timestamp = new Date().toISOString();
    const incidentId = `INC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const evidenceId = `EVD-${Math.floor(1000 + Math.random() * 9000)}`;

    const evidence: Evidence = {
      evidenceId,
      incidentId,
      cameraId: camera.cameraId,
      storageReference: `evidence/${incidentId.toLowerCase()}_sample.mp4`,
      mediaType: 'video/mp4',
      processingStatus: 'ready',
      isSimulated: options.source === 'demo',
      mediaUrl: options.mediaUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      thumbnailUrl: options.thumbnailUrl || 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=640&q=80',
      durationSeconds: options.durationSeconds || 15,
      fileSizeBytes: options.fileSizeBytes || 2500000,
      fps: 30,
      resolution: '1920x1080',
      extractedFrames: [
        'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=480&q=80',
        'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=480&q=80',
      ],
      createdAt: timestamp,
    };

    const incident: Incident = {
      incidentId,
      cameraId: camera.cameraId,
      cameraName: camera.name,
      locationLabel: camera.locationLabel,
      latitude: camera.latitude,
      longitude: camera.longitude,
      eventType: options.eventType,
      eventTimestamp: timestamp,
      detectionSource: options.source,
      verificationStatus: 'pending_review',
      responseStatus: 'idle',
      reviewPriority: options.priority || 'high',
      evidenceReference: evidenceId,
      aiAnalysisStatus: 'not_requested',
      operatorNotes: options.notes || `Candidate event created via ${options.source} workflow.`,
      isSimulated: options.source === 'demo',
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await firestoreService.createEvidence(evidence);
    await firestoreService.createIncident(incident);

    // Audit log
    await firestoreService.createAuditLog({
      actorId: 'system-ingestion-worker',
      actorName: 'Ingestion Pipeline Service',
      actorEmail: 'pipeline@safegrid.internal',
      action: 'incident.created',
      entityType: 'incident',
      entityId: incidentId,
      outcome: 'success',
      reason: `Ingested ${options.eventType} event from camera ${camera.cameraId} (source: ${options.source})`,
      metadata: { evidenceId, isSimulated: incident.isSimulated },
    });

    return { incident, evidence };
  }
}

export const videoService = new VideoService();
