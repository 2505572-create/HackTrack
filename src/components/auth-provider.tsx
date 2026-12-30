"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { SafeUser } from "@/lib/auth";

interface AuthContextValue {
  user: SafeUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  unreadCount: number;
  refreshUnread: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => {},
  logout: async () => {},
  unreadCount: 0,
  refreshUnread: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnread = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { unreadCount?: number };
        setUnreadCount(data.unreadCount ?? 0);
      } else {
        setUnreadCount(0);
      }
    } catch {
      setUnreadCount(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { user: SafeUser | null };
        setUser(data.user);
        if (data.user) {
          void refreshUnread();
        } else {
          setUnreadCount(0);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [refreshUnread]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUnreadCount(0);
    window.location.href = "/";
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, logout, unreadCount, refreshUnread }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
