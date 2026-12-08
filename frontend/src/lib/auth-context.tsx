"use client";

/**
 * Auth context: holds the current user, exposes login/register/logout,
 * and persists JWTs in localStorage. Wrap the app in <AuthProvider> from
 * the root layout; consume with useAuth() in client components.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { User } from "@/types";

interface Tokens {
  access_token: string;
  refresh_token: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName?: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function loadCurrentUser() {
    try {
      const me = await api.get<User>("/api/v1/auth/me");
      setUser(me);
    } catch {
      setUser(null);
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (typeof window !== "undefined" && localStorage.getItem("access_token")) {
      loadCurrentUser();
    } else {
      setLoading(false);
    }
  }, []);

  async function login(email: string, password: string) {
    setError(null);
    try {
      const tokens = await api.post<Tokens>("/api/v1/auth/login", { email, password });
      localStorage.setItem("access_token", tokens.access_token);
      localStorage.setItem("refresh_token", tokens.refresh_token);
      await loadCurrentUser();
      router.push("/dashboard");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Login failed.");
      throw e;
    }
  }

  async function register(email: string, password: string, fullName?: string) {
    setError(null);
    try {
      await api.post<User>("/api/v1/auth/register", { email, password, full_name: fullName });
      await login(email, password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Registration failed.");
      throw e;
    }
  }

  async function loginWithGoogle(idToken: string) {
    setError(null);
    try {
      const tokens = await api.post<Tokens>("/api/v1/auth/google", { id_token: idToken });
      localStorage.setItem("access_token", tokens.access_token);
      localStorage.setItem("refresh_token", tokens.refresh_token);
      await loadCurrentUser();
      router.push("/dashboard");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Google sign-in failed.");
      throw e;
    }
  }

  function logout() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    setUser(null);
    router.push("/login");
  }

  return (
    <AuthContext.Provider value={{ user, loading, error, login, register, loginWithGoogle, logout, refreshUser: loadCurrentUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
