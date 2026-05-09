import { createContext, useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import client, { setAccessToken, clearAccessToken } from "../api/client";
import { login as apiLogin, logout as apiLogout, register as apiRegister } from "../api/auth";

const AuthContext = createContext(null);

async function loadMe() {
  const { data } = await client.get("/auth/me");
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading, null = guest

  // On mount, attempt a silent refresh to restore session from the httpOnly cookie
  useEffect(() => {
    axios
      .post("/api/v1/auth/refresh", {}, { withCredentials: true })
      .then(({ data }) => {
        setAccessToken(data.access_token);
        return loadMe();
      })
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  const login = useCallback(async (credentials) => {
    await apiLogin(credentials); // sets in-memory access token
    const me = await loadMe();
    setUser(me);
  }, []);

  const register = useCallback(async (info) => {
    await apiRegister(info); // sets in-memory access token
    const me = await loadMe();
    setUser(me);
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    clearAccessToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, register, logout, isLoading: user === undefined }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
