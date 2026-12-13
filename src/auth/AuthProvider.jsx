import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = sessionStorage.getItem('sales_crm_access_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api.get('/auth/me')
      .then(({ data }) => setAdmin(data))
      .catch(() => {
        sessionStorage.removeItem('sales_crm_access_token');
        setAdmin(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo(() => ({
    admin,
    loading,
    async login(email, password) {
      const { data } = await api.post('/auth/login', { email, password });
      sessionStorage.setItem('sales_crm_access_token', data.accessToken);
      const profile = await api.get('/auth/me');
      setAdmin(profile.data);
      return profile.data;
    },
    logout() {
      sessionStorage.removeItem('sales_crm_access_token');
      setAdmin(null);
    },
  }), [admin, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
