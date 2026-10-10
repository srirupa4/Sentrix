import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Camera, Incident, DashboardSummary } from '../types';
import { api } from '../services/api';
import { useToast } from './ToastContext';

interface DataContextType {
  cameras: Camera[];
  incidents: Incident[];
  summary: DashboardSummary | null;
  isLoading: boolean;
  isSimulating: boolean;
  refreshData: () => Promise<void>;
  runDemoSimulation: () => Promise<Incident | null>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const { success, error } = useToast();

  const refreshData = useCallback(async () => {
    try {
      const [cams, incs, sum] = await Promise.all([
        api.getCameras(),
        api.getIncidents(),
        api.getDashboardSummary(),
      ]);
      setCameras(cams);
      setIncidents(incs);
      setSummary(sum);
    } catch (e) {
      console.error('[DataContext] Refresh failed:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
    // Background interval refresh every 20 seconds
    const interval = setInterval(refreshData, 20000);
    return () => clearInterval(interval);
  }, [refreshData]);

  const runDemoSimulation = async (): Promise<Incident | null> => {
    setIsSimulating(true);
    try {
      const result = await api.runDemoSimulation();
      success(
        'Simulated Event Ingested',
        `New ${result.incident.eventType.replace('_', ' ')} incident created for ${result.incident.cameraId}`
      );
      await refreshData();
      return result.incident;
    } catch (e) {
      error('Simulation Error', String(e));
      return null;
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <DataContext.Provider
      value={{
        cameras,
        incidents,
        summary,
        isLoading,
        isSimulating,
        refreshData,
        runDemoSimulation,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
};
