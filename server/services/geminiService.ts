import { GoogleGenerativeAI } from '@google/generative-ai';
import { AISummary, AISummarySchema, Incident, Evidence } from '../types';
import { config } from '../config';

class GeminiService {
  private genAI: GoogleGenerativeAI | null = null;

  constructor() {
    if (config.hasGemini) {
      this.genAI = new GoogleGenerativeAI(config.geminiApiKey);
    }
  }

  public isAvailable(): boolean {
    return this.genAI !== null && config.hasGemini;
  }

  public async analyzeIncidentEvidence(
    incident: Incident,
    evidence?: Evidence
  ): Promise<AISummary> {
    if (!this.isAvailable()) {
      // If no Gemini API key configured, return a strictly labelled demo fallback
      if (config.demoMode) {
        return this.generateDeterministicDemoSummary(incident);
      }
      throw new Error('Gemini API is not configured. Please add GEMINI_API_KEY to your environment variables.');
    }

    try {
      const model = this.genAI!.getGenerativeModel({
        model: 'gemini-1.5-pro',
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      });

      const prompt = `
You are the AI Safety Summarizer for SafeGrid AI, an enterprise public safety monitoring platform for authorized operators.
Your role is to produce a NEUTRAL, FACTUAL, OBJECTIVE evaluation of optical sensor evidence.

CRITICAL ETHICAL & OPERATIONAL RULES:
1. Summarize ONLY what is objectively observable in the visual context provided.
2. DO NOT identify individuals, guess identities, names, or demographics.
3. DO NOT infer intent, motive, guilt, suspicion, or criminality.
4. DO NOT declare or claim violence, assault, or weapon brandishing unless unambiguously verifiable optical evidence is presented.
5. Emphasize uncertainties, occlusions, optical limitations, lens glare, and field-of-view restrictions.
6. "requiresHumanReview" MUST always be strictly true.

INCIDENT CONTEXT:
- Category: ${incident.eventType}
- Location: ${incident.locationLabel || 'Unknown Zone'}
- Camera: ${incident.cameraName || incident.cameraId}
- Timestamp: ${incident.eventTimestamp}
- Evidence Metadata: ${evidence ? `Type: ${evidence.mediaType}, Resolution: ${evidence.resolution || 'Standard'}, Duration: ${evidence.durationSeconds || 'Unknown'}s` : 'Optical telemetry feed'}
- Detection Source: ${incident.detectionSource}

You MUST return a JSON object matching this schema:
{
  "summary": "Neutral objective paragraph describing observed scene dynamics",
  "observedActivity": [
    "Array of specific observable physical movements or conditions"
  ],
  "uncertainties": [
    "Array of limitations such as camera distance, glare, low light, or obstructed visual angles"
  ],
  "reviewPriority": "low" | "medium" | "high",
  "requiresHumanReview": true
}
`;

      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      
      const parsed = JSON.parse(responseText);
      const validated = AISummarySchema.parse({
        ...parsed,
        requiresHumanReview: true,
        modelUsed: 'gemini-1.5-pro',
        generatedAt: new Date().toISOString(),
      });

      return validated;
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('[GeminiService] Analysis failed:', errorMsg);

      // If live Gemini call failed (e.g. rate limit, quota, network) and in demo mode, provide fallback with explicit notice
      if (config.demoMode) {
        console.warn('[GeminiService] Falling back to deterministic demo evaluator due to Gemini API failure.');
        return this.generateDeterministicDemoSummary(incident, `Simulated fallback (API Error: ${errorMsg.slice(0, 80)})`);
      }

      throw new Error(`Gemini analysis request failed: ${errorMsg}`);
    }
  }

  private generateDeterministicDemoSummary(incident: Incident, note?: string): AISummary {
    const eventSummaries: Record<string, { summary: string; activities: string[]; uncertainties: string[]; priority: 'low' | 'medium' | 'high' }> = {
      crowd_density: {
        summary: 'Optical telemetry indicates pedestrian volume exceeding normal corridor density threshold by approximately 45%. Spatial distribution is concentrated around primary transit ingress points.',
        activities: [
          'Pedestrian walking velocity diminished across central concourse',
          'No physical barrier breaches or property damage visible',
          'Flow dynamics suggest bottleneck at ticket barriers',
        ],
        uncertainties: [
          'Off-angle occlusion prevents assessment of platform boarding area',
          'Optical feed does not discern specific demographic or environmental trigger',
        ],
        priority: 'high',
      },
      perimeter_breach: {
        summary: 'Sensor boundary tripwire tripped at restricted access boundary outside scheduled operational hours.',
        activities: [
          'Movement registered traversing boundary line from public sidewalk toward restricted utility yard',
          'Boundary gate physical latch appears unlatched in optical feed',
        ],
        uncertainties: [
          'Nighttime lighting conditions introduce shadow artifacts',
          'Cannot verify whether person holds authorized contractor badge or physical key',
        ],
        priority: 'high',
      },
      unattended_object: {
        summary: 'Stationary physical object identified resting adjacent to public seating without an associated operator in immediate proximity for >15 minutes.',
        activities: [
          'Dark-colored medium rectangular parcel remaining on perimeter bench',
          'Foot traffic proceeding normally without disruption around the object',
        ],
        uncertainties: [
          'Object internal contents cannot be determined through optical sensor',
          'Owner may be within adjacent commercial establishment just out of frame',
        ],
        priority: 'medium',
      },
      motion_anomaly: {
        summary: 'Unexpected kinetic motion vector detected during low-traffic baseline period.',
        activities: [
          'Rapid movement detected across roadway median',
          'Subsequent telemetry aligns with scheduled municipal maintenance sweeper vehicle',
        ],
        uncertainties: [
          'Vehicle headlight reflection produced temporary flare artifact on camera lens',
        ],
        priority: 'low',
      },
    };

    const template = eventSummaries[incident.eventType] || {
      summary: `Automated detection telemetry flagged an anomalous sensor event categorized as ${incident.eventType}.`,
      activities: ['Kinetic activity detected exceeding background sensor threshold'],
      uncertainties: ['Limited optical resolution and sensor angle require manual verification'],
      priority: incident.reviewPriority || 'medium',
    };

    return {
      summary: template.summary,
      observedActivity: template.activities,
      uncertainties: template.uncertainties,
      reviewPriority: template.priority,
      requiresHumanReview: true,
      modelUsed: note || 'SafeGrid Rule-Based Demo Evaluator (Deterministic)',
      generatedAt: new Date().toISOString(),
    };
  }
}

export const geminiService = new GeminiService();
