import { Camera, Incident, Evidence, AuditLog, DashboardSummary, SystemHealthStatus, UserProfile } from '../types';

const BASE_URL = '/api';

class ApiClient {
  private getHeaders(): HeadersInit {
    const activeUserId = localStorage.getItem('safegrid_user_id') || 'usr-admin-01';
    const activeUserRole = localStorage.getItem('safegrid_user_role') || 'admin';
    return {
      'Content-Type': 'application/json',
      'x-user-id': activeUserId,
      'x-user-role': activeUserRole,
    };
  }

  private async handleResponse<T>(res: Response): Promise<T> {
    if (!res.ok) {
      let errorDetail = res.statusText;
      try {
        const body = await res.json();
        errorDetail = body.error || body.message || JSON.stringify(body);
      } catch {
        // use statusText
      }
      throw new Error(`API Request Error [${res.status}]: ${errorDetail}`);
    }
    return res.json();
  }

  // Health
  public async getHealth(): Promise<{ status: string; timestamp: string; services: SystemHealthStatus[] }> {
    const res = await fetch(`${BASE_URL}/health`, { headers: this.getHeaders() });
    return this.handleResponse(res);
  }

  // Dashboard summary
  public async getDashboardSummary(): Promise<DashboardSummary> {
    const res = await fetch(`${BASE_URL}/system/summary`, { headers: this.getHeaders() });
    return this.handleResponse(res);
  }

  // Cameras
  public async getCameras(): Promise<Camera[]> {
    const res = await fetch(`${BASE_URL}/cameras`, { headers: this.getHeaders() });
    return this.handleResponse(res);
  }

  public async getCameraById(id: string): Promise<Camera> {
    const res = await fetch(`${BASE_URL}/cameras/${id}`, { headers: this.getHeaders() });
    return this.handleResponse(res);
  }

  public async createCamera(camera: Partial<Camera>): Promise<Camera> {
    const res = await fetch(`${BASE_URL}/cameras`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(camera),
    });
    return this.handleResponse(res);
  }

  public async updateCamera(id: string, updates: Partial<Camera>): Promise<Camera> {
    const res = await fetch(`${BASE_URL}/cameras/${id}`, {
      method: 'PATCH',
      headers: this.getHeaders(),
      body: JSON.stringify(updates),
    });
    return this.handleResponse(res);
  }

  public async deleteCamera(id: string): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/cameras/${id}`, {
      method: 'DELETE',
      headers: this.getHeaders(),
    });
    return this.handleResponse(res);
  }

  // Incidents
  public async getIncidents(params?: { status?: string; eventType?: string; priority?: string; search?: string }): Promise<Incident[]> {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.eventType) query.append('eventType', params.eventType);
    if (params?.priority) query.append('priority', params.priority);
    if (params?.search) query.append('search', params.search);

    const res = await fetch(`${BASE_URL}/incidents?${query.toString()}`, { headers: this.getHeaders() });
    return this.handleResponse(res);
  }

  public async getIncidentDetail(id: string): Promise<{ incident: Incident; evidence: Evidence | null }> {
    const res = await fetch(`${BASE_URL}/incidents/${id}`, { headers: this.getHeaders() });
    return this.handleResponse(res);
  }

  public async runDemoSimulation(): Promise<{ message: string; incident: Incident; evidence: Evidence }> {
    const res = await fetch(`${BASE_URL}/incidents/demo`, {
      method: 'POST',
      headers: this.getHeaders(),
    });
    return this.handleResponse(res);
  }

  public async summarizeIncident(id: string): Promise<Incident> {
    const res = await fetch(`${BASE_URL}/incidents/${id}/summarize`, {
      method: 'POST',
      headers: this.getHeaders(),
    });
    return this.handleResponse(res);
  }

  public async verifyIncident(id: string, reason: string, notes?: string): Promise<Incident> {
    const res = await fetch(`${BASE_URL}/incidents/${id}/verify`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ reason, notes }),
    });
    return this.handleResponse(res);
  }

  public async dismissIncident(id: string, reason: string): Promise<Incident> {
    const res = await fetch(`${BASE_URL}/incidents/${id}/dismiss`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ reason }),
    });
    return this.handleResponse(res);
  }

  public async requestIncidentReview(id: string, reason: string): Promise<Incident> {
    const res = await fetch(`${BASE_URL}/incidents/${id}/request-review`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ reason }),
    });
    return this.handleResponse(res);
  }

  public async escalateIncident(id: string, reason: string): Promise<Incident> {
    const res = await fetch(`${BASE_URL}/incidents/${id}/escalate`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ reason }),
    });
    return this.handleResponse(res);
  }

  public async closeIncident(id: string, reason: string): Promise<Incident> {
    const res = await fetch(`${BASE_URL}/incidents/${id}/close`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ reason }),
    });
    return this.handleResponse(res);
  }

  public async dispatchSimulatedResponse(id: string, reason: string): Promise<Incident & { simulatedNotice: string }> {
    const res = await fetch(`${BASE_URL}/incidents/${id}/simulated-response`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ reason }),
    });
    return this.handleResponse(res);
  }

  // Evidence
  public async getEvidence(params?: { mediaType?: string; status?: string; search?: string }): Promise<Evidence[]> {
    const query = new URLSearchParams();
    if (params?.mediaType) query.append('mediaType', params.mediaType);
    if (params?.status) query.append('status', params.status);
    if (params?.search) query.append('search', params.search);

    const res = await fetch(`${BASE_URL}/evidence?${query.toString()}`, { headers: this.getHeaders() });
    return this.handleResponse(res);
  }

  public async getEvidenceById(id: string): Promise<Evidence> {
    const res = await fetch(`${BASE_URL}/evidence/${id}`, { headers: this.getHeaders() });
    return this.handleResponse(res);
  }

  // Audit Logs
  public async getAuditLogs(params?: { action?: string; entityType?: string; search?: string }): Promise<AuditLog[]> {
    const query = new URLSearchParams();
    if (params?.action) query.append('action', params.action);
    if (params?.entityType) query.append('entityType', params.entityType);
    if (params?.search) query.append('search', params.search);

    const res = await fetch(`${BASE_URL}/audit-logs?${query.toString()}`, { headers: this.getHeaders() });
    return this.handleResponse(res);
  }

  // System
  public async getUsers(): Promise<UserProfile[]> {
    const res = await fetch(`${BASE_URL}/system/users`, { headers: this.getHeaders() });
    return this.handleResponse(res);
  }

  public async resetDemoSeed(): Promise<{ message: string }> {
    const res = await fetch(`${BASE_URL}/system/reset-demo`, {
      method: 'POST',
      headers: this.getHeaders(),
    });
    return this.handleResponse(res);
  }
}

export const api = new ApiClient();
