# SafeGrid AI — Full-Stack Public Safety Monitoring Platform

> **"See the signal. Verify the incident. Coordinate the response."**

SafeGrid AI is an enterprise-grade, AI-assisted public safety monitoring and incident-management platform engineered for authorized municipal watch officers and safety coordinators. It unifies distributed optical sensor telemetry, candidate safety event ingestion, video evidence forensics, geospatial context, Gemini AI structured safety analysis, human-in-the-loop verification, simulated tactical response workflows, and cryptographically anchored audit ledgers into a single command center interface.

---

## 🏛️ Design System & Classic Command-Center UI/UX

SafeGrid AI is built with a restrained, classic enterprise command-center aesthetic inspired by aerospace operations dashboards, geographic information systems (GIS), and mature mission-critical control software.

- **Main Application Background:** `#F4F6F8` (`bg-app-bg`)
- **Primary Surface:** `#FFFFFF` (`bg-white`)
- **Fixed Sidebar (240px):** `#172536` (`bg-sidebar`)
- **Sidebar Secondary Surface:** `#213449`
- **Primary Accent:** `#2563A6` (`brand-primary`)
- **Secondary Accent:** `#0F766E` (`brand-secondary`)
- **Main Text:** `#1F2937` (`text-slateText-main`)
- **Secondary / Muted Text:** `#64748B` (`text-slateText-muted`)
- **Subtle Borders:** `#DCE2E8` (`border-borderSubtle`)
- **State Badges:**
  - *Pending Review:* `#B7791F` (`#FEF3C7` container)
  - *High-Priority Alert:* `#B42318` (`#FEE2E2` container)
  - *Verified / Online State:* `#237A57` (`#DCFCE7` container)
  - *Neutral State:* `#64748B` (`#F1F5F9` container)
- **Typography:** Inter sans-serif with a strict 4px grid spacing system.

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- Node.js (v20+ LTS recommended)
- npm (v10+)
- Windows, macOS, or Linux

### 2. Installation
```bash
cd safegrid-ai
npm install
```

### 3. Launch Development Environment
Launch both the Express backend (`http://localhost:5000`) and Vite frontend (`http://localhost:5173`) concurrently:
```bash
npm run dev
```

Open your browser at **`http://localhost:5173`**.

### 4. Run Automated Tests
```bash
npm run test
```

### 5. Production Build
```bash
npm run build
```

---

## 🧭 Page-by-Page Feature Directory

| Route | Page | Purpose |
|---|---|---|
| `/dashboard` | **Overview Dashboard** | Real-time 4-column metric counters, 60/40 split with recent safety signals and Recharts sensor availability donut chart, tactical map preview, and quick simulation trigger. |
| `/cameras` | **Camera Monitoring** | Registered optical sensor fleet, search, status filters, Add Camera registration modal, and slide-over telemetry inspector drawer with sensor state overrides. |
| `/incidents` | **Incident Center** | Full incident management queue, triage status counts (Awaiting Review, Verified, Dismissed, Escalated), advanced filters, and priority badges. |
| `/incidents/:id` | **Incident Detail & Evidence Review** | 2-column forensic workspace: video player with keyframe scrubber, Gemini AI structured safety summarizer, state machine (Verify, Dismiss, Escalate, Close), operator journal, and simulated response drill. |
| `/map` | **Live Safety Map** | 75/25 workspace with high-precision GIS tactical coordinate canvas (SF Civic Center sector), interactive camera and incident pins, popup info windows, layer toggles, and side inspection panel. |
| `/evidence` | **Evidence Library** | Searchable forensic media registry, MP4 playback drawer, technical resolution and framerate metadata, and keyframe gallery. |
| `/system-health` | **System Health Diagnostics** | Diagnostic cards monitoring the Node.js core, Cloud Firestore / Local Store, Firebase Auth, Google Maps, Gemini 1.5 Pro, and video processing worker. |
| `/audit-logs` | **Audit Logs & Ledger** | Append-only chronological audit trail recording every consequential decision, actor, timestamp, outcome, and operator rationale with JSON ledger drawer. |
| `/settings` | **Settings & Admin** | Operator profile, Role-Based Access Control (Admin, Operator, Viewer), integration setup guides, civil liberties policy, and deterministic demo dataset reset. |
| `/login` | **Operator Sign-In** | Public safety terminal access, quick demo clearance profile switcher, and simulated Google SSO. |

---

## 🔄 End-to-End Demonstration Workflow

Follow these steps for a complete evaluation:

1. **Trigger Candidate Simulation:**
   - On the Overview Dashboard (`/dashboard`) or Topbar, click **"Run Demo Simulation"**.
   - An anomalous event (e.g. *Crowd Density Surge*, *Perimeter Breach*, *Unattended Item*) is ingested, deduplicated, linked to camera telemetry, and persisted.
2. **Geospatial Contextualization:**
   - Navigate to **Live Safety Map** (`/map`).
   - Notice the new pulsing red alert marker anchored to the target camera's geographic coordinates.
   - Click the marker to open the info window and inspect sector dynamics.
3. **Forensic Evidence Review:**
   - Navigate to **Incident Center** (`/incidents`) or click the incident link to open `/incidents/:incidentId`.
   - Play the synchronized sample video and examine extracted candidate keyframes.
4. **AI-Assisted Safety Summarization (Gemini):**
   - Click **"Request AI Summary"**.
   - The server invokes Google Gemini (or the deterministic rule-based demo evaluator if API key is in standby) to generate an objective scene breakdown, observable details, sensor uncertainties, and mandatory `requiresHumanReview: true`.
5. **Operator Human-in-the-Loop Decision:**
   - Click **"Verify Incident"** or **"Dismiss Alert"**.
   - Enter your operational rationale in the modal.
   - The state machine updates the incident status and records the decision in the immutable audit log.
6. **Simulated Tactical Response Drill:**
   - Click **"Simulate Response Drill"**.
   - The modal prominently displays:  
     `DEMO MODE — SIMULATED RESPONSE ONLY. NO PHYSICAL ALARM OR EMERGENCY DISPATCH.`
   - Authorize the mock drill. The response status updates to `Simulated Dispatched`.
7. **Verify Regulatory Audit Trail:**
   - Navigate to **Audit Logs** (`/audit-logs`).
   - Inspect the newly recorded audit entry with operator ID, timestamp, outcome, and rationale.

---

## ⚙️ Environment Configuration

Copy `.env.example` to `.env` to customize settings:

```env
# Server Port
PORT=5000
NODE_ENV=development
DEMO_MODE=true

# Google Gemini API (Server-side ONLY - Keep private)
# Get a key at https://aistudio.google.com/
GEMINI_API_KEY=your_gemini_api_key_here

# Google Maps API (Optional: Vector GIS grid is active by default)
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here

# Firebase Client Configuration (Optional: Persistent local store active by default)
VITE_FIREBASE_API_KEY=your_firebase_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=safegrid-ai.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=safegrid-ai
VITE_FIREBASE_STORAGE_BUCKET=safegrid-ai.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### Zero-Friction Out-of-the-Box Experience
SafeGrid AI is architected with a **Dual-Mode Adapter**:
- When Firebase, Gemini, or Maps keys are supplied in `.env`, the platform automatically connects to the live cloud services.
- When keys are omitted, the platform activates its built-in persistent storage adapter, deterministic safety evaluator, and GIS tactical vector engine. **The application never crashes or presents blank screens.**

---

## 🛡️ Civil Liberties & Ethical Guardrails

- **No Facial Recognition:** SafeGrid AI does not identify individuals, compare biometric features, or query identity databases.
- **No Presumption of Guilt:** Summaries describe observable physical scene dynamics only. They do not infer culpability, suspicion, intent, or motive.
- **No Automatic Physical Dispatch:** The application cannot trigger physical sirens or dispatch first responders. All tactical response workflows are simulated exercises.
- **Mandatory Human-in-the-Loop:** AI suggestions never automatically verify or close an incident.

---

## 👥 Role-Based Access Control (RBAC)

The platform provides 3 pre-configured clearance profiles in the Topbar and Settings:
1. **Chief Sarah Jenkins (Admin):** Full administrative permissions, sensor de-registration, demo dataset reset, and system configuration.
2. **Officer Marcus Vance (Operator):** Operational triage, incident verification, dismissal, escalation, and simulated drill authorization.
3. **Auditor Elena Rostova (Viewer):** Read-only forensic telemetry and audit log compliance review.

---

## 🧪 Testing Summary

- Unit and integration tests written with **Vitest**.
- Validates seed camera data, demo event ingestion pipeline, Zod schema validation for AI summaries, incident state transitions, and audit ledger generation.
- Execute anytime with: `npm run test`.
