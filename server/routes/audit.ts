import { Router } from 'express';
import { firestoreService } from '../services/firestoreService';

export const auditRouter = Router();

auditRouter.get('/', async (req, res) => {
  try {
    let logs = await firestoreService.getAuditLogs();
    const { action, entityType, actorId, search } = req.query;

    if (action && typeof action === 'string' && action !== 'all') {
      logs = logs.filter(l => l.action === action);
    }
    if (entityType && typeof entityType === 'string' && entityType !== 'all') {
      logs = logs.filter(l => l.entityType === entityType);
    }
    if (actorId && typeof actorId === 'string' && actorId !== 'all') {
      logs = logs.filter(l => l.actorId === actorId);
    }
    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      logs = logs.filter(
        l => l.auditId.toLowerCase().includes(q) ||
             l.actorName.toLowerCase().includes(q) ||
             l.entityId.toLowerCase().includes(q) ||
             (l.reason && l.reason.toLowerCase().includes(q))
      );
    }

    res.json(logs);
  } catch (e) {
    res.status(500).json({ error: 'Failed to retrieve audit logs', details: String(e) });
  }
});

auditRouter.get('/:id', async (req, res) => {
  try {
    const logs = await firestoreService.getAuditLogs();
    const found = logs.find(l => l.auditId === req.params.id);
    if (!found) {
      return res.status(404).json({ error: 'Audit log entry not found' });
    }
    res.json(found);
  } catch (e) {
    res.status(500).json({ error: 'Failed to retrieve audit log entry', details: String(e) });
  }
});
