import { useState, useCallback } from "react";

const API = "http://localhost:8080";

export function useAuth() {
  const [auth,        setAuth]    = useState(null);
  const [authLoading, setLoading] = useState(false);
  const [authError,   setError]   = useState(null);

  const login = useCallback(async (username, password) => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${API}/auth/login`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Invalid username or password"); return false; }
      setAuth({ token: data.token, username: data.username, avatar: data.avatar || null });
      return true;
    } catch {
      setError("Cannot reach server — is the backend running?");
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (username, password, avatar) => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`${API}/auth/register`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ username, password, avatar: avatar || null }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Registration failed"); return false; }
      return true;
    } catch {
      setError("Cannot reach server — is the backend running?");
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => setAuth(null), []);

  return { auth, login, register, logout, authLoading, authError };
}