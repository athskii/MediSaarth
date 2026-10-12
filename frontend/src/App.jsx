import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import MedicineSearchView from './pages/MedicineSearchView';
import MedicineCompareView from './pages/MedicineCompareView';
import PrescriptionUploadView from './pages/PrescriptionUploadView';
import DoctorPortalView from './pages/DoctorPortalView';
import AdminDashboardView from './pages/AdminDashboardView';
import BlisterScannerView from './pages/BlisterScannerView';
import RemindersView from './pages/RemindersView';
import StoreLocatorView from './pages/StoreLocatorView';
import StorePortalView from './pages/StorePortalView';
import LoginView from './pages/LoginView';
import ChatAssistantModal from './components/ChatAssistantModal';
import { Sparkles, Shield, Pill } from 'lucide-react';

function AppContent() {
  const { user, loading, isDoctor, isAdmin, isStore, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('search');
  const [selectedForCompare, setSelectedForCompare] = useState([]);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [userNavigated, setUserNavigated] = useState(false);

  React.useEffect(() => {
    if (!loading && user) {
      if (isAdmin) {
        setActiveTab('admin');
      } else if (isStore) {
        setActiveTab('store-portal');
      } else if (!userNavigated) {
        setUserNavigated(true);
        if (isDoctor) {
          setActiveTab('doctor');
        } else {
          setActiveTab('prescriptions');
        }
      }
    }
  }, [user, loading, isAdmin, isDoctor, isStore, userNavigated]);

  const handleSelectForCompare = (med) => {
    setSelectedForCompare((prev) => {
      const exists = prev.some((m) => m.id === med.id);
      if (exists) {
        return prev.filter((m) => m.id !== med.id);
      }
      if (prev.length >= 4) {
        alert('You can compare a maximum of 4 medicines simultaneously.');
        return prev;
      }
      return [...prev, med];
    });
  };

  const handleRemoveFromCompare = (id) => {
    setSelectedForCompare((prev) => prev.filter((m) => m.id !== id));
  };

  const handleClearCompare = () => {
    setSelectedForCompare([]);
  };

  const handleNavigateToDoctor = () => {
    if (isDoctor) {
      setActiveTab('doctor');
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <div className="spinner" style={{ width: '42px', height: '42px', border: '3.5px solid #ccfbf1', borderTopColor: '#0d9488', borderRadius: '50%' }} />
          <span style={{ fontSize: '0.92rem', color: '#0f766e', fontWeight: 700, letterSpacing: '-0.01em' }}>Loading MediSaarth...</span>
        </div>
      </div>
    );
  }

  // When unauthenticated, show ONLY the clean Sign In interface (all other app factors hidden)
  if (!user) {
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', display: 'flex', flexDirection: 'column' }}>
        {/* Minimal Clean Header with only Brand Logo */}
        <header style={{ padding: '1rem 2.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', background: '#ffffff', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <img
              src="/logo.png"
              alt="MediSaarth Logo"
              style={{ height: '60px', width: 'auto', objectFit: 'contain', display: 'block' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: '#0f766e', fontWeight: 700, background: '#f0fdfa', border: '1px solid #ccfbf1', padding: '0.4rem 0.95rem', borderRadius: '9999px' }}>
            <Shield size={14} color="#0d9488" />
            <span>Secure Clinical Sign In</span>
          </div>
        </header>

        {/* Focused Login View Container */}
        <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem 1rem' }}>
          <LoginView
            onSuccess={(targetTab) => {
              setUserNavigated(true);
              setActiveTab(targetTab || 'prescriptions');
            }}
          />
        </main>
      </div>
    );
  }

  // AFTER Sign In: Show ALL factors (Navbar with all tabs, active view, AI assistant button, footer)
  return (
    <div className="app-container">
      {/* Navigation Bar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        selectedForCompare={selectedForCompare}
        openAssistant={() => setIsAssistantOpen(true)}
      />

      {/* Main View Router */}
      <main className="main-content">
        {isAdmin ? (
          /* For Admin: Exclusively render the Admin Dashboard */
          <AdminDashboardView />
        ) : (
          <>
            {activeTab === 'search' && (
              <MedicineSearchView
                onSelectForCompare={handleSelectForCompare}
                selectedForCompare={selectedForCompare}
                onNavigateToCompare={() => setActiveTab('compare')}
              />
            )}

            {activeTab === 'compare' && (
              <MedicineCompareView
                selectedForCompare={selectedForCompare}
                onClearCompare={handleClearCompare}
                onRemoveFromCompare={handleRemoveFromCompare}
                onSelectForCompare={handleSelectForCompare}
                onNavigateToSearch={() => setActiveTab('search')}
              />
            )}

            {activeTab === 'prescriptions' && (
              <PrescriptionUploadView
                onNavigateToDoctor={handleNavigateToDoctor}
              />
            )}

            {activeTab === 'doctor' && (
              isDoctor ? (
                <DoctorPortalView onNavigateToPatient={() => setActiveTab('prescriptions')} />
              ) : (
                <div className="card fade-in" style={{ maxWidth: '640px', margin: '3.5rem auto', textAlign: 'center', padding: '3rem 2rem', border: '1.5px solid #fee2e2' }}>
                  <div style={{ width: '64px', height: '64px', borderRadius: '50%', backgroundColor: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}>
                    <Shield size={32} color="#dc2626" />
                  </div>
                  <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.75rem' }}>
                    Doctor Portal Access Restricted
                  </h2>
                  <p style={{ color: '#64748b', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                    {user ? (
                      <>
                        You are currently logged in as a <strong>{user.role}</strong> ({user.full_name}).
                        The clinical certification portal is strictly restricted to Registered Medical Practitioners (RMPs).
                        To view this section, please log out and sign in using your verified doctor credentials.
                      </>
                    ) : (
                      <>
                        This section requires doctor authentication. Please sign in as a verified doctor to access the clinical verification queue.
                      </>
                    )}
                  </p>
                  <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button className="btn btn-secondary" onClick={() => setActiveTab('prescriptions')}>
                      Return to Prescriptions
                    </button>
                    {user && (
                      <button
                        className="btn btn-primary"
                        onClick={() => {
                          logout();
                          setActiveTab('search');
                        }}
                        style={{ backgroundColor: '#dc2626', borderColor: '#dc2626' }}
                      >
                        Logout Patient Account
                      </button>
                    )}
                  </div>
                </div>
              )
            )}

            {activeTab === 'scanner' && <BlisterScannerView />}

            {activeTab === 'stores' && (
              <StoreLocatorView onNavigateToSearch={() => setActiveTab('search')} />
            )}

            {activeTab === 'store-portal' && <StorePortalView />}

            {activeTab === 'reminders' && <RemindersView />}
          </>
        )}
      </main>

      {/* Floating AI Assistant Trigger (Patient/Doctor only) */}
      {!isAdmin && (
        <button
          className="floating-assistant-btn"
          onClick={() => setIsAssistantOpen(true)}
          aria-label="Open AI Clinical Assistant"
        >
          <Sparkles size={18} />
          <span>Ask MediSaarth AI</span>
        </button>
      )}

      {/* RAG Assistant Modal */}
      <ChatAssistantModal
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
      />

      {/* Global Statutory Disclaimer Footer */}
      <footer className="disclaimer-banner">
        <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: '#e2e8f0' }}>
            <Shield size={14} color="#14b8a6" /> MediSaarth Clinical Architecture & Regulatory Notice
          </div>
          <p>
            MediSaarth is an academic major-project clinical decision support system designed to facilitate transparent medicine pricing, generic bioequivalence substitution, and adverse interaction screening. All pharmaceutical recommendations are grounded in verified Indian Pharmacopoeia and CDSCO compendia. This platform is not a replacement for professional clinical diagnosis. Always consult a registered medical practitioner (RMP) before altering or commencing any pharmaceutical treatment.
          </p>
          <div style={{ opacity: 0.7, fontSize: '0.72rem' }}>
            © 2026 MediSaarth Platform • Computer Engineering Major Project • Version 1.0.0-PROD
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
