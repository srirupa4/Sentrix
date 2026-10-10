import { Router } from 'express';
import { firestoreService } from '../services/firestoreService';
import { authenticate } from '../middleware/auth';

export const evidenceRouter = Router();

evidenceRouter.get('/', async (req, res) => {
  try {
    let list = await firestoreService.getEvidence();
    const { mediaType, status, search } = req.query;

    if (mediaType && typeof mediaType === 'string' && mediaType !== 'all') {
      list = list.filter(e => e.mediaType === mediaType);
    }
    if (status && typeof status === 'string' && status !== 'all') {
      list = list.filter(e => e.processingStatus === status);
    }
    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      list = list.filter(
        e => e.evidenceId.toLowerCase().includes(q) ||
             e.incidentId.toLowerCase().includes(q) ||
             e.cameraId.toLowerCase().includes(q)
      );
    }

    res.json(list);
  } catch (e) {
    res.status(500).json({ error: 'Failed to retrieve evidence records', details: String(e) });
  }
});

evidenceRouter.get('/:id', async (req, res) => {
  try {
    const item = await firestoreService.getEvidenceById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Evidence record not found' });
    }
    res.json(item);
  } catch (e) {
    res.status(500).json({ error: 'Failed to retrieve evidence record', details: String(e) });
  }
});
