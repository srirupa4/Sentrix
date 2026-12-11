import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Camera, Incident, ProcessingJob, SystemHealth, VideoRecord } from '../types';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

interface DataContextType {
  incidents: Incident[];
  videos: VideoRecord[];
  jobs: ProcessingJob[];
  cameras: Camera[];
  health: SystemHealth | null;
  loading: boolean;
  wsConnected: boolean;
  refreshIncidents: () => Promise<void>;
  refreshVideos: () => Promise<void>;
  refreshJobs: () => Promise<void>;
  refreshAll: () => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [jobs, setJobs] = useState<ProcessingJob[]>([]);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  const refreshIncidents = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setIncidents(await api.getIncidents());
    } catch (e) {
      console.error('Failed to fetch incidents', e);
    }
  }, [isAuthenticated]);

  const refreshVideos = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setVideos(await api.getVideos());
    } catch (e) {
      console.error('Failed to fetch videos', e);
    }
  }, [isAuthenticated]);

  const refreshJobs = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setJobs(await api.getJobs());
    } catch (e) {
      console.error('Failed to fetch processing jobs', e);
    }
  }, [isAuthenticated]);

  const refreshAll = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    await Promise.allSettled([
      refreshIncidents(),
      refreshVideos(),
      refreshJobs(),
      api.getCameras().then(setCameras).catch(console.error),
      api.getHealth().then(setHealth).catch(console.error),
    ]);
    setLoading(false);
  }, [isAuthenticated, refreshIncidents, refreshJobs, refreshVideos]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshAll();
    }
  }, [isAuthenticated, refreshAll]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    let socket: WebSocket | null = null;
    let retryTimer: any = null;

    const connect = () => {
      try {
        socket = new WebSocket(wsUrl);
        socket.onopen = () => setWsConnected(true);
        socket.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            if (msg.type === 'NEW_INCIDENT' || msg.type === 'INCIDENT_STATUS_CHANGE') {
              refreshIncidents();
            } else if (msg.type === 'ANALYSIS_PROGRESS') {
              refreshVideos();
              refreshJobs();
            }
          } catch (_) {}
        };
        socket.onclose = () => {
          setWsConnected(false);
          retryTimer = setTimeout(connect, 3500);
        };
        socket.onerror = () => socket?.close();
      } catch (_) {
        retryTimer = setTimeout(connect, 3500);
      }
    };
    connect();
    return () => {
      socket?.close();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [isAuthenticated, refreshIncidents, refreshJobs, refreshVideos]);

  return (
    <DataContext.Provider
      value={{
        incidents,
        videos,
        jobs,
        cameras,
        health,
        loading,
        wsConnected,
        refreshIncidents,
        refreshVideos,
        refreshJobs,
        refreshAll,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within a DataProvider');
  return ctx;
};
