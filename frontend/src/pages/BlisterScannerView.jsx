import React, { useState } from 'react';
import { api } from '../services/api';
import {
  QrCode,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Pill,
  Sparkles,
  RefreshCw,
  Search
} from 'lucide-react';

const TEST_BARCODES = [
  {
    label: 'Augmentin 625 (Authentic Active Batch)',
    payload: '(01)08901030010014(17)280430(10)BT-001-01',
    gtin: '08901030010014',
    type: 'GS1 DataMatrix',
  },
  {
    label: 'Augmentin Recalled Batch Alert (Hazard)',
    payload: '(01)08901030010014(17)261015(10)AUG-RECALLED-99',
    gtin: '08901030010014',
    type: 'Recalled Batch',
  },
  {
    label: 'Dolo 650 Expired Strip (Hazard)',
    payload: '(01)08901030020013(17)260805(10)DOLO-EXP-001',
    gtin: '08901030020013',
    type: 'Expired Batch',
  },
  {
    label: 'Lipitor 20mg (Standard EAN-13 GTIN)',
    payload: '08901030040011',
    gtin: '08901030040011',
    type: 'EAN Barcode',
  },
];

export default function BlisterScannerView() {
  const [activeMode, setActiveMode] = useState('strip'); // 'strip' or 'rx'
  const [rawInput, setRawInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [stripResult, setStripResult] = useState(null);
  const [rxResult, setRxResult] = useState(null);
  const [error, setError] = useState(null);

  const handleLookupStrip = async (payloadToTest = null) => {
    const payload = payloadToTest || rawInput;
    if (!payload.trim()) return;

    setLoading(true);
    setError(null);
    setStripResult(null);
    try {
      const data = await api.scanner.lookupStrip({
        raw_payload: payload.trim(),
      });
      setStripResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRx = async () => {
    if (!rawInput.trim()) return;
    setLoading(true);
    setError(null);
    setRxResult(null);
    try {
      const data = await api.scanner.verifyRxPublic(rawInput.trim());
      setRxResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const testQuickSample = (sample) => {
    setRawInput(sample.payload);
    handleLookupStrip(sample.payload);
  };

  return (
    <div className="fade-in">
      <div style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <QrCode color="#0d9488" size={26} /> Medicine Strip GS1 & Prescription Verification Scanner
        </h2>
        <p style={{ fontSize: '0.88rem', color: '#64748b' }}>
          Inspect GS1 DataMatrix 2D barcodes on blister strips, verify authenticity, check real-time batch recalls and expiration, or validate cryptographic prescription seals.
        </p>
      </div>

      {/* Mode Selector Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
        <button
          className={`btn ${activeMode === 'strip' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => { setActiveMode('strip'); setStripResult(null); setRxResult(null); setError(null); }}
        >
          <Pill size={16} /> Blister Strip GS1 Scanner
        </button>
        <button
          className={`btn ${activeMode === 'rx' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => { setActiveMode('rx'); setStripResult(null); setRxResult(null); setError(null); }}
        >
          <ShieldCheck size={16} /> Certified Rx Public QR Verification
        </button>
      </div>

      {/* Main Scanner Card */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        {activeMode === 'strip' ? (
          <div>
            <h3 className="card-title">
              <QrCode size={18} color="#0d9488" /> GS1 DataMatrix / Barcode Reader
            </h3>
            <p className="card-subtitle">
              Scan from camera or enter raw GS1 DataMatrix string, Application Identifiers, or 14-digit GTIN.
            </p>

            {/* Quick Sample Selector */}
            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', marginBottom: '1.25rem' }}>
              <strong style={{ fontSize: '0.82rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.5rem' }}>
                <Sparkles size={14} color="#0d9488" /> 1-Click Verification Test Blister Strips:
              </strong>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {TEST_BARCODES.map((t, idx) => (
                  <button
                    key={idx}
                    className="btn btn-secondary btn-sm"
                    onClick={() => testQuickSample(t)}
                    style={{ fontSize: '0.78rem' }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Input field */}
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Scan or paste GS1 DataMatrix (e.g. (01)08901030010014(17)280430(10)BT-001-01) or GTIN..."
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
              />
              <button
                className="btn btn-primary"
                onClick={() => handleLookupStrip()}
                disabled={loading || !rawInput.trim()}
                style={{ padding: '0 1.5rem', whiteSpace: 'nowrap' }}
              >
                {loading ? <RefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Search size={16} />}
                Verify Strip
              </button>
            </div>
          </div>
        ) : (
          <div>
            <h3 className="card-title">
              <ShieldCheck size={18} color="#0d9488" /> Public Prescription Verification
            </h3>
            <p className="card-subtitle">
              Validate SHA-256 cryptographic seal embedded in the QR watermark of official MediSaarth certified prescriptions.
            </p>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Paste digital signature hash (SHA-256) or scan QR code on certified prescription PDF..."
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
              />
              <button
                className="btn btn-primary"
                onClick={handleVerifyRx}
                disabled={loading || !rawInput.trim()}
                style={{ padding: '0 1.5rem', whiteSpace: 'nowrap' }}
              >
                {loading ? <RefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <ShieldCheck size={16} />}
                Verify Authenticity
              </button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="alert-box alert-danger">
          <AlertTriangle size={20} />
          <div>{error}</div>
        </div>
      )}

      {/* Strip Scan Results */}
      {stripResult && (
        <div className="fade-in">
          <div
            className="card"
            style={{
              borderLeft:
                stripResult.safety_status === 'SAFE'
                  ? '6px solid #10b981'
                  : stripResult.safety_status === 'NEAR_EXPIRY'
                  ? '6px solid #f59e0b'
                  : '6px solid #ef4444',
            }}
          >
            {/* Status Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <span
                    className="badge"
                    style={{
                      background:
                        stripResult.safety_status === 'SAFE'
                          ? '#dcfce7'
                          : stripResult.safety_status === 'NEAR_EXPIRY'
                          ? '#fef3c7'
                          : '#fee2e2',
                      color:
                        stripResult.safety_status === 'SAFE'
                          ? '#15803d'
                          : stripResult.safety_status === 'NEAR_EXPIRY'
                          ? '#b45309'
                          : '#b91c1c',
                      fontSize: '0.85rem',
                      padding: '0.3rem 0.75rem',
                    }}
                  >
                    Status: {stripResult.safety_status}
                  </span>

                  {stripResult.is_genuine ? (
                    <span className="badge badge-generic">
                      <CheckCircle size={12} /> Genuine Registered Product
                    </span>
                  ) : (
                    <span className="badge badge-schedule">
                      <AlertTriangle size={12} /> Unregistered Barcode
                    </span>
                  )}
                </div>

                <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
                  {stripResult.medicine ? stripResult.medicine.brand_name : 'Unknown Product'}
                </h3>
                {stripResult.medicine && (
                  <p style={{ fontSize: '0.86rem', color: '#0d9488', fontWeight: 600 }}>
                    {stripResult.medicine.composition} • Mfr: {stripResult.medicine.manufacturer}
                  </p>
                )}
              </div>

              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>GTIN (Global Trade Item Number)</div>
                <code style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a' }}>
                  {stripResult.gtin || 'N/A'}
                </code>
              </div>
            </div>

            {/* Safety Alert Advisory */}
            <div
              className={`alert-box ${
                stripResult.safety_status === 'SAFE'
                  ? 'alert-success'
                  : stripResult.safety_status === 'NEAR_EXPIRY'
                  ? 'alert-warning'
                  : 'alert-danger'
              }`}
              style={{ marginBottom: '1.25rem' }}
            >
              {stripResult.safety_status === 'SAFE' ? (
                <CheckCircle size={22} style={{ flexShrink: 0 }} />
              ) : (
                <ShieldAlert size={22} style={{ flexShrink: 0 }} />
              )}
              <div style={{ fontSize: '0.88rem' }}>{stripResult.safety_message}</div>
            </div>

            {/* Batch & Expiry Grid */}
            <div className="grid-3" style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', fontWeight: 600 }}>
                  Batch Number:
                </span>
                <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>
                  {stripResult.batch_number || 'Not encoded'}
                </strong>
              </div>

              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', fontWeight: 600 }}>
                  Expiration Date:
                </span>
                <strong style={{ fontSize: '0.95rem', color: stripResult.is_expired ? '#dc2626' : '#0f172a' }}>
                  {stripResult.expiry_date || 'N/A'}
                  {stripResult.days_until_expiry !== null && (
                    <span style={{ fontSize: '0.75rem', marginLeft: '5px', color: '#64748b' }}>
                      ({stripResult.days_until_expiry > 0 ? `${stripResult.days_until_expiry} days left` : `Expired ${Math.abs(stripResult.days_until_expiry)} days ago`})
                    </span>
                  )}
                </strong>
              </div>

              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', fontWeight: 600 }}>
                  Recall Status:
                </span>
                <strong style={{ fontSize: '0.95rem', color: stripResult.is_recalled ? '#dc2626' : '#15803d' }}>
                  {stripResult.is_recalled ? `RECALLED (${stripResult.recall_reason})` : 'Clear (No Active Recall)'}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Prescription Public Verification Results */}
      {rxResult && (
        <div className="fade-in">
          <div className="card" style={{ borderLeft: rxResult.is_valid ? '6px solid #10b981' : '6px solid #ef4444' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              {rxResult.is_valid ? <ShieldCheck size={28} color="#059669" /> : <XCircle size={28} color="#dc2626" />}
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                {rxResult.is_valid ? 'Cryptographically Verified Prescription' : 'Verification Failed'}
              </h3>
            </div>

            <p style={{ fontSize: '0.88rem', color: '#475569', marginBottom: '1rem' }}>
              {rxResult.verification_message}
            </p>

            {rxResult.is_valid && (
              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem', fontSize: '0.85rem' }}>
                  <div><strong>Patient:</strong> {rxResult.patient_name}</div>
                  <div><strong>Doctor:</strong> {rxResult.doctor_name} (Reg: {rxResult.doctor_registration})</div>
                  <div><strong>Issued On:</strong> {new Date(rxResult.verified_at).toLocaleString()}</div>
                  <div><strong>Total Medicines:</strong> {rxResult.total_items} items</div>
                </div>

                <div style={{ marginTop: '0.75rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.75rem' }}>
                  <strong style={{ fontSize: '0.82rem', color: '#334155' }}>Approved Regimen:</strong>
                  <ul style={{ fontSize: '0.82rem', paddingLeft: '1.25rem', marginTop: '0.35rem', color: '#475569' }}>
                    {rxResult.items.map((it, idx) => (
                      <li key={idx}>
                        <strong>{it.medicine_name}</strong> - {it.dosage} ({it.frequency}) x {it.duration}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
