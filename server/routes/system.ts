import { Router } from 'express';
import { firestoreService } from '../services/firestoreService';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { DashboardSummary, EventCategory } from '../types';

export const systemRouter = Router();

// GET /api/system/summary - Live calculated metrics from database records
systemRouter.get('/summary', async (req, res) => {
  try {
    const cameras = await firestoreService.getCameras();
    const incidents = await firestoreService.getIncidents();

    const registeredCameras = cameras.length;
    const onlineCameras = cameras.filter(c => c.status === 'online').length;
    const pendingReview = incidents.filter(i => i.verificationStatus === 'pending_review').length;
    const incidentsVerified = incidents.filter(i => i.verificationStatus === 'verified').length;

    const cameraStatusCounts = {
      online: cameras.filter(c => c.status === 'online').length,
      offline: cameras.filter(c => c.status === 'offline').length,
      maintenance: cameras.filter(c => c.status === 'maintenance').length,
      degraded: cameras.filter(c => c.status === 'degraded').length,
    };

    const eventCategoryCounts: Record<EventCategory, number> = {
      crowd_density: incidents.filter(i => i.eventType === 'crowd_density').length,
      perimeter_breach: incidents.filter(i => i.eventType === 'perimeter_breach').length,
      unattended_object: incidents.filter(i => i.eventType === 'unattended_object').length,
      motion_anomaly: incidents.filter(i => i.eventType === 'motion_anomaly').length,
      hazard_detected: incidents.filter(i => i.eventType === 'hazard_detected').length,
      distress_signal: incidents.filter(i => i.eventType === 'distress_signal').length,
    };

    const recentIncidents = [...incidents]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);

    const summary: DashboardSummary = {
      registeredCameras,
      onlineCameras,
      pendingReview,
      incidentsVerified,
      recentIncidents,
      cameraStatusCounts,
      eventCategoryCounts,
    };

    res.json(summary);
  } catch (e) {
    res.status(500).json({ error: 'Failed to compute dashboard metrics', details: String(e) });
  }
});

// GET /api/system/users
systemRouter.get('/users', async (req, res) => {
  try {
    const users = await firestoreService.getUsers();
    res.json(users);
  } catch (e) {
    res.status(500).json({ error: 'Failed to retrieve user accounts', details: String(e) });
  }
});

// POST /api/system/reset-demo
systemRouter.post('/reset-demo', authenticate, requireRole(['admin']), async (req: AuthenticatedRequest, res) => {
  try {
    await firestoreService.resetDemoSeed();

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-admin-01',
      actorName: req.user?.displayName || 'Administrator',
      actorEmail: req.user?.email || 'admin@safegrid.gov',
      action: 'system.demo_reset',
      entityType: 'system',
      entityId: 'SYSTEM-ROOT',
      outcome: 'success',
      reason: 'Administrator triggered full reset to deterministic demo state.',
    });

    res.json({ message: 'Deterministic demo seed restored successfully.' });
  } catch (e) {
    res.status(500).json({ error: 'Failed to reset demo dataset', details: String(e) });
  }
});
