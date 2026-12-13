import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type Role = 'admin' | 'staff';

interface Me {
  id: string;
  name: string;
  email: string;
}

interface RoleContextValue {
  role: Role | null;
  user: Me | null;
  isAdmin: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
}

const RoleContext = createContext<RoleContextValue | null>(null);

/**
 * Loads the signed-in user's role once and shares it across the app so the UI
 * can adapt (e.g. hide delete controls from staff). This is presentation only —
 * every destructive API route enforces the role on the server.
 */
export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<Role | null>(null);
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/me', { credentials: 'include' });
      if (!res.ok) {
        setRole(null);
        setUser(null);
        return;
      }
      const data = (await res.json()) as { user: Me; role: Role };
      setUser(data.user);
      setRole(data.role);
    } catch {
      setRole(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const value = useMemo(
    () => ({
      role,
      user,
      isAdmin: role === 'admin',
      loading,
      refresh: load,
    }),
    [role, user, loading, load],
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used inside RoleProvider');
  return ctx;
}
