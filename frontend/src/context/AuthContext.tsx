import React, { createContext, useContext, useEffect, useState } from "react";
import {
  authApi,
  clearAuthSession,
  getStoredTokens,
  getStoredUser,
  saveAuthSession,
  updateStoredUser,
} from "../api/client";
import type { User } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  setSession: (access: string, refresh: string, user: User) => void;
  refreshProfile: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser());
  const [loading, setLoading] = useState<boolean>(() => Boolean(getStoredTokens().access));

  useEffect(() => {
    const { access } = getStoredTokens();
    if (!access) {
      setLoading(false);
      return;
    }

    authApi
      .getProfile()
      .then((freshUser) => {
        setUser(freshUser);
        updateStoredUser(freshUser);
      })
      .catch(() => {
        clearAuthSession();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const setSession = (access: string, refresh: string, nextUser: User) => {
    saveAuthSession(access, refresh, nextUser);
    setUser(nextUser);
  };

  const refreshProfile = async () => {
    const freshUser = await authApi.getProfile();
    setUser(freshUser);
    updateStoredUser(freshUser);
  };

  const logout = () => {
    clearAuthSession();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, setSession, refreshProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
