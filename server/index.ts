import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { config } from './config';
import { healthRouter } from './routes/health';
import { camerasRouter } from './routes/cameras';
import { incidentsRouter } from './routes/incidents';
import { evidenceRouter } from './routes/evidence';
import { auditRouter } from './routes/audit';
import { systemRouter } from './routes/system';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Request logging in development
if (config.nodeEnv === 'development') {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(`[HTTP] ${req.method} ${req.originalUrl} - ${res.statusCode} (${duration}ms)`);
    });
    next();
  });
}

// Routes
app.use('/api/health', healthRouter);
app.use('/api/cameras', camerasRouter);
app.use('/api/incidents', incidentsRouter);
app.use('/api/evidence', evidenceRouter);
app.use('/api/audit-logs', auditRouter);
app.use('/api/system', systemRouter);

// Centralized error handler
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  console.error('[ServerError]', err);
  const message = err instanceof Error ? err.message : 'Internal Server Error';
  res.status(500).json({
    error: 'Internal Server Error',
    message,
    timestamp: new Date().toISOString(),
  });
});

app.listen(config.port, () => {
  console.log(`====================================================`);
  console.log(`🛡️  SafeGrid AI Core Service operational`);
  console.log(`📡  Listening at http://localhost:${config.port}`);
  console.log(`✨  Mode: ${config.demoMode ? 'DEMO (Simulated)' : 'PRODUCTION'}`);
  console.log(`🤖  Gemini: ${config.hasGemini ? 'CONNECTED' : 'STANDBY (Deterministic Fallback)'}`);
  console.log(`🗺️  Google Maps: ${config.hasGoogleMaps ? 'CONNECTED' : 'STANDBY (Vector GIS Mode)'}`);
  console.log(`💾  Persistence: ${config.hasFirebase ? 'Cloud Firestore' : 'Persistent Local Store'}`);
  console.log(`====================================================`);
});

export default app;
