import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  Pill,
  Lock,
  Mail,
  Eye,
  EyeOff,
  User,
  Stethoscope,
  Shield,
  ArrowRight,
  CheckCircle,
  AlertCircle,
  Sparkles,
  Award,
  FileText,
  Building,
  KeyRound
} from 'lucide-react';

const DEMO_ACCOUNTS = [
  {
    role: 'patient',
    label: 'Patient Demo',
    name: 'Rahul Sharma',
    email: 'patient@medisaarth.com',
    password: 'Patient@123456',
    badge: 'Verified Patient',
    color: '#0d9488',
    icon: User,
    desc: 'Access prescription OCR, strip scanner, and generic medicine comparisons.'
  },
  {
    role: 'doctor',
    label: 'Doctor Demo',
    name: 'Dr. Ananya Sen, MD',
    email: 'doctor@medisaarth.com',
    password: 'Doctor@123456',
    badge: 'Cardiology (MCI-48291)',
    color: '#2563eb',
    icon: Stethoscope,
    desc: 'Access the doctor portal to review and digitally certify generic prescriptions.'
  },
  {
    role: 'store',
    label: 'Store Partner Demo',
    name: 'Rajesh Patil (Pharmacist)',
    email: 'dadar.kendra@medisaarth.com',
    password: 'Store@123456',
    badge: 'PMBJP Dadar Kendra #1042',
    color: '#059669',
    icon: Building,
    desc: 'Dispensary manager view: fulfill patient orders and doctor clinical referrals.'
  },
  {
    role: 'admin',
    label: 'Admin Demo',
    name: 'System Admin',
    email: 'admin@medisaarth.com',
    password: 'Admin@123456',
    badge: 'Clinical Administrator',
    color: '#7c3aed',
    icon: Shield,
    desc: 'Full administrative access for system audits, store logins, and formulary management.'
  }
];

export default function LoginView({ onSuccess, onCancel, initialRole = 'patient' }) {
  const { login } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [selectedRole, setSelectedRole] = useState(initialRole); // 'patient' | 'doctor' | 'admin'
  const [showPassword, setShowPassword] = useState(false);

  // Form State
  const [email, setEmail] = useState('patient@medisaarth.com');
  const [password, setPassword] = useState('Patient@123456');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [medicalRegNumber, setMedicalRegNumber] = useState('');
  const [specialty, setSpecialty] = useState('General Medicine');
  const [medicalCouncil, setMedicalCouncil] = useState('Maharashtra Medical Council');
  const [qualification, setQualification] = useState('MBBS, MD');
  const [hospitalAffiliation, setHospitalAffiliation] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleSwitchMode = (targetMode) => {
    setMode(targetMode);
    setError(null);
    setSuccessMsg(null);

    if (targetMode === 'register') {
      // CLEAR all inputs so user gets a fresh empty form
      setEmail('');
      setPassword('');
      setFullName('');
      setPhoneNumber('');
      setMedicalRegNumber('');
      setHospitalAffiliation('');
      // Admin cannot register self-service
      if (selectedRole === 'admin') {
        setSelectedRole('patient');
      }
    } else {
      // In sign-in mode, pre-populate demo credentials for the current role
      const demo = DEMO_ACCOUNTS.find(d => d.role === selectedRole) || DEMO_ACCOUNTS[0];
      setEmail(demo.email);
      setPassword(demo.password);
    }
  };

  const handleSelectRole = (role) => {
    setSelectedRole(role);
    setError(null);
    if (mode === 'login') {
      const demo = DEMO_ACCOUNTS.find(d => d.role === role);
      if (demo) {
        setEmail(demo.email);
        setPassword(demo.password);
      }
    }
  };

  const handleQuickFill = (demo) => {
    setMode('login');
    setSelectedRole(demo.role);
    setEmail(demo.email);
    setPassword(demo.password);
    setError(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const loggedUser = await login(email.trim(), password);
        setSuccessMsg(`Welcome back, ${loggedUser.full_name || loggedUser.email}! Redirecting...`);
        setTimeout(() => {
          if (loggedUser.role === 'DOCTOR') {
            onSuccess ? onSuccess('doctor') : null;
          } else if (loggedUser.role === 'ADMIN') {
            onSuccess ? onSuccess('admin') : null;
          } else if (loggedUser.role === 'STORE' || loggedUser.role === 'PHARMACY') {
            onSuccess ? onSuccess('store-portal') : null;
          } else {
            onSuccess ? onSuccess('prescriptions') : null;
          }
        }, 600);
      } else {
        // Registration mode
        if (selectedRole === 'doctor') {
          const payload = {
            email: email.trim(),
            password: password,
            full_name: fullName.trim(),
            phone_number: phoneNumber ? phoneNumber.trim() : undefined,
            registration_number: medicalRegNumber.trim(),
            medical_council: medicalCouncil.trim() || 'Medical Council of India',
            specialization: specialty || 'General Medicine',
            qualification: qualification.trim() || 'MBBS, MD',
            hospital_affiliation: hospitalAffiliation ? hospitalAffiliation.trim() : undefined
          };
          await api.auth.registerDoctor(payload);
        } else {
          const payload = {
            email: email.trim(),
            password: password,
            full_name: fullName.trim(),
            phone_number: phoneNumber ? phoneNumber.trim() : undefined
          };
          await api.auth.registerPatient(payload);
        }

        // Auto login with the newly created account
        const loggedUser = await login(email.trim(), password);
        setSuccessMsg(`Account successfully created! Welcome, ${loggedUser.full_name || loggedUser.email}.`);
        setTimeout(() => {
          onSuccess ? onSuccess(selectedRole === 'doctor' ? 'doctor' : 'prescriptions') : null;
        }, 800);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1rem' }} className="fade-in">
      <div
        style={{
          background: '#ffffff',
          borderRadius: '1.25rem',
          border: '1px solid #e2e8f0',
          boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.08)',
          overflow: 'hidden',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))'
        }}
      >
        {/* Left Side: Brand Showcase & Clinical Credentials */}
        <div
          style={{
            background: 'linear-gradient(145deg, #0f766e 0%, #115e59 50%, #134e4a 100%)',
            color: 'white',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          {/* Blended Doctor & MediSaarth Logo Hero Banner */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '245px',
              overflow: 'hidden'
            }}
          >
            <img
              src="/login_hero.jpg"
              alt="MediSaarth Healthcare Doctor & Logo"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center 20%',
                display: 'block'
              }}
            />
            {/* Seamless gradient fade blending the image 100% into the teal panel below */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(180deg, transparent 35%, rgba(15, 118, 110, 0.3) 60%, rgba(15, 118, 110, 0.85) 85%, #0f766e 100%)',
                pointerEvents: 'none'
              }}
            />
          </div>

          {/* Subtle background decoration */}
          <div
            style={{
              position: 'absolute',
              top: '180px',
              right: '-40px',
              width: '200px',
              height: '200px',
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.05)',
              pointerEvents: 'none'
            }}
          />

          {/* Text Content & Credentials */}
          <div style={{ padding: '0 2.25rem 2.25rem 2.25rem', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
            <div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, lineHeight: 1.35, marginBottom: '0.85rem', color: '#f0fdfa' }}>
                Affordable Healthcare Grounded in Pharmacopoeial Standards
              </h2>

              <p style={{ fontSize: '0.88rem', lineHeight: 1.55, color: '#ccfbf1', marginBottom: '1.5rem' }}>
                Sign in to manage prescription OCR analyses, verify therapeutic bioequivalence under CDSCO monographs, and unlock 60%–80% cost savings through PMBJP Jan Aushadhi alternatives.
              </p>

              {/* Feature Checklist */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[
                  { title: 'Jan Aushadhi Bioequivalence', desc: 'Identical API chemical salt matching verified by NABL labs' },
                  { title: 'Certified Doctor Portal', desc: 'Ed25519 cryptographic clinical signatures for RMP validations' },
                  { title: 'Smart Drug Interactions', desc: 'Real-time safety checks against 70+ contraindications' }
                ].map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                    <div style={{ background: 'rgba(20, 184, 166, 0.35)', borderRadius: '50%', padding: '3px', marginTop: '2px' }}>
                      <CheckCircle size={14} color="#5eead4" />
                    </div>
                    <div>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff' }}>{item.title}</span>
                      <p style={{ margin: 0, fontSize: '0.76rem', color: '#99f6e4' }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Demo Selector Chips */}
            <div style={{ marginTop: '1.75rem', borderTop: '1px solid rgba(255, 255, 255, 0.15)', paddingTop: '1.25rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#99f6e4', display: 'block', marginBottom: '0.65rem' }}>
                ⚡ 1-Click Quick Demo Sign In:
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {DEMO_ACCOUNTS.map((demo) => {
                  const Icon = demo.icon;
                  const isSelected = selectedRole === demo.role && email === demo.email;
                  return (
                    <button
                      key={demo.role}
                      type="button"
                      onClick={() => handleQuickFill(demo)}
                      style={{
                        background: isSelected ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 255, 255, 0.1)',
                        border: isSelected ? '1px solid #5eead4' : '1px solid rgba(255, 255, 255, 0.15)',
                        borderRadius: '8px',
                        padding: '0.5rem 0.8rem',
                        color: 'white',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        transition: 'all 0.15s ease',
                        textAlign: 'left'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <Icon size={15} color="#5eead4" />
                        <div>
                          <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>{demo.name}</div>
                          <div style={{ fontSize: '0.68rem', color: '#ccfbf1' }}>{demo.label} • {demo.email}</div>
                        </div>
                      </div>
                      <span style={{ fontSize: '0.7rem', background: 'rgba(0, 0, 0, 0.2)', padding: '2px 7px', borderRadius: '9999px', color: '#5eead4', fontWeight: 600 }}>
                        Auto-Fill
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Form */}
        <div style={{ padding: '3rem 2.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {/* Header & Tabs */}
          <div style={{ marginBottom: '1.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', background: '#f1f5f9', padding: '4px', borderRadius: '10px' }}>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('login')}
                  style={{
                    padding: '0.45rem 1.15rem',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: mode === 'login' ? '#ffffff' : 'transparent',
                    color: mode === 'login' ? '#0f172a' : '#64748b',
                    boxShadow: mode === 'login' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('register')}
                  style={{
                    padding: '0.45rem 1.15rem',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: mode === 'register' ? '#ffffff' : 'transparent',
                    color: mode === 'register' ? '#0f172a' : '#64748b',
                    boxShadow: mode === 'register' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  Create Account
                </button>
              </div>

              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textDecoration: 'underline'
                  }}
                >
                  Browse as Guest ↗
                </button>
              )}
            </div>

            <h3 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.35rem 0' }}>
              {mode === 'login' ? 'Sign in to your account' : 'Join MediSaarth Healthcare'}
            </h3>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
              {mode === 'login'
                ? 'Enter your registered credentials or select a demo profile above.'
                : 'Create a new patient account or register as a certified medical doctor.'}
            </p>
          </div>

          {/* Persona Toggle */}
          <div style={{ marginBottom: '1.5rem' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.45rem' }}>
              Select Account Role:
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: mode === 'register' ? '1fr 1fr' : 'repeat(auto-fit, minmax(110px, 1fr))', gap: '0.5rem' }}>
              {[
                { id: 'patient', label: 'Patient', icon: User },
                { id: 'doctor', label: 'Doctor', icon: Stethoscope },
                ...(mode === 'login' ? [
                  { id: 'store', label: 'Store Partner', icon: Building },
                  { id: 'admin', label: 'Admin', icon: Shield }
                ] : [])
              ].map((r) => {
                const Icon = r.icon;
                const active = selectedRole === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSelectRole(r.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.65rem 0.5rem',
                      borderRadius: '8px',
                      border: active ? '1.5px solid #0d9488' : '1px solid #e2e8f0',
                      background: active ? '#f0fdfa' : '#ffffff',
                      color: active ? '#0f766e' : '#64748b',
                      cursor: 'pointer',
                      fontWeight: active ? 700 : 500,
                      fontSize: '0.82rem',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <Icon size={18} color={active ? '#0d9488' : '#64748b'} />
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                color: '#991b1b',
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '1.25rem'
              }}
            >
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {/* Success Banner */}
          {successMsg && (
            <div
              style={{
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                color: '#166534',
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '1.25rem'
              }}
            >
              <CheckCircle size={16} />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {mode === 'register' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Full Name *
                </label>
                <div style={{ position: 'relative' }}>
                  <User size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    required
                    placeholder={selectedRole === 'doctor' ? 'Dr. Name Surname, MD' : 'e.g. Rahul Sharma'}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.75rem 0.65rem 2.35rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.9rem',
                      outline: 'none',
                      transition: 'border-color 0.2s'
                    }}
                  />
                </div>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Email Address *
              </label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="email"
                  required
                  placeholder="name@medisaarth.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.75rem 0.65rem 2.35rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    outline: 'none',
                    transition: 'border-color 0.2s'
                  }}
                />
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    outline: 'none'
                  }}
                />
              </div>
            )}

            {mode === 'register' && selectedRole === 'doctor' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                      Registration Number *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. MMC-2024-9842"
                      value={medicalRegNumber}
                      onChange={(e) => setMedicalRegNumber(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                      Medical Council *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Maharashtra Medical Council"
                      value={medicalCouncil}
                      onChange={(e) => setMedicalCouncil(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                      Clinical Specialty *
                    </label>
                    <select
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none',
                        background: '#ffffff'
                      }}
                    >
                      <option value="General Medicine">General Medicine</option>
                      <option value="Cardiology">Cardiology</option>
                      <option value="Pulmonology">Pulmonology</option>
                      <option value="Endocrinology">Endocrinology</option>
                      <option value="Pediatrics">Pediatrics</option>
                      <option value="Pharmacology">Pharmacology</option>
                      <option value="Orthopedics">Orthopedics</option>
                      <option value="Dermatology">Dermatology</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                      Qualification *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. MBBS, MD (Medicine)"
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.75rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                    Hospital / Clinic Affiliation (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. AIIMS Delhi / City Multispecialty Clinic"
                    value={hospitalAffiliation}
                    onChange={(e) => setHospitalAffiliation(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.9rem',
                      outline: 'none'
                    }}
                  />
                </div>
              </>
            )}

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                  Password *
                </label>
                {mode === 'login' && (
                  <span style={{ fontSize: '0.74rem', color: '#0d9488', fontWeight: 600, cursor: 'pointer' }}>
                    Forgot password?
                  </span>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <Lock size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder={mode === 'register' ? 'Create password (minimum 6 characters)' : 'Enter your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.65rem 2.35rem 0.65rem 2.35rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    outline: 'none',
                    transition: 'border-color 0.2s'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
              style={{
                marginTop: '0.5rem',
                padding: '0.8rem 1.25rem',
                fontSize: '0.95rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                background: selectedRole === 'doctor'
                  ? 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)'
                  : selectedRole === 'admin'
                  ? 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)'
                  : 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                borderColor: 'transparent'
              }}
            >
              {loading ? (
                <span>Authenticating...</span>
              ) : (
                <>
                  <span>{mode === 'login' ? `Sign In as ${selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)}` : 'Create MediSaarth Account'}</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            <div style={{ marginTop: '0.75rem', textAlign: 'center', fontSize: '0.85rem', color: '#64748b' }}>
              {mode === 'login' ? (
                <>
                  New to MediSaarth?{' '}
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('register')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#0d9488',
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: 0,
                      textDecoration: 'underline'
                    }}
                  >
                    Create a new account
                  </button>
                </>
              ) : (
                <>
                  Already registered with MediSaarth?{' '}
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('login')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#0d9488',
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: 0,
                      textDecoration: 'underline'
                    }}
                  >
                    Sign in here
                  </button>
                </>
              )}
            </div>
          </form>

          {/* Footer note */}
          <div style={{ marginTop: '1.75rem', textAlign: 'center', fontSize: '0.78rem', color: '#94a3b8' }}>
            Protected by 256-bit SSL encryption. All doctor certifications require clinical credential validation.
          </div>
        </div>
      </div>
    </div>
  );
}
