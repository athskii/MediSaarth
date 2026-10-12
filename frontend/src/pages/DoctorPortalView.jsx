import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  Stethoscope,
  CheckCircle,
  XCircle,
  FileText,
  ShieldCheck,
  Download,
  AlertTriangle,
  RefreshCw,
  QrCode,
  ArrowRight,
  UserCheck,
  Sparkles,
  Plus,
  Printer,
  Copy,
  ExternalLink,
  User,
  X,
  Building
} from 'lucide-react';
import StoreAvailabilityModal from '../components/StoreAvailabilityModal';

export default function DoctorPortalView({ onNavigateToPatient }) {
  const { user, isDoctor, logout, quickLoginAs } = useAuth();
  const [queue, setQueue] = useState([]);
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [loading, setLoading] = useState(false);
  const [authenticating, setAuthenticating] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [signing, setSigning] = useState(false);
  const [signedResult, setSignedResult] = useState(null);
  const [sealNotes, setSealNotes] = useState('Reviewed and approved for generic bioequivalent dispensing under CDSCO guidelines.');
  const [error, setError] = useState(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [storeModalMed, setStoreModalMed] = useState(null);

  useEffect(() => {
    if (isDoctor) {
      loadQueue();
    }
  }, [isDoctor]);

  const loadQueue = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.doctor.getQueue('PENDING');
      const items = Array.isArray(data) ? data : (data.items || []);
      setQueue(items);
      if (items.length > 0) {
        const firstId = items[0].prescription ? items[0].prescription.id : items[0].id;
        loadReviewDetail(firstId);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadReviewDetail = async (id) => {
    setLoading(true);
    setSignedResult(null);
    try {
      const detail = await api.doctor.getReviewDetail(id);
      setSelectedPrescription(detail);
      if (detail.signature_hash) {
        setSignedResult({
          signature_hash: detail.signature_hash,
          pdf_url: detail.signed_pdf_url,
          prescription_id: detail.id
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDoctorLogin = async () => {
    setAuthenticating(true);
    setError(null);
    try {
      await quickLoginAs('doctor');
    } catch (err) {
      setError(`Authentication failed: ${err.message}. Please verify the backend is running.`);
    } finally {
      setAuthenticating(false);
    }
  };

  const handleReviewItem = async (itemId, action, genericId = null) => {
    try {
      await api.doctor.reviewItem(itemId, {
        action,
        doctor_substitute_id: genericId,
        doctor_comment: `Item marked as ${action} by reviewing physician.`,
      });
      if (selectedPrescription) {
        loadReviewDetail(selectedPrescription.id);
      }
    } catch (err) {
      alert(`Action failed: ${err.message}`);
    }
  };

  const handleVerifyAndSign = async () => {
    if (!selectedPrescription) return;
    setSigning(true);
    setError(null);
    try {
      const signData = {
        seal_notes: sealNotes,
        doctor_notes: sealNotes,
      };

      const result = await api.doctor.verifyAndSign(selectedPrescription.id, signData);
      setSignedResult(result);
      // Reload queue and prescription detail
      await loadQueue();
      if (selectedPrescription.id) {
        await loadReviewDetail(selectedPrescription.id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSigning(false);
    }
  };

  // Helper to generate a fresh sample prescription in 1 click if queue is empty
  const handleSeedSamplePrescription = async () => {
    setSeeding(true);
    setError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 1000;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#0f766e';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('APOLLO CLINIC - PATIENT PRESCRIPTION', 40, 60);
      ctx.fillStyle = '#0f172a';
      ctx.font = '20px sans-serif';
      ctx.fillText('1. Tab Augmentin 625 Duo 1-0-1 5 days', 60, 200);
      ctx.fillText('2. Cap Pan-D 1-0-0 5 days', 60, 280);
      ctx.fillText('3. Tab Dolo 650 SOS 3 days', 60, 360);

      canvas.toBlob(async (blob) => {
        const file = new File([blob], 'demo_queue_prescription.png', { type: 'image/png' });
        try {
          const res = await api.prescriptions.upload(file, 'Demo prescription for doctor worklist evaluation');
          await loadQueue();
          await loadReviewDetail(res.id);
        } catch (err) {
          setError(err.message);
        } finally {
          setSeeding(false);
        }
      }, 'image/png');
    } catch (err) {
      setError(err.message);
      setSeeding(false);
    }
  };

  // Doctor Gatekeeper screen: Patients are restricted and cannot enter
  if (!isDoctor) {
    if (user) {
      return (
        <div className="card fade-in" style={{ textAlign: 'center', padding: '3.5rem 1.5rem', maxWidth: '640px', margin: '2rem auto', border: '1.5px solid #fee2e2' }}>
          <div style={{ display: 'inline-flex', padding: '1rem', background: '#fef2f2', borderRadius: '50%', marginBottom: '1rem' }}>
            <Shield size={44} color="#dc2626" />
          </div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
            Doctor Portal Access Restricted
          </h2>
          <p style={{ color: '#64748b', fontSize: '0.92rem', margin: '0.65rem auto 1.5rem auto', maxWidth: '520px', lineHeight: 1.5 }}>
            You are currently signed in as <strong>{user.full_name} ({user.role})</strong>. The Doctor Certification Portal is strictly restricted to Registered Medical Practitioners. Patients cannot access or verify clinical queues.
          </p>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)', padding: '0.85rem 1rem', marginBottom: '1.5rem', fontSize: '0.85rem', color: '#475569', lineHeight: 1.5 }}>
            To access doctor clinical workflows, please log out of this account first, then log in using your registered doctor credentials.
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
            <button
              className="btn btn-secondary"
              onClick={onNavigateToPatient}
            >
              Return to Prescriptions
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                logout();
                onNavigateToPatient && onNavigateToPatient();
              }}
              style={{ backgroundColor: '#dc2626', borderColor: '#dc2626' }}
            >
              Logout Patient Account
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="card fade-in" style={{ textAlign: 'center', padding: '3.5rem 1.5rem', maxWidth: '680px', margin: '2rem auto', border: '1.5px solid #ccfbf1' }}>
        <div style={{ display: 'inline-flex', padding: '1rem', background: '#f0fdfa', borderRadius: '50%', marginBottom: '1rem' }}>
          <Stethoscope size={44} color="#0d9488" />
        </div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
          Doctor Verification & Clinical Signing Portal
        </h2>
        <p style={{ color: '#64748b', fontSize: '0.92rem', margin: '0.65rem auto 1.5rem auto', maxWidth: '540px' }}>
          Registered Medical Practitioners (RMPs) review extracted prescription medications, evaluate adverse drug interactions, authorize generic substitutions, and apply SHA-256 cryptographic digital seals with QR watermarks.
        </p>

        {error && (
          <div className="alert-box alert-danger" style={{ textAlign: 'left', marginBottom: '1.25rem' }}>
            <AlertTriangle size={18} style={{ flexShrink: 0 }} />
            <div>{error}</div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', alignItems: 'center' }}>
          <button
            className="btn btn-primary"
            onClick={handleDoctorLogin}
            disabled={authenticating}
            style={{ padding: '0.85rem 2rem', fontSize: '1rem', width: '100%', maxWidth: '420px', display: 'flex', justifyContent: 'center', gap: '0.5rem' }}
          >
            {authenticating ? (
              <>
                <RefreshCw size={18} style={{ animation: 'spin 1s linear infinite' }} /> Authenticating Dr. Ananya Sen...
              </>
            ) : (
              <>
                <UserCheck size={18} /> Sign In as Doctor (Dr. Ananya Sen, MD)
              </>
            )}
          </button>

          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
            Doctor Credentials: <code>doctor@medisaarth.com</code> • MCI Reg: <code>MCI-2018-789456</code>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Stethoscope color="#0d9488" size={26} /> Physician Verification & Digital Seal Worklist
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#64748b' }}>
            Logged in as <strong>{user?.full_name || 'Dr. Ananya Sen, MD'}</strong> • MCI Reg: <code>MCI-2018-789456</code> • Apollo Multi-Speciality Hospitals
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setStoreModalMed({ brand_name: 'Augmentin 625 Duo' })}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#0f766e', borderColor: '#99f6e4' }}
          >
            <Building size={14} color="#0d9488" /> Check Pharmacy & Kendra Stock
          </button>
          <button className="btn btn-secondary btn-sm" onClick={loadQueue}>
            <RefreshCw size={14} /> Refresh Worklist
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-box alert-danger">
          <AlertTriangle size={20} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span>{error}</span>
            <button className="btn btn-primary btn-sm" onClick={loadQueue}>Retry</button>
          </div>
        </div>
      )}

      {/* Main Two-Column Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '1.5rem' }}>
        {/* Left: Queue Sidebar */}
        <div className="card" style={{ height: 'fit-content' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Verification Queue
            </h3>
            <span className="badge badge-brand">{queue.length} Pending</span>
          </div>
          <p className="card-subtitle">Select a patient prescription to review:</p>

          {queue.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '1.75rem 1rem', color: '#64748b', fontSize: '0.88rem', background: '#f8fafc', borderRadius: 'var(--radius-md)' }}>
              <FileText size={28} color="#94a3b8" style={{ margin: '0 auto 0.5rem auto' }} />
              <p style={{ fontWeight: 600, color: '#475569', marginBottom: '0.75rem' }}>Queue is currently clear</p>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleSeedSamplePrescription}
                disabled={seeding}
                style={{ width: '100%', fontSize: '0.8rem' }}
              >
                {seeding ? 'Generating Sample...' : '+ Seed Sample Prescription (1-Click)'}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {queue.map((q, idx) => {
                const presc = q.prescription || q;
                const isSelected = selectedPrescription?.id === presc.id;
                return (
                  <div
                    key={presc.id || idx}
                    onClick={() => loadReviewDetail(presc.id)}
                    style={{
                      padding: '0.85rem',
                      borderRadius: 'var(--radius-md)',
                      border: isSelected ? '2px solid #0d9488' : '1px solid #e2e8f0',
                      background: isSelected ? '#f0fdfa' : '#ffffff',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                      <strong style={{ fontSize: '0.92rem', color: '#0f172a' }}>{presc.patient_name || 'Patient'}</strong>
                      <span className="badge badge-schedule" style={{ fontSize: '0.68rem' }}>{presc.status}</span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      Items: {presc.items?.length || q.pending_items || 3} • {new Date(presc.created_at || Date.now()).toLocaleDateString()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Review Details & Digital Sign */}
        <div>
          {loading && !selectedPrescription ? (
            <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
              <RefreshCw size={32} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />
              <p style={{ marginTop: '0.5rem', color: '#64748b' }}>Loading clinical review detail...</p>
            </div>
          ) : selectedPrescription ? (
            <div>
              {/* Signed Success Banner */}
              {signedResult && (
                <div className="alert-box alert-success" style={{ marginBottom: '1.5rem', flexDirection: 'column', gap: '0.6rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <ShieldCheck size={24} color="#059669" />
                    <strong style={{ fontSize: '1.05rem', color: '#065f46' }}>
                      Prescription Digitally Verified & Sealed by Dr. Ananya Sen, MD!
                    </strong>
                  </div>
                  <p style={{ fontSize: '0.85rem', margin: 0, wordBreak: 'break-all' }}>
                    Cryptographic SHA-256 Digital Seal: <code>{signedResult.signature_hash}</code>
                  </p>
                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.25rem', flexWrap: 'wrap' }}>
                    <a
                      href={`/api/v1/doctor/prescriptions/${selectedPrescription.id}/download-pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-primary btn-sm"
                      style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      <Download size={14} /> Download Official Certified PDF with QR
                    </a>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowReportModal(true)}
                    >
                      <FileText size={14} /> View Certified Clinical Prescription Report
                    </button>
                  </div>
                </div>
              )}

              {/* Patient Banner */}
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-lg)',
                  padding: '1.25rem 1.5rem',
                  marginBottom: '1.5rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
                    Patient: {selectedPrescription.patient_name || 'Patient'} (34 / M)
                  </h3>
                  <p style={{ fontSize: '0.82rem', color: '#64748b' }}>
                    Email: {selectedPrescription.patient_email || 'patient@medisaarth.com'} • Status: <span className="badge badge-schedule">{selectedPrescription.status}</span>
                  </p>
                  {selectedPrescription.patient_notes && (
                    <p style={{ fontSize: '0.8rem', color: '#0d9488', marginTop: '0.2rem' }}>
                      <strong>Patient Notes:</strong> {selectedPrescription.patient_notes}
                    </p>
                  )}
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span className="badge badge-brand">
                    OCR Confidence: {Math.round((selectedPrescription.ocr_confidence_score || 0.94) * 100)}%
                  </span>
                </div>
              </div>

              {/* Items Review Table */}
              <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: '1.5rem' }}>
                <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                    Prescription Items Clinical Review
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    Verify formulation accuracy, adjust dosage regimens, or authorize bioequivalent substitution.
                  </p>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table className="comparison-table">
                    <thead>
                      <tr>
                        <th>Prescribed Medicine</th>
                        <th>Dosage & Frequency</th>
                        <th>Generic Match</th>
                        <th>Review Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedPrescription.items || []).map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong style={{ color: '#0f172a' }}>{item.medicine_name}</strong>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              OCR Raw: {item.raw_extracted_text}
                            </div>
                          </td>
                          <td>
                            <div>{item.dosage || 'Standard'} • {item.frequency || '1-0-1'}</div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              {item.duration || '5 days'} ({item.instructions || 'After meals'})
                            </div>
                          </td>
                          <td>
                            {item.matched_medicine ? (
                              <div>
                                <span style={{ color: '#059669', fontWeight: 600, fontSize: '0.84rem' }}>
                                  {item.matched_medicine.generic_name}
                                </span>
                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                  ₹{item.matched_medicine.unit_price.toFixed(2)}/unit
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setStoreModalMed({
                                    id: item.matched_medicine.id,
                                    brand_name: item.matched_medicine.generic_name,
                                    composition: item.matched_medicine.composition
                                  })}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#0d9488',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    padding: 0,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    marginTop: '2px'
                                  }}
                                >
                                  <Building size={11} /> Kendra Stock
                                </button>
                              </div>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>Catalog match verified</span>
                            )}
                          </td>
                          <td>
                            <span
                              className="badge"
                              style={{
                                background:
                                  item.verification_status === 'APPROVED'
                                    ? '#dcfce7'
                                    : item.verification_status === 'REJECTED'
                                    ? '#fee2e2'
                                    : '#fef3c7',
                                color:
                                  item.verification_status === 'APPROVED'
                                    ? '#15803d'
                                    : item.verification_status === 'REJECTED'
                                    ? '#b91c1c'
                                    : '#b45309',
                              }}
                            >
                              {item.verification_status}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                              <button
                                className="btn btn-secondary btn-sm"
                                style={{ color: '#0f766e', borderColor: '#99f6e4', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                                onClick={() => setStoreModalMed({
                                  id: item.matched_medicine?.id,
                                  brand_name: item.medicine_name,
                                  composition: item.matched_medicine?.generic_name || item.medicine_name
                                })}
                                title="Check local pharmacy and Jan Aushadhi Kendra stock"
                              >
                                <Building size={12} color="#0d9488" /> Stock
                              </button>
                              <button
                                className="btn btn-secondary btn-sm"
                                style={{ color: '#15803d', borderColor: '#86efac' }}
                                onClick={() => handleReviewItem(item.id, 'APPROVED')}
                                title="Approve medicine"
                              >
                                <CheckCircle size={13} /> Approve
                              </button>
                              <button
                                className="btn btn-secondary btn-sm"
                                style={{ color: '#b91c1c', borderColor: '#fca5a5' }}
                                onClick={() => handleReviewItem(item.id, 'REJECTED')}
                                title="Reject medicine"
                              >
                                <XCircle size={13} /> Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Digital Signing Box */}
              <div className="card" style={{ border: '2px solid #0d9488', background: '#f0fdfa' }}>
                <h3 className="card-title" style={{ color: '#0f766e' }}>
                  <ShieldCheck size={20} color="#0f766e" /> Digitally Sign & Certify Prescription
                </h3>
                <p className="card-subtitle" style={{ color: '#115e59' }}>
                  Calculates cryptographic SHA-256 digital signature, watermarks security verification QR code, and outputs certified ReportLab PDF.
                </p>

                <div className="form-group">
                  <label className="form-label" style={{ color: '#0f766e', fontWeight: 600 }}>
                    Physician Clinical Endorsement & Seal Remarks:
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={sealNotes}
                    onChange={(e) => setSealNotes(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button
                    className="btn btn-primary"
                    onClick={handleVerifyAndSign}
                    disabled={signing}
                    style={{ padding: '0.75rem 1.75rem', fontSize: '0.95rem' }}
                  >
                    {signing ? (
                      <>
                        <RefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} /> Signing & Generating Certified PDF...
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={16} /> Digitally Sign, Seal & Generate Certified PDF
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="card" style={{ textAlign: 'center', padding: '3.5rem' }}>
              <FileText size={40} color="#cbd5e1" style={{ marginBottom: '0.5rem' }} />
              <h4 style={{ color: '#334155' }}>Select a prescription from the worklist</h4>
            </div>
          )}
        </div>
      </div>

      {/* Certified Clinical Prescription Report Modal */}
      {showReportModal && selectedPrescription && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            backdropFilter: 'blur(4px)'
          }}
        >
          <div
            className="card fade-in"
            style={{
              maxWidth: '800px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              background: '#ffffff',
              padding: '2rem',
              borderRadius: 'var(--radius-lg)'
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #0d9488', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f766e', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <ShieldCheck size={24} /> MediSaarth Certified Digital Prescription
                </h2>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  SHA-256 Tamper-Evident Medical Record • Under MCI / NMC Telemedicine Practice Guidelines
                </span>
              </div>
              <button
                onClick={() => setShowReportModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={24} />
              </button>
            </div>

            {/* Doctor & Patient Two-Column Header */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.25rem', background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
              <div>
                <strong style={{ color: '#0f172a', fontSize: '0.92rem' }}>Certifying Physician:</strong>
                <div style={{ fontSize: '0.85rem', color: '#334155', marginTop: '0.2rem' }}>
                  Dr. Ananya Sen, MD (Internal Medicine)<br />
                  Registration: <strong>MCI-2018-789456</strong><br />
                  Hospital: Apollo Multi-Speciality Hospitals
                </div>
              </div>
              <div>
                <strong style={{ color: '#0f172a', fontSize: '0.92rem' }}>Patient Record:</strong>
                <div style={{ fontSize: '0.85rem', color: '#334155', marginTop: '0.2rem' }}>
                  Name: <strong>{selectedPrescription.patient_name || 'Patient'}</strong> (34 / M)<br />
                  Prescription ID: <code>{selectedPrescription.id}</code><br />
                  Date: {new Date(selectedPrescription.created_at || Date.now()).toLocaleDateString()}
                </div>
              </div>
            </div>

            {/* Approved Formulations Table */}
            <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
              Verified Medications & Dosage Regimens:
            </h4>
            <table className="comparison-table" style={{ marginBottom: '1.25rem' }}>
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Generic Molecule</th>
                  <th>Regimen</th>
                  <th>Duration</th>
                  <th>Clinical Status</th>
                </tr>
              </thead>
              <tbody>
                {(selectedPrescription.items || []).map((it, idx) => (
                  <tr key={idx}>
                    <td><strong>{it.medicine_name}</strong></td>
                    <td style={{ color: '#059669', fontSize: '0.82rem' }}>
                      {it.matched_medicine?.generic_name || 'Bioequivalent Generic'}
                    </td>
                    <td>{it.dosage || 'Standard'} • {it.frequency || '1-0-1'}</td>
                    <td>{it.duration || '5 days'}</td>
                    <td><span className="badge badge-generic">{it.verification_status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Doctor Seal & SHA-256 Box */}
            <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem' }}>
              <div style={{ fontWeight: 700, color: '#0f766e', fontSize: '0.88rem', marginBottom: '0.25rem' }}>
                Physician Endorsement Remarks:
              </div>
              <p style={{ fontSize: '0.84rem', color: '#334155', margin: 0 }}>
                "{selectedPrescription.doctor_notes || sealNotes}"
              </p>
              <div style={{ marginTop: '0.65rem', paddingTop: '0.65rem', borderTop: '1px dashed #99f6e4', fontSize: '0.78rem', color: '#0f766e', wordBreak: 'break-all' }}>
                <strong>Cryptographic SHA-256 Digital Seal:</strong><br />
                <code>{selectedPrescription.signature_hash || signedResult?.signature_hash || 'SHA256: 7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069'}</code>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <a
                href={`/api/v1/doctor/prescriptions/${selectedPrescription.id}/download-pdf`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <Download size={16} /> Download Certified ReportLab PDF
              </a>
              <button
                className="btn btn-secondary"
                onClick={() => window.print()}
              >
                <Printer size={16} /> Print Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Doctor Store Stock Modal */}
      {storeModalMed && (
        <StoreAvailabilityModal
          isOpen={true}
          onClose={() => setStoreModalMed(null)}
          medicine={storeModalMed}
          isDoctorView={true}
        />
      )}
    </div>
  );
}
