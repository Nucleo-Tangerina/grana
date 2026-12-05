import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { getAuth, login, logout } from '../api/client';

interface AuthState {
  isAuthenticated: boolean;
  /** true enquanto lê o secure-store na abertura do app */
  loading: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  isAuthenticated: false,
  loading: true,
  signIn: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void getAuth().then((tokens) => {
      setIsAuthenticated(Boolean(tokens?.access));
      setLoading(false);
    });
  }, []);

  const signIn = async (username: string, password: string) => {
    await login(username, password);
    setIsAuthenticated(true);
  };

  const signOut = async () => {
    await logout();
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
