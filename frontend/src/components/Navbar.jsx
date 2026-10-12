import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  Pill,
  Search,
  Scale,
  FileText,
  Stethoscope,
  QrCode,
  Clock,
  Sparkles,
  User,
  LogOut,
  LogIn,
  ChevronDown,
  Shield,
  Building
} from 'lucide-react';

export default function Navbar({
  activeTab,
  setActiveTab,
  selectedForCompare = [],
  openAssistant,
}) {
  const { user, logout, quickLoginAs, isDoctor, isAdmin, isStore } = useAuth();
  const [pendingDocCount, setPendingDocCount] = useState(0);

  useEffect(() => {
    // If doctor is logged in, poll or fetch pending count
    if (isDoctor) {
      api.doctor.getQueue('PENDING')
        .then(data => {
          const count = Array.isArray(data) ? data.length : (data?.total_pending || 0);
          setPendingDocCount(count);
        })
        .catch(() => {});
    }

  }, [isDoctor, activeTab]);

  return (
    <header className="navbar">
      <div className="navbar-inner">
        {/* Brand */}
        <div
          className="brand-logo"
          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.85rem' }}
          onClick={() => setActiveTab(isAdmin ? 'admin' : isStore ? 'store-portal' : 'search')}
        >
          <img
            src="/logo.png"
            alt="MediSaarth Logo"
            style={{
              height: '56px',
              width: 'auto',
              objectFit: 'contain',
              display: 'block'
            }}
          />
          {isAdmin && (
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: '#7c3aed',
                background: '#f5f3ff',
                border: '1px solid #ddd6fe',
                padding: '0.2rem 0.6rem',
                borderRadius: '9999px',
                whiteSpace: 'nowrap'
              }}
            >
              Admin Portal
            </span>
          )}
          {isStore && (
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: '#047857',
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                padding: '0.2rem 0.6rem',
                borderRadius: '9999px',
                whiteSpace: 'nowrap'
              }}
            >
              Dispensary Portal
            </span>
          )}
        </div>

        {/* Navigation Tabs */}
        <nav className="nav-links">
          {isAdmin ? (
            /* Admin Only Mode: Keep ONLY Admin Dashboard */
            <button
              className="nav-item active"
              onClick={() => setActiveTab('admin')}
              style={{
                background: '#f5f3ff',
                color: '#7c3aed',
                fontWeight: 700
              }}
            >
              <Shield size={16} color="#7c3aed" />
              Admin Dashboard
            </button>
          ) : isStore ? (
            /* Store Manager Portal navigation */
            <>
              <button
                className={`nav-item ${activeTab === 'store-portal' ? 'active' : ''}`}
                onClick={() => setActiveTab('store-portal')}
                style={{
                  background: activeTab === 'store-portal' ? '#f0fdfa' : 'transparent',
                  color: activeTab === 'store-portal' ? '#0f766e' : '#475569',
                  fontWeight: 700
                }}
              >
                <Building size={16} color="#0d9488" />
                Store Dispensary Queue
              </button>
              <button
                className={`nav-item ${activeTab === 'stores' ? 'active' : ''}`}
                onClick={() => setActiveTab('stores')}
              >
                <Building size={16} />
                Network Stores
              </button>
              <button
                className={`nav-item ${activeTab === 'search' ? 'active' : ''}`}
                onClick={() => setActiveTab('search')}
              >
                <Search size={16} />
                Medicine Database
              </button>
            </>
          ) : (
            <>
              <button
                className={`nav-item ${activeTab === 'search' ? 'active' : ''}`}
                onClick={() => setActiveTab('search')}
              >
                <Search size={16} />
                Search & Generics
              </button>

              <button
                className={`nav-item ${activeTab === 'compare' ? 'active' : ''}`}
                onClick={() => setActiveTab('compare')}
              >
                <Scale size={16} />
                Compare
                {selectedForCompare.length > 0 && (
                  <span className="nav-badge">{selectedForCompare.length}</span>
                )}
              </button>

              <button
                className={`nav-item ${activeTab === 'prescriptions' ? 'active' : ''}`}
                onClick={() => setActiveTab('prescriptions')}
              >
                <FileText size={16} />
                Prescription OCR
              </button>

              {/* Doctor Portal is strictly restricted to verified doctors — never shown to patients */}
              {user && isDoctor && (
                <button
                  className={`nav-item ${activeTab === 'doctor' ? 'active' : ''}`}
                  onClick={() => setActiveTab('doctor')}
                >
                  <Stethoscope size={16} />
                  Doctor Portal
                  {pendingDocCount > 0 && (
                    <span className="nav-badge">{pendingDocCount}</span>
                  )}
                </button>
              )}

              <button
                className={`nav-item ${activeTab === 'stores' ? 'active' : ''}`}
                onClick={() => setActiveTab('stores')}
              >
                <Building size={16} />
                Find Stores
              </button>

              <button
                className={`nav-item ${activeTab === 'scanner' ? 'active' : ''}`}
                onClick={() => setActiveTab('scanner')}
              >
                <QrCode size={16} />
                Strip Scanner
              </button>

              <button
                className={`nav-item ${activeTab === 'reminders' ? 'active' : ''}`}
                onClick={() => setActiveTab('reminders')}
              >
                <Clock size={16} />
                Adherence
              </button>
            </>
          )}
        </nav>

        {/* Right side controls (visible after sign in) */}
        <div className="user-menu" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {user && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              {/* User Persona Pill */}
              <div
                className={`role-pill ${isAdmin ? 'admin' : isDoctor ? 'doctor' : isStore ? 'store' : ''}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.35rem 0.8rem',
                  borderRadius: '9999px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  background: isAdmin ? '#f5f3ff' : isDoctor ? '#f0fdfa' : isStore ? '#ecfdf5' : '#f8fafc',
                  border: isAdmin ? '1px solid #ddd6fe' : isDoctor ? '1px solid #ccfbf1' : isStore ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
                  color: isAdmin ? '#7c3aed' : isDoctor ? '#0f766e' : isStore ? '#047857' : '#334155',
                }}
              >
                {isAdmin ? (
                  <Shield size={14} color="#7c3aed" />
                ) : isDoctor ? (
                  <Stethoscope size={14} color="#0d9488" />
                ) : isStore ? (
                  <Building size={14} color="#059669" />
                ) : (
                  <User size={14} color="#64748b" />
                )}
                <span>{user.full_name} ({user.role === 'STORE' ? 'Dispensary' : user.role})</span>
              </div>

              {/* Logout button */}
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  logout();
                }}
                title="Log out of session"
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.75rem', fontWeight: 600 }}
              >
                <LogOut size={14} /> Logout
              </button>
            </div>
          )}

          {/* AI Assistant Button */}
          <button
            className="btn btn-primary btn-sm"
            onClick={openAssistant}
            style={{ borderRadius: '9999px', padding: '0.45rem 0.85rem' }}
          >
            <Sparkles size={14} />
            AI Assistant
          </button>
        </div>
      </div>
    </header>
  );
}
