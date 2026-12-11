# Immediate reviewer email workflow (Sentrix MVP)

Sentrix calls the n8n webhook as soon as an AI-generated candidate has been saved. The email is an **unverified candidate alert**, not a statement that a crime occurred. A reviewer must inspect the footage and make the decision in Sentrix.

## Configure the n8n workflow

Create and activate a workflow with these nodes:

1. **Webhook**
   - HTTP method: `POST`
   - Path: `safegrid-candidate-notification`
   - Response mode: **When Last Node Finishes**. This lets the webhook return a success response after the email node succeeds.
   - The backend sends JSON and an `X-Idempotency-Key` header. Use that key if you add downstream deduplication.
2. **Email Send** (or your SMTP email node)
   - Add SMTP credentials in n8n's Credentials UI. Do not commit credentials or passwords.
   - To: your authorised reviewer mailbox.
   - Subject: `[Sentrix] Review required — {{$json.body.incident_code}} — {{$json.body.event_category}}`
   - Include the incident code, event category, observable description, confidence, review priority, camera ID, camera location, location verification flag, upload time, event interval, and review URL in the email body.
   - Include the disclaimer below prominently.
3. Optionally add an **IF** node before Email Send to reject requests with missing `incident_id` or `idempotency_key`.

Suggested email body:

```text
A new Sentrix video-analysis candidate needs human review.

Candidate: {{$json.body.incident_code}}
Category: {{$json.body.event_category}}
Observation: {{$json.body.observable_description}}
Confidence: {{$json.body.confidence}}
Review priority: {{$json.body.review_priority}}
Camera: {{$json.body.camera_id}} — {{$json.body.camera_name}}
Location: {{$json.body.camera_location}}
Location verified: {{$json.body.location_verified}}
Coordinates: {{$json.body.latitude}}, {{$json.body.longitude}}
Video uploaded: {{$json.body.uploaded_at}}
Video interval: {{$json.body.event_start_seconds}}s–{{$json.body.event_end_seconds}}s
Review in Sentrix: {{$json.body.review_url}}

IMPORTANT: This is an AI-generated, unverified public-safety observation.
It is not proof of wrongdoing or a determination that a crime occurred.
An authorised human reviewer must inspect the evidence and decide.
```

If your n8n Webhook node is configured to use a production URL, set:

- Local backend: `N8N_WEBHOOK_URL=http://localhost:5678/webhook`
- Docker Compose backend: `N8N_WEBHOOK_URL=http://n8n:5678/webhook`
- Frontend origin: `APP_PUBLIC_URL=http://localhost:5173` (replace with the deployed HTTPS origin)

The backend appends `/safegrid-candidate-notification` to `N8N_WEBHOOK_URL`. Restart the backend after changing environment variables.

## Important delivery semantics

- The API records a webhook dispatch as successful only when n8n returns a successful HTTP response. A missing webhook configuration is recorded as failed; it is never labelled as a real email delivery.
- A successful webhook response means n8n accepted the event, not that the recipient's mail server or inbox confirmed delivery. Check the n8n execution and SMTP node result.
- Configure SMTP credentials and activate the workflow in n8n. This repository does not contain your mail credentials.
- Demo cameras are marked `location_verified: false`; their sample coordinates are intentionally omitted from the notification payload. Register a real camera location before using location fields operationally.
- The review URL is an application link. The recipient must sign in and have reviewer permission; it is not a public video link.
