import { describe, it, expect, beforeEach } from 'vitest';
import { firestoreService } from '../services/firestoreService';
import { geminiService } from '../services/geminiService';
import { videoService } from '../services/videoService';

describe('SafeGrid AI Backend Services & State Machine', () => {
  beforeEach(async () => {
    await firestoreService.resetDemoSeed();
  });

  it('initializes deterministic seed cameras and incidents', async () => {
    const cameras = await firestoreService.getCameras();
    const incidents = await firestoreService.getIncidents();

    expect(cameras.length).toBeGreaterThanOrEqual(4);
    expect(incidents.length).toBeGreaterThanOrEqual(4);

    const cam1 = cameras.find(c => c.cameraId === 'CAM-101');
    expect(cam1).toBeDefined();
    expect(cam1?.status).toBe('online');
  });

  it('runs candidate demo simulation and persists incident + evidence', async () => {
    const cameras = await firestoreService.getCameras();
    const result = await videoService.processSampleIngestion({
      cameraId: cameras[0].cameraId,
      source: 'demo',
      eventType: 'perimeter_breach',
      priority: 'high',
      notes: 'Test candidate event for automated integration test suite.',
    });

    expect(result.incident).toBeDefined();
    expect(result.evidence).toBeDefined();
    expect(result.incident.verificationStatus).toBe('pending_review');
    expect(result.incident.responseStatus).toBe('idle');
    expect(result.incident.isSimulated).toBe(true);

    const fetched = await firestoreService.getIncidentById(result.incident.incidentId);
    expect(fetched).toBeDefined();
    expect(fetched?.incidentId).toBe(result.incident.incidentId);
  });

  it('produces structured neutral safety summary with mandatory human review', async () => {
    const incidents = await firestoreService.getIncidents();
    const target = incidents[0];

    const summary = await geminiService.analyzeIncidentEvidence(target);
    expect(summary).toBeDefined();
    expect(summary.requiresHumanReview).toBe(true);
    expect(['low', 'medium', 'high']).toContain(summary.reviewPriority);
    expect(Array.isArray(summary.observedActivity)).toBe(true);
    expect(Array.isArray(summary.uncertainties)).toBe(true);
    expect(summary.summary.length).toBeGreaterThan(10);
  });

  it('executes incident review and verification state machine', async () => {
    const incidents = await firestoreService.getIncidents();
    const pending = incidents.find(i => i.verificationStatus === 'pending_review');
    expect(pending).toBeDefined();

    // Verify incident
    const updated = await firestoreService.updateIncident(pending!.incidentId, {
      verificationStatus: 'verified',
    });
    expect(updated?.verificationStatus).toBe('verified');

    // Escalate
    const escalated = await firestoreService.updateIncident(pending!.incidentId, {
      responseStatus: 'escalated',
    });
    expect(escalated?.responseStatus).toBe('escalated');

    // Simulated Response
    const simulated = await firestoreService.updateIncident(pending!.incidentId, {
      responseStatus: 'simulated_dispatched',
    });
    expect(simulated?.responseStatus).toBe('simulated_dispatched');
  });

  it('appends audit log entries for operator actions', async () => {
    const initialLogs = await firestoreService.getAuditLogs();
    const initialCount = initialLogs.length;

    await firestoreService.createAuditLog({
      actorId: 'usr-op-01',
      actorName: 'Officer Marcus Vance',
      actorEmail: 'm.vance@safegrid.gov',
      action: 'incident.verified',
      entityType: 'incident',
      entityId: 'INC-2026-001',
      outcome: 'success',
      reason: 'Confirmed visual verification during automated test execution',
    });

    const newLogs = await firestoreService.getAuditLogs();
    expect(newLogs.length).toBe(initialCount + 1);
    expect(newLogs[0].action).toBe('incident.verified');
  });
});
