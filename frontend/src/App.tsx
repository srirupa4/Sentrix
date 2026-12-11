import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { VideoLibraryPage } from './pages/VideoLibraryPage';
import { UploadPage } from './pages/UploadPage';
import { IncidentTimelinePage } from './pages/IncidentTimelinePage';
import { ReviewCentrePage } from './pages/ReviewCentrePage';
import { GestureAssistPage } from './pages/GestureAssistPage';
import { CamerasPage } from './pages/CamerasPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AutomationPage } from './pages/AutomationPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuditLogsPage } from './pages/AuditLogsPage';

const ProtectedLayout: React.FC = () => {
  const { isAuthenticated, initializing } = useAuth();
  if (initializing) {
    return (
      <div className="min-h-screen bg-[#0A0F1E] text-slate-300 flex items-center justify-center text-xs">
        Verifying SafeGrid AI session...
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell />;
};

const AdminGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { hasRole } = useAuth();
  if (!hasRole(['ADMIN'])) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <DataProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedLayout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/videos" element={<VideoLibraryPage />} />
              <Route path="/upload" element={<UploadPage />} />
              <Route path="/timeline" element={<IncidentTimelinePage />} />
              <Route path="/incidents" element={<IncidentTimelinePage />} />
              <Route path="/review" element={<ReviewCentrePage />} />
              <Route path="/gesture-assist" element={<GestureAssistPage />} />
              <Route path="/cameras" element={<CamerasPage />} />
              <Route path="/map" element={<CamerasPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/automation" element={<AutomationPage />} />
              <Route
                path="/admin"
                element={
                  <AdminGuard>
                    <AdminDashboardPage />
                  </AdminGuard>
                }
              />
              <Route path="/audit-logs" element={<AuditLogsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </DataProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
