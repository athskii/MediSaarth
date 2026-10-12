import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  MapPin,
  Phone,
  Clock,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Building,
  Navigation,
  Sparkles,
  TrendingDown,
  X,
  Search,
  Filter,
  Check,
  Shield,
  Stethoscope,
  Share2
} from 'lucide-react';

export default function StoreAvailabilityModal({
  isOpen,
  onClose,
  medicine, // Can be an object { id, brand_name, composition, ... } or string name
  isDoctorView = false,
}) {
  const { user } = useAuth();
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCity, setSelectedCity] = useState('All');
  const [selectedType, setSelectedType] = useState('ALL'); // 'ALL' | 'JAN_AUSHADHI' | 'RETAIL'
  const [inStockOnly, setInStockOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [summaryData, setSummaryData] = useState(null);
  const [reservationModal, setReservationModal] = useState(null);
  const [reservedConfirmation, setReservedConfirmation] = useState(null);
  const [reserveLoading, setReserveLoading] = useState(false);
  const [patientPhone, setPatientPhone] = useState(user?.phone_number || '+91 98201 44521');

  const medicineId = medicine?.id || null;
  const medicineName = medicine?.brand_name || medicine?.medicine_name || (typeof medicine === 'string' ? medicine : 'Prescribed Formulation');
  const composition = medicine?.composition || medicine?.generic_name || 'Pharmacopoeial Active Salt';

  useEffect(() => {
    if (isOpen) {
      loadStores();
    }
  }, [isOpen, medicine, selectedCity, selectedType, inStockOnly]);

  const loadStores = async () => {
    setLoading(true);
    setError(null);
    try {
      let res;
      if (medicineId) {
        res = await api.stores.getAvailability(medicineId, {
          city: selectedCity,
          store_type: selectedType,
          in_stock_only: inStockOnly,
        });
      } else {
        res = await api.stores.searchStores({
          q: medicineName,
          city: selectedCity,
          store_type: selectedType,
          in_stock_only: inStockOnly,
        });
      }
      setStores(res.stores || []);
      setSummaryData(res);
    } catch (err) {
      console.error('Failed to load store availability:', err);
      setError(err.message || 'Unable to fetch store inventory.');
    } finally {
      setLoading(false);
    }
  };

  const handleReserve = async (store) => {
    setReserveLoading(true);
    try {
      const payload = {
        medicine_name: medicineName,
        quantity: 1,
        patient_name: user?.full_name || 'Patient',
        patient_phone: patientPhone,
        is_doctor_referral: isDoctorView,
        doctor_registration: isDoctorView ? 'MCI-2018-789456' : undefined,
      };
      const res = await api.stores.reserveStock(store.id, payload);
      setReservedConfirmation(res);
    } catch (err) {
      alert(`Reservation failed: ${err.message}`);
    } finally {
      setReserveLoading(false);
    }
  };

  if (!isOpen) return null;

  const filteredStores = stores.filter((s) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.locality.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q) ||
      s.pincode.includes(q)
    );
  });

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '920px',
          width: '95%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden',
          borderRadius: '16px'
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '1.25rem 1.75rem',
            background: isDoctorView
              ? 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)'
              : 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
            color: 'white',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
              <span
                style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem'
                }}
              >
                {isDoctorView ? <Stethoscope size={12} /> : <Building size={12} />}
                {isDoctorView ? 'Clinical Pharmacy Stock Verification' : 'Pharmacy & Kendra Availability'}
              </span>
              <span style={{ fontSize: '0.75rem', opacity: 0.9 }}>
                Real-Time CDSCO & PMBJP Network Inventory
              </span>
            </div>
            <h3 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>
              Where is {medicineName} Available?
            </h3>
            <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.84rem', opacity: 0.9 }}>
              Active Salt: <strong>{composition}</strong>
            </p>
          </div>

          <button
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.15)',
              border: 'none',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              cursor: 'pointer',
              transition: 'background 0.2s',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Filter Controls Bar */}
        <div
          style={{
            padding: '1rem 1.5rem',
            background: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            {/* Store Type Filters */}
            <div style={{ display: 'flex', background: '#e2e8f0', padding: '3px', borderRadius: '8px', gap: '3px' }}>
              {[
                { id: 'ALL', label: 'All Pharmacies' },
                { id: 'JAN_AUSHADHI', label: '⭐ Jan Aushadhi (PMBJP)', badge: '75% OFF' },
                { id: 'RETAIL', label: 'Retail Stores (Apollo / MedPlus)' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedType(tab.id)}
                  style={{
                    padding: '0.4rem 0.85rem',
                    borderRadius: '6px',
                    border: 'none',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: selectedType === tab.id ? '#ffffff' : 'transparent',
                    color: selectedType === tab.id ? '#0f172a' : '#64748b',
                    boxShadow: selectedType === tab.id ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}
                >
                  {tab.label}
                  {tab.badge && (
                    <span style={{ fontSize: '0.65rem', background: '#dcfce7', color: '#166534', padding: '1px 5px', borderRadius: '9999px' }}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* City Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>City:</span>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: '#0f172a',
                  background: '#ffffff',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="All">All Cities</option>
                <option value="Mumbai">Mumbai (MMR)</option>
                <option value="Pune">Pune</option>
                <option value="Delhi">Delhi NCR</option>
                <option value="Bengaluru">Bengaluru</option>
              </select>

              {/* In-stock toggle */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', color: '#334155', fontWeight: 600, cursor: 'pointer', marginLeft: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  style={{ accentColor: '#0d9488', cursor: 'pointer' }}
                />
                In-Stock Only
              </label>
            </div>
          </div>

          {/* Quick Locality / Pincode Search */}
          <div style={{ position: 'relative' }}>
            <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Search by area, locality (e.g. Dadar, Bandra, Connaught Place, Kothrud) or 6-digit Pincode..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem 0.5rem 2.25rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                outline: 'none',
                background: '#ffffff',
              }}
            />
          </div>

          {/* Network Summary Bar */}
          {summaryData && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', color: '#475569', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                Showing <strong>{filteredStores.length}</strong> verified pharmacies •{' '}
                <span style={{ color: '#059669', fontWeight: 700 }}>
                  {summaryData.in_stock_stores_count} with active stock
                </span>{' '}
                ({summaryData.jan_aushadhi_kendras_in_stock} PMBJP Jan Aushadhi Kendras)
              </div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <span style={{ background: '#f0fdf4', color: '#166534', padding: '2px 8px', borderRadius: '4px', border: '1px solid #bbf7d0', fontWeight: 600 }}>
                  ✓ In Stock
                </span>
                <span style={{ background: '#fefce8', color: '#854d0e', padding: '2px 8px', borderRadius: '4px', border: '1px solid #fef08a', fontWeight: 600 }}>
                  ⚠ Limited Units
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Store Cards List (Scrollable) */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem 1.5rem', background: '#ffffff' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center' }}>
              <div className="spinner" style={{ margin: '0 auto 1rem', width: '36px', height: '36px', border: '3px solid #ccfbf1', borderTopColor: '#0d9488', borderRadius: '50%' }} />
              <p style={{ fontSize: '0.9rem', color: '#0f766e', fontWeight: 600 }}>
                Querying live dispensary inventory & Kendra logistics...
              </p>
            </div>
          ) : error ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#dc2626' }}>
              <AlertTriangle size={32} style={{ margin: '0 auto 0.5rem' }} />
              <p>{error}</p>
              <button className="btn btn-secondary btn-sm" onClick={loadStores}>Try Again</button>
            </div>
          ) : filteredStores.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              <Building size={42} color="#cbd5e1" style={{ margin: '0 auto 0.75rem' }} />
              <h4 style={{ fontSize: '1.05rem', color: '#0f172a', marginBottom: '0.35rem' }}>No matching pharmacies found</h4>
              <p style={{ fontSize: '0.85rem', maxWidth: '420px', margin: '0 auto 1rem' }}>
                Try clearing the locality filter, selecting "All Cities", or unchecking "In-Stock Only".
              </p>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCity('All');
                  setSelectedType('ALL');
                  setInStockOnly(false);
                }}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {filteredStores.map((store) => {
                const inv = store.inventory || {};
                const isJan = store.is_jan_aushadhi;
                const isInStock = inv.stock_status === 'IN_STOCK';
                const isLimited = inv.stock_status === 'LIMITED_STOCK';
                const isOut = inv.stock_status === 'OUT_OF_STOCK';

                const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${store.name}, ${store.address}`)}`;

                return (
                  <div
                    key={store.id}
                    style={{
                      border: isJan ? '1.5px solid #14b8a6' : '1px solid #e2e8f0',
                      borderRadius: '12px',
                      padding: '1.15rem 1.25rem',
                      background: isJan ? '#fafdfd' : '#ffffff',
                      boxShadow: '0 2px 5px rgba(0,0,0,0.03)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.75rem',
                      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                    }}
                  >
                    {/* Store Title & Badges */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                            {store.name}
                          </h4>
                          {isJan ? (
                            <span
                              style={{
                                background: '#f0fdfa',
                                border: '1px solid #99f6e4',
                                color: '#0f766e',
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                padding: '2px 8px',
                                borderRadius: '9999px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px'
                              }}
                            >
                              <Shield size={11} color="#0d9488" /> PMBJP JAN AUSHADHI KENDRA
                            </span>
                          ) : (
                            <span
                              style={{
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                                color: '#1d4ed8',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '9999px'
                              }}
                            >
                              LICENSED RETAIL PHARMACY
                            </span>
                          )}

                          {store.is_24x7 && (
                            <span style={{ background: '#fef3c7', color: '#92400e', fontSize: '0.68rem', fontWeight: 700, padding: '2px 6px', borderRadius: '4px' }}>
                              24x7 OPEN
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.8rem', color: '#64748b', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <MapPin size={13} color="#0d9488" /> {store.locality}, {store.city} ({store.pincode})
                          </span>
                          <span>•</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontWeight: 700, color: '#0d9488' }}>
                            <Navigation size={12} /> {store.distance_km} km away
                          </span>
                          <span>•</span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Clock size={12} /> {store.timings}
                          </span>
                        </div>
                      </div>

                      {/* Stock Status Pill */}
                      <div>
                        {isInStock && (
                          <div
                            style={{
                              background: '#f0fdf4',
                              border: '1px solid #bbf7d0',
                              color: '#166534',
                              padding: '0.35rem 0.75rem',
                              borderRadius: '8px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <CheckCircle size={14} color="#16a34a" /> In Stock ({inv.stock_quantity} units)
                          </div>
                        )}
                        {isLimited && (
                          <div
                            style={{
                              background: '#fefce8',
                              border: '1px solid #fef08a',
                              color: '#854d0e',
                              padding: '0.35rem 0.75rem',
                              borderRadius: '8px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <AlertTriangle size={14} color="#ca8a04" /> Limited Stock ({inv.stock_quantity} left)
                          </div>
                        )}
                        {isOut && (
                          <div
                            style={{
                              background: '#fef2f2',
                              border: '1px solid #fecaca',
                              color: '#991b1b',
                              padding: '0.35rem 0.75rem',
                              borderRadius: '8px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <XCircle size={14} color="#dc2626" /> Currently Out of Stock
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Stock Pricing & Formulation Comparison Banner */}
                    <div
                      style={{
                        background: isJan ? '#f0fdfa' : '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        padding: '0.75rem 1rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem'
                      }}
                    >
                      <div>
                        {isJan ? (
                          <div>
                            <div style={{ fontSize: '0.72rem', color: '#0f766e', fontWeight: 800, textTransform: 'uppercase' }}>
                              ⭐ Subsidized Jan Aushadhi Generic Formulation:
                            </div>
                            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a' }}>
                              {inv.generic_name}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#475569' }}>
                              Identical salt & potency • Batch: <code>{inv.batch_number}</code>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                              Branded Stock Formulation:
                            </div>
                            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a' }}>
                              {inv.branded_name || medicineName}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>
                              Generic alternatives also stocked in retail aisle
                            </div>
                          </div>
                        )}
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                          Price At This Store:
                        </div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 800, color: isJan ? '#059669' : '#0f172a' }}>
                          ₹{(inv.store_selling_price || inv.generic_price || 30).toFixed(2)}
                          {isJan && inv.savings_percentage && (
                            <span style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: 700, marginLeft: '6px' }}>
                              (Save {inv.savings_percentage}%)
                            </span>
                          )}
                        </div>
                        {isJan && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b', textDecoration: 'line-through' }}>
                            Branded MRP ₹{(inv.branded_price || 120).toFixed(2)}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Address & Actions */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.25rem' }}>
                      <div style={{ fontSize: '0.78rem', color: '#475569', flex: 1, minWidth: '240px' }}>
                        <strong>Full Address:</strong> {store.address}
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {/* Call store */}
                        <a
                          href={`tel:${store.phone.replace(/[^0-9+]/g, '')}`}
                          className="btn btn-secondary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', textDecoration: 'none' }}
                        >
                          <Phone size={13} /> {store.phone}
                        </a>

                        {/* Directions */}
                        <a
                          href={gmapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', textDecoration: 'none' }}
                        >
                          <Navigation size={13} color="#0d9488" /> Directions
                        </a>

                        {/* Reserve Stock */}
                        {!isOut && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              setReservationModal(store);
                              setReservedConfirmation(null);
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              background: isDoctorView
                                ? 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)'
                                : 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)'
                            }}
                          >
                            <Check size={14} />
                            {isDoctorView ? 'Refer Patient to Store' : 'Reserve at Store'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: '1rem 1.5rem',
            background: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.8rem',
            color: '#64748b',
          }}
        >
          <div>
            🏛️ PMBJP Jan Aushadhi Kendras operate under Ministry of Chemicals & Fertilizers, Government of India.
          </div>
          <button className="btn btn-secondary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>

      {/* Reservation Dialog Modal */}
      {reservationModal && (
        <div
          className="modal-overlay"
          onClick={() => setReservationModal(null)}
          style={{ zIndex: 1200, background: 'rgba(0, 0, 0, 0.7)' }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '520px', padding: '1.75rem', borderRadius: '16px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                {isDoctorView ? 'Clinical Pharmacy Stock Reservation' : 'Reserve Medication at Store'}
              </h3>
              <button
                onClick={() => setReservationModal(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            {reservedConfirmation ? (
              <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                <div
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    background: '#f0fdf4',
                    border: '2px solid #bbf7d0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1rem',
                  }}
                >
                  <CheckCircle size={32} color="#16a34a" />
                </div>
                <h4 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#166534', marginBottom: '0.35rem' }}>
                  Reservation Confirmed!
                </h4>
                <p style={{ fontSize: '0.88rem', color: '#475569', marginBottom: '1rem' }}>
                  A 24-hour stock hold has been placed at <strong>{reservedConfirmation.store_name}</strong>.
                </p>

                <div
                  style={{
                    background: '#f8fafc',
                    border: '1.5px dashed #0d9488',
                    borderRadius: '10px',
                    padding: '1rem',
                    marginBottom: '1.25rem',
                  }}
                >
                  <span style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>
                    Show this pickup reservation code:
                  </span>
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0f766e', letterSpacing: '2px', margin: '0.35rem 0' }}>
                    {reservedConfirmation.reservation_code}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    {reservedConfirmation.hold_validity}
                  </div>
                </div>

                <div style={{ fontSize: '0.82rem', color: '#475569', textAlign: 'left', background: '#f0fdfa', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.25rem' }}>
                  📍 <strong>Store Address:</strong> {reservedConfirmation.store_address}<br />
                  📞 <strong>Store Phone:</strong> {reservedConfirmation.store_phone}
                </div>

                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setReservationModal(null);
                    setReservedConfirmation(null);
                  }}
                  style={{ width: '100%' }}
                >
                  Done
                </button>
              </div>
            ) : (
              <div>
                <p style={{ fontSize: '0.88rem', color: '#475569', marginBottom: '1rem' }}>
                  Reserve <strong>{medicineName}</strong> at <strong>{reservationModal.name}</strong> for 24 hours with zero advance payment.
                </p>

                <div style={{ background: '#f8fafc', padding: '0.85rem', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.8rem', color: '#334155' }}>
                    <strong>Store:</strong> {reservationModal.name} ({reservationModal.distance_km} km away)<br />
                    <strong>Locality:</strong> {reservationModal.address}<br />
                    <strong>Estimated Store Price:</strong> ₹{(reservationModal.inventory?.store_selling_price || 30).toFixed(2)}
                  </div>
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                    SMS & Call Notification Number:
                  </label>
                  <input
                    type="tel"
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.9rem',
                      outline: 'none',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setReservationModal(null)}
                    style={{ flex: 1 }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={reserveLoading}
                    onClick={() => handleReserve(reservationModal)}
                    style={{ flex: 2 }}
                  >
                    {reserveLoading ? 'Securing Hold...' : 'Confirm 24-Hour Hold'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
