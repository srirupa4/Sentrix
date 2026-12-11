import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserProfile, UserRole } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  initializing: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  hasRole: (roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [initializing, setInitializing] = useState<boolean>(true);

  useEffect(() => {
    const token = localStorage.getItem('safegrid_token');
    if (!token) {
      setInitializing(false);
      return;
    }
    api
      .getCurrentUser()
      .then((u) => setUser(u))
      .catch(() => {
        api.logout();
        setUser(null);
      })
      .finally(() => setInitializing(false));
  }, []);

  const login = async (username: string, password: string) => {
    const profile = await api.login(username, password);
    setUser(profile);
  };

  const logout = () => {
    api.logout();
    setUser(null);
  };

  const hasRole = (allowed: UserRole[]) => {
    if (!user) return false;
    return allowed.includes(user.role.toUpperCase() as UserRole);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        initializing,
        login,
        logout,
        hasRole,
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
