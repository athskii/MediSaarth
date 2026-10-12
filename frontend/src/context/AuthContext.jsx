import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, getAuthToken, setAuthToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadUser() {
      const token = getAuthToken();
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const userData = await api.auth.me();
        setUser(userData);
      } catch (err) {
        console.error('Failed to load session:', err);
        setAuthToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, []);

  const login = async (email, password) => {
    setError(null);
    try {
      const res = await api.auth.login(email, password);
      setUser(res.user);
      return res.user;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
  };

  const quickLoginAs = async (role) => {
    if (role === 'doctor') {
      return login('doctor@medisaarth.com', 'Doctor@123456');
    } else if (role === 'patient') {
      return login('patient@medisaarth.com', 'Patient@123456');
    } else if (role === 'admin') {
      return login('admin@medisaarth.com', 'Admin@123456');
    } else if (role === 'store') {
      return login('dadar.kendra@medisaarth.com', 'Store@123456');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        login,
        logout,
        quickLoginAs,
        isDoctor: user?.role === 'DOCTOR',
        isPatient: user?.role === 'PATIENT',
        isAdmin: user?.role === 'ADMIN',
        isStore: user?.role === 'STORE' || user?.role === 'PHARMACY',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
