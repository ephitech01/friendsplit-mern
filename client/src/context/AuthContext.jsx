import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const TOKEN_KEY = 'jemawsplit.token';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setLoading(false);
      return;
    }
    loadCurrentUser();
  }, []);

  // The api client fires this event when a token turns out to be invalid.
  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener('jemawsplit:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('jemawsplit:unauthorized', handleUnauthorized);
  }, []);

  async function loadCurrentUser() {
    try {
      const response = await api.get('/auth/me');
      setUser(response.data.user);
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  function saveSession(token, nextUser) {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(nextUser);
  }

  async function login(email, password) {
    const response = await api.post('/auth/login', { email, password });
    saveSession(response.data.token, response.data.user);
    return response.data.user;
  }

  async function signup(name, email, password) {
    const response = await api.post('/auth/signup', { name, email, password });
    saveSession(response.data.token, response.data.user);
    return response.data.user;
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth has to be used inside an AuthProvider');
  }
  return context;
}
