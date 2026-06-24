import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'expo-router';
import { storage } from '@/src/utils/storage';
import { api, decodeJWT } from '@/src/utils/api';

interface User {
  id: string;
  email: string;
  role: 'admin' | 'mr';
  name: string;
  employee_id: string;
  territory: string;
  designation: string;
}

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  token: string | null;
  user: User | null;
  role: 'admin' | 'mr' | null;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<AuthState>({
    isAuthenticated: false,
    isLoading: true,
    token: null,
    user: null,
    role: null,
  });

  useEffect(() => {
    loadToken();
  }, []);

  const loadToken = async () => {
    try {
      const token = await storage.secureGet('auth_token', '');
      if (token && typeof token === 'string' && token.length > 0) {
        const decoded = decodeJWT(token);
        if (decoded && decoded.exp * 1000 > Date.now()) {
          setState({
            isAuthenticated: true,
            isLoading: false,
            token,
            user: {
              id: decoded.sub,
              email: decoded.email,
              role: decoded.role,
              name: decoded.name,
              employee_id: '',
              territory: '',
              designation: '',
            },
            role: decoded.role,
          });
          return;
        }
        await storage.secureRemove('auth_token');
      }
    } catch (e) {
      console.warn('Failed to load token:', e);
    }
    setState(prev => ({ ...prev, isLoading: false }));
  };

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await api.post('/api/auth/login', { email, password });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.detail || 'Login failed' };
      }
      await storage.secureSet('auth_token', data.access_token);
      const user = data.user;
      setState({
        isAuthenticated: true,
        isLoading: false,
        token: data.access_token,
        user,
        role: user.role,
      });
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message || 'Network error' };
    }
  }, []);

  const logout = useCallback(async () => {
    await storage.secureRemove('auth_token');
    setState({
      isAuthenticated: false,
      isLoading: false,
      token: null,
      user: null,
      role: null,
    });
    // Force redirect to login screen
    router.replace('/');
  }, [router]);

  return (
    <AuthContext.Provider value={{ ...state, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
