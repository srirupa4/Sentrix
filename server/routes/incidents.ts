import { Router } from 'express';
import { z } from 'zod';
import { firestoreService } from '../services/firestoreService';
import { geminiService } from '../services/geminiService';
import { videoService } from '../services/videoService';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { EventCategory, ReviewPriority } from '../types';

export const incidentsRouter = Router();

const DecisionSchema = z.object({
  reason: z.string().min(2, 'A rationale is required for consequential operator decisions'),
  notes: z.string().optional(),
});

// GET /api/incidents
incidentsRouter.get('/', async (req, res) => {
  try {
    let incidents = await firestoreService.getIncidents();

    // Filters
    const { status, eventType, priority, search } = req.query;

    if (status && typeof status === 'string' && status !== 'all') {
      incidents = incidents.filter(i => i.verificationStatus === status);
    }

    if (eventType && typeof eventType === 'string' && eventType !== 'all') {
      incidents = incidents.filter(i => i.eventType === eventType);
    }

    if (priority && typeof priority === 'string' && priority !== 'all') {
      incidents = incidents.filter(i => i.reviewPriority === priority);
    }

    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      incidents = incidents.filter(
        i => i.incidentId.toLowerCase().includes(q) ||
             (i.cameraName && i.cameraName.toLowerCase().includes(q)) ||
             (i.locationLabel && i.locationLabel.toLowerCase().includes(q)) ||
             i.eventType.toLowerCase().includes(q)
      );
    }

    res.json(incidents);
  } catch (e) {
    res.status(500).json({ error: 'Failed to retrieve incidents', details: String(e) });
  }
});

// GET /api/incidents/:id
incidentsRouter.get('/:id', async (req, res) => {
  try {
    const incident = await firestoreService.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    let evidence = null;
    if (incident.evidenceReference) {
      evidence = await firestoreService.getEvidenceById(incident.evidenceReference);
    }
    if (!evidence) {
      evidence = await firestoreService.getEvidenceByIncidentId(incident.incidentId);
    }

    res.json({ incident, evidence });
  } catch (e) {
    res.status(500).json({ error: 'Failed to retrieve incident', details: String(e) });
  }
});

// POST /api/incidents/demo - Run Demo Simulation
incidentsRouter.post('/demo', authenticate, async (req: AuthenticatedRequest, res) => {
  try {
    const cameras = await firestoreService.getCameras();
    if (cameras.length === 0) {
      return res.status(400).json({ error: 'No registered cameras available for simulation' });
    }

    // Pick a random camera
    const randomCamera = cameras[Math.floor(Math.random() * cameras.length)];
    const categories: EventCategory[] = ['crowd_density', 'perimeter_breach', 'unattended_object', 'motion_anomaly'];
    const randomCategory = categories[Math.floor(Math.random() * categories.length)];
    const priorities: ReviewPriority[] = ['medium', 'high'];
    const randomPriority = priorities[Math.floor(Math.random() * priorities.length)];

    const { incident, evidence } = await videoService.processSampleIngestion({
      cameraId: randomCamera.cameraId,
      source: 'demo',
      eventType: randomCategory,
      priority: randomPriority,
      notes: `Automated demo event simulated at ${new Date().toLocaleTimeString()} by operator ${req.user?.displayName || 'User'}.`,
    });

    res.status(201).json({
      message: 'Demonstration incident successfully simulated and persisted.',
      incident,
      evidence,
    });
  } catch (e) {
    res.status(500).json({ error: 'Failed to simulate demo event', details: String(e) });
  }
});

// POST /api/incidents/:id/summarize - Gemini AI Summary
incidentsRouter.post('/:id/summarize', authenticate, async (req: AuthenticatedRequest, res) => {
  try {
    const incident = await firestoreService.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    let evidence = undefined;
    if (incident.evidenceReference) {
      evidence = await firestoreService.getEvidenceById(incident.evidenceReference);
    }

    // Mark status analyzing
    await firestoreService.updateIncident(incident.incidentId, {
      aiAnalysisStatus: 'analyzing',
    });

    const aiSummary = await geminiService.analyzeIncidentEvidence(incident, evidence);

    const updated = await firestoreService.updateIncident(incident.incidentId, {
      aiSummary,
      aiAnalysisStatus: 'completed',
    });

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-op-01',
      actorName: req.user?.displayName || 'Authorized Operator',
      actorEmail: req.user?.email || 'operator@safegrid.gov',
      action: 'ai.summary_requested',
      entityType: 'incident',
      entityId: incident.incidentId,
      outcome: 'success',
      reason: `Generated structured neutral summary using ${aiSummary.modelUsed || 'AI evaluator'}`,
    });

    res.json(updated);
  } catch (e) {
    await firestoreService.updateIncident(req.params.id, {
      aiAnalysisStatus: 'failed',
    });
    res.status(500).json({ error: 'Gemini summary generation failed', details: String(e) });
  }
});

// POST /api/incidents/:id/verify
incidentsRouter.post('/:id/verify', authenticate, requireRole(['admin', 'operator']), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = DecisionSchema.safeParse(req.body);
    const reason = parsed.success ? parsed.data.reason : 'Verified after reviewing sensor telemetry and optical evidence.';
    const notes = parsed.success ? parsed.data.notes : undefined;

    const incident = await firestoreService.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    const updated = await firestoreService.updateIncident(incident.incidentId, {
      verificationStatus: 'verified',
      operatorNotes: notes ? `${incident.operatorNotes || ''}\n[Verified] ${notes}` : incident.operatorNotes,
    });

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-op-01',
      actorName: req.user?.displayName || 'Authorized Operator',
      actorEmail: req.user?.email || 'operator@safegrid.gov',
      action: 'incident.verified',
      entityType: 'incident',
      entityId: incident.incidentId,
      outcome: 'success',
      reason,
    });

    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: 'Verification transition failed', details: String(e) });
  }
});

// POST /api/incidents/:id/dismiss
incidentsRouter.post('/:id/dismiss', authenticate, requireRole(['admin', 'operator']), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = DecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'A dismissal reason is mandatory.', issues: parsed.error.issues });
    }

    const incident = await firestoreService.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    const updated = await firestoreService.updateIncident(incident.incidentId, {
      verificationStatus: 'dismissed',
      responseStatus: 'closed',
      operatorNotes: `${incident.operatorNotes || ''}\n[Dismissed] ${parsed.data.reason}`,
    });

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-op-01',
      actorName: req.user?.displayName || 'Authorized Operator',
      actorEmail: req.user?.email || 'operator@safegrid.gov',
      action: 'incident.dismissed',
      entityType: 'incident',
      entityId: incident.incidentId,
      outcome: 'success',
      reason: parsed.data.reason,
    });

    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: 'Dismissal transition failed', details: String(e) });
  }
});

// POST /api/incidents/:id/request-review
incidentsRouter.post('/:id/request-review', authenticate, async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = DecisionSchema.safeParse(req.body);
    const reason = parsed.success ? parsed.data.reason : 'Requesting second operator review due to ambiguous visual feed';

    const incident = await firestoreService.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    const updated = await firestoreService.updateIncident(incident.incidentId, {
      verificationStatus: 'further_review_needed',
      operatorNotes: `${incident.operatorNotes || ''}\n[Review Requested] ${reason}`,
    });

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-op-01',
      actorName: req.user?.displayName || 'Authorized Operator',
      actorEmail: req.user?.email || 'operator@safegrid.gov',
      action: 'incident.reviewed',
      entityType: 'incident',
      entityId: incident.incidentId,
      outcome: 'success',
      reason,
    });

    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: 'Request review transition failed', details: String(e) });
  }
});

// POST /api/incidents/:id/escalate
incidentsRouter.post('/:id/escalate', authenticate, requireRole(['admin', 'operator']), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = DecisionSchema.safeParse(req.body);
    const reason = parsed.success ? parsed.data.reason : 'Escalated to safety coordinator';

    const incident = await firestoreService.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    const updated = await firestoreService.updateIncident(incident.incidentId, {
      responseStatus: 'escalated',
      operatorNotes: `${incident.operatorNotes || ''}\n[Escalated] ${reason}`,
    });

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-op-01',
      actorName: req.user?.displayName || 'Authorized Operator',
      actorEmail: req.user?.email || 'operator@safegrid.gov',
      action: 'incident.escalated',
      entityType: 'incident',
      entityId: incident.incidentId,
      outcome: 'success',
      reason,
    });

    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: 'Escalation transition failed', details: String(e) });
  }
});

// POST /api/incidents/:id/close
incidentsRouter.post('/:id/close', authenticate, requireRole(['admin', 'operator']), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = DecisionSchema.safeParse(req.body);
    const reason = parsed.success ? parsed.data.reason : 'Incident investigation concluded.';

    const incident = await firestoreService.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    const updated = await firestoreService.updateIncident(incident.incidentId, {
      responseStatus: 'closed',
      operatorNotes: `${incident.operatorNotes || ''}\n[Closed] ${reason}`,
    });

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-op-01',
      actorName: req.user?.displayName || 'Authorized Operator',
      actorEmail: req.user?.email || 'operator@safegrid.gov',
      action: 'incident.closed',
      entityType: 'incident',
      entityId: incident.incidentId,
      outcome: 'success',
      reason,
    });

    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: 'Close transition failed', details: String(e) });
  }
});

// POST /api/incidents/:id/simulated-response
// Section 8: Human-controlled simulated response workflow
incidentsRouter.post('/:id/simulated-response', authenticate, requireRole(['admin', 'operator']), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = DecisionSchema.safeParse(req.body);
    const reason = parsed.success ? parsed.data.reason : 'Simulated perimeter response coordination initiated';

    const incident = await firestoreService.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    const updated = await firestoreService.updateIncident(incident.incidentId, {
      responseStatus: 'simulated_dispatched',
      operatorNotes: `${incident.operatorNotes || ''}\n[Simulated Response Executed] ${reason} (DEMO MODE — NO PHYSICAL DISPATCH)`,
    });

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-op-01',
      actorName: req.user?.displayName || 'Authorized Operator',
      actorEmail: req.user?.email || 'operator@safegrid.gov',
      action: 'incident.simulated_response',
      entityType: 'incident',
      entityId: incident.incidentId,
      outcome: 'success',
      reason: `SIMULATED RESPONSE: ${reason} (Demo mode warning acknowledged)`,
      metadata: { isSimulated: true, warningNotice: 'DEMO MODE — SIMULATED RESPONSE ONLY. NO PHYSICAL ALARM OR EMERGENCY DISPATCH.' },
    });

    res.json({
      ...updated,
      simulatedNotice: 'DEMO MODE — SIMULATED RESPONSE ONLY. NO PHYSICAL ALARM OR EMERGENCY DISPATCH.',
    });
  } catch (e) {
    res.status(500).json({ error: 'Simulated response workflow failed', details: String(e) });
  }
});
