import { Router } from 'express';
import { z } from 'zod';
import { firestoreService } from '../services/firestoreService';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth';

export const camerasRouter = Router();

const CreateCameraSchema = z.object({
  cameraId: z.string().min(2),
  name: z.string().min(3),
  locationLabel: z.string().min(3),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  cameraType: z.enum(['traffic', 'surveillance', 'ptz', 'perimeter', 'dome']),
  status: z.enum(['online', 'offline', 'maintenance', 'degraded']).default('online'),
  isSimulated: z.boolean().default(true),
});

const UpdateCameraSchema = z.object({
  name: z.string().min(3).optional(),
  locationLabel: z.string().min(3).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  cameraType: z.enum(['traffic', 'surveillance', 'ptz', 'perimeter', 'dome']).optional(),
  status: z.enum(['online', 'offline', 'maintenance', 'degraded']).optional(),
});

camerasRouter.get('/', async (req, res) => {
  try {
    const cameras = await firestoreService.getCameras();
    res.json(cameras);
  } catch (e) {
    res.status(500).json({ error: 'Failed to retrieve cameras', details: String(e) });
  }
});

camerasRouter.get('/:id', async (req, res) => {
  try {
    const camera = await firestoreService.getCameraById(req.params.id);
    if (!camera) {
      return res.status(404).json({ error: 'Camera not found' });
    }
    res.json(camera);
  } catch (e) {
    res.status(500).json({ error: 'Failed to retrieve camera', details: String(e) });
  }
});

camerasRouter.post('/', authenticate, requireRole(['admin', 'operator']), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = CreateCameraSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid camera data', issues: parsed.error.issues });
    }

    const existing = await firestoreService.getCameraById(parsed.data.cameraId);
    if (existing) {
      return res.status(409).json({ error: `Camera with ID ${parsed.data.cameraId} already exists` });
    }

    const camera = await firestoreService.createCamera({
      ...parsed.data,
      lastActivity: 'Just registered',
    });

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-op-01',
      actorName: req.user?.displayName || 'Authorized Operator',
      actorEmail: req.user?.email || 'operator@safegrid.gov',
      action: 'camera.created',
      entityType: 'camera',
      entityId: camera.cameraId,
      outcome: 'success',
      reason: `Registered new optical sensor: ${camera.name}`,
    });

    res.status(201).json(camera);
  } catch (e) {
    res.status(500).json({ error: 'Failed to create camera', details: String(e) });
  }
});

camerasRouter.patch('/:id', authenticate, requireRole(['admin', 'operator']), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = UpdateCameraSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid update payload', issues: parsed.error.issues });
    }

    const updated = await firestoreService.updateCamera(req.params.id, parsed.data);
    if (!updated) {
      return res.status(404).json({ error: 'Camera not found' });
    }

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-op-01',
      actorName: req.user?.displayName || 'Authorized Operator',
      actorEmail: req.user?.email || 'operator@safegrid.gov',
      action: 'camera.updated',
      entityType: 'camera',
      entityId: updated.cameraId,
      outcome: 'success',
      reason: `Modified configuration parameters: ${Object.keys(parsed.data).join(', ')}`,
    });

    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: 'Failed to update camera', details: String(e) });
  }
});

camerasRouter.delete('/:id', authenticate, requireRole(['admin']), async (req: AuthenticatedRequest, res) => {
  try {
    const success = await firestoreService.deleteCamera(req.params.id);
    if (!success) {
      return res.status(404).json({ error: 'Camera not found' });
    }

    await firestoreService.createAuditLog({
      actorId: req.user?.uid || 'usr-admin-01',
      actorName: req.user?.displayName || 'Chief Admin',
      actorEmail: req.user?.email || 'admin@safegrid.gov',
      action: 'camera.deleted',
      entityType: 'camera',
      entityId: req.params.id,
      outcome: 'success',
      reason: `De-registered optical sensor ${req.params.id}`,
    });

    res.json({ message: 'Camera removed successfully', cameraId: req.params.id });
  } catch (e) {
    res.status(500).json({ error: 'Failed to delete camera', details: String(e) });
  }
});
