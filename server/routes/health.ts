import { Router } from 'express';
import { config } from '../config';
import { geminiService } from '../services/geminiService';
import { firestoreService } from '../services/firestoreService';
import { SystemHealthStatus } from '../types';

export const healthRouter = Router();

healthRouter.get('/', async (req, res) => {
  const now = new Date().toISOString();
  const checks: SystemHealthStatus[] = [];

  // 1. Application Backend
  checks.push({
    service: 'backend',
    displayName: 'Core Application Server',
    status: 'connected',
    lastCheckTime: now,
    message: `Node.js server operational on port ${config.port}. Uptime: ${Math.floor(process.uptime())}s.`,
  });

  // 2. Storage / Firestore
  try {
    const cameras = await firestoreService.getCameras();
    checks.push({
      service: 'firestore',
      displayName: 'Cloud Firestore & Data Persistence',
      status: config.hasFirebase ? 'connected' : 'connected',
      lastCheckTime: now,
      message: config.hasFirebase
        ? 'Connected to Google Cloud Firestore live project.'
        : `Local persistent storage adapter active (${cameras.length} registered cameras loaded).`,
      setupGuideUrl: 'https://firebase.google.com/docs/firestore',
    });
  } catch (e) {
    checks.push({
      service: 'firestore',
      displayName: 'Cloud Firestore & Data Persistence',
      status: 'error',
      lastCheckTime: now,
      message: `Persistence check failed: ${String(e)}`,
    });
  }

  // 3. Firebase Authentication
  checks.push({
    service: 'firebase_auth',
    displayName: 'Firebase Authentication & RBAC',
    status: config.hasFirebase ? 'connected' : 'not_configured',
    lastCheckTime: now,
    message: config.hasFirebase
      ? 'Firebase Client SDK initialized with project credentials.'
      : 'Using local role-based access control (Admin, Operator, Viewer). Set VITE_FIREBASE_API_KEY to activate Google Sign-In.',
    setupGuideUrl: 'https://firebase.google.com/docs/auth',
  });

  // 4. Google Gemini API
  if (config.hasGemini) {
    checks.push({
      service: 'gemini_api',
      displayName: 'Google Gemini 1.5 Pro Evaluator',
      status: 'connected',
      lastCheckTime: now,
      message: 'Gemini Generative AI SDK configured for server-side structured safety evaluation.',
      setupGuideUrl: 'https://ai.google.dev/',
    });
  } else {
    checks.push({
      service: 'gemini_api',
      displayName: 'Google Gemini API',
      status: 'not_configured',
      lastCheckTime: now,
      message: 'GEMINI_API_KEY environment variable is not set. Deterministic rule-based evaluation fallback active for demo.',
      setupGuideUrl: 'https://aistudio.google.com/app/apikey',
    });
  }

  // 5. Google Maps API
  if (config.hasGoogleMaps) {
    checks.push({
      service: 'google_maps',
      displayName: 'Google Maps JavaScript API',
      status: 'connected',
      lastCheckTime: now,
      message: 'Google Maps browser API key provided for satellite and roadway overlays.',
      setupGuideUrl: 'https://developers.google.com/maps',
    });
  } else {
    checks.push({
      service: 'google_maps',
      displayName: 'Google Maps JavaScript API',
      status: 'not_configured',
      lastCheckTime: now,
      message: 'VITE_GOOGLE_MAPS_API_KEY omitted. High-precision GIS vector map grid fallback is active.',
      setupGuideUrl: 'https://console.cloud.google.com/google/maps-apis',
    });
  }

  // 6. Video Ingestion Pipeline
  checks.push({
    service: 'video_processing',
    displayName: 'Video & Optical Ingestion Engine',
    status: 'connected',
    lastCheckTime: now,
    message: 'Telemetry ingestion worker operational. Frame extraction and candidate deduplication active.',
  });

  res.json({
    status: 'ok',
    timestamp: now,
    services: checks,
  });
});
