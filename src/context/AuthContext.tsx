import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, UserRole } from '../types';

export const DEMO_PROFILES: UserProfile[] = [
  {
    uid: 'usr-admin-01',
    displayName: 'Chief Sarah Jenkins',
    email: 's.jenkins@safegrid.gov',
    role: 'admin',
    createdAt: '2026-09-01T08:00:00Z',
    lastLoginAt: new Date().toISOString(),
  },
  {
    uid: 'usr-op-01',
    displayName: 'Officer Marcus Vance',
    email: 'm.vance@safegrid.gov',
    role: 'operator',
    createdAt: '2026-09-15T09:30:00Z',
    lastLoginAt: new Date().toISOString(),
  },
  {
    uid: 'usr-view-01',
    displayName: 'Auditor Elena Rostova',
    email: 'e.rostova@safegrid.gov',
    role: 'viewer',
    createdAt: '2026-10-01T10:00:00Z',
    lastLoginAt: new Date().toISOString(),
  },
];

interface AuthContextType {
  currentUser: UserProfile | null;
  role: UserRole;
  isAuthenticated: boolean;
  switchProfile: (uid: string) => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const savedUid = localStorage.getItem('safegrid_user_id');
    const found = DEMO_PROFILES.find(p => p.uid === savedUid);
    return found || DEMO_PROFILES[0];
  });

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('safegrid_user_id', currentUser.uid);
      localStorage.setItem('safegrid_user_role', currentUser.role);
    } else {
      localStorage.removeItem('safegrid_user_id');
      localStorage.removeItem('safegrid_user_role');
    }
  }, [currentUser]);

  const switchProfile = (uid: string) => {
    const profile = DEMO_PROFILES.find(p => p.uid === uid);
    if (profile) {
      setCurrentUser(profile);
    }
  };

  const loginWithGoogle = async () => {
    // Simulated Google OAuth flow for demo
    await new Promise(r => setTimeout(r, 600));
    setCurrentUser(DEMO_PROFILES[0]);
  };

  const logout = () => {
    setCurrentUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        role: currentUser?.role || 'viewer',
        isAuthenticated: !!currentUser,
        switchProfile,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
