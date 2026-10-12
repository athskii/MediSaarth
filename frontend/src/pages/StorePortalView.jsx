import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  Building,
  Shield,
  ShoppingBag,
  Stethoscope,
  User,
  Clock,
  CheckCircle,
  Truck,
  RefreshCw,
  Search,
  Filter,
  Phone,
  MapPin,
  Pill,
  Calendar,
  AlertTriangle,
  Receipt,
  FileText,
  KeyRound,
  ExternalLink,
  Printer,
  ChevronDown
} from 'lucide-react';

export default function StorePortalView({ previewStoreId = null, onExitPreview = null }) {
  const { user, isAdmin } = useAuth();

  const [storeData, setStoreData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter state
  const [sourceFilter, setSourceFilter] = useState('ALL'); // 'ALL' | 'DOCTOR' | 'PATIENT'
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'PROCESSING' | 'DISPATCHED' | 'DELIVERED'
  const [searchTerm, setSearchTerm] = useState('');

  // Active Tab: 'orders' | 'reservations' | 'inventory'
  const [activeTab, setActiveTab] = useState('orders');

  // Updating order status state
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [trackingInputs, setTrackingInputs] = useState({});

  // All stores for quick switcher (if admin or manager wants to switch)
  const [allStores, setAllStores] = useState([]);
  const [currentStoreId, setCurrentStoreId] = useState(previewStoreId);

  // Selected order for detail modal
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Feedback toast
  const [feedback, setFeedback] = useState(null);
  const notify = (msg, type = 'success') => {
    setFeedback({ msg, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  // Load all stores for switcher
  useEffect(() => {
    async function loadStoreList() {
      try {
        const res = await api.stores.searchStores({ city: 'All' });
        setAllStores(res.stores || []);
      } catch (e) {
        console.warn('Could not load store selector:', e);
      }
    }
    loadStoreList();
  }, []);

  const fetchStoreData = async () => {
    setLoading(true);
    setError(null);
    try {
      let res;
      if (currentStoreId) {
        res = await api.stores.getStoreOrders(currentStoreId, {
          source_filter: sourceFilter !== 'ALL' ? sourceFilter : undefined,
          status_filter: statusFilter !== 'ALL' ? statusFilter : undefined,
        });
      } else {
        res = await api.stores.getMyStore();
        if (res?.store?.id) {
          setCurrentStoreId(res.store.id);
        }
      }
      setStoreData(res);
    } catch (err) {
      console.error('Failed to load store data:', err);
      setError(err.message || 'Unable to retrieve store dispensary records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStoreData();
  }, [currentStoreId, sourceFilter, statusFilter]);

  const handleStatusChange = async (orderId, newStatus) => {
    if (!storeData?.store?.id) return;
    setUpdatingOrderId(orderId);
    try {
      const trackingNumber = trackingInputs[orderId];
      await api.stores.updateStoreOrderStatus(storeData.store.id, orderId, {
        status: newStatus,
        tracking_number: trackingNumber || undefined
      });
      notify(`Order updated to ${newStatus}`);
      fetchStoreData();
    } catch (err) {
      notify(err.message || 'Failed to update order status', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleDispenseReservation = async (reservationId) => {
    if (!storeData?.store?.id) return;
    try {
      await api.stores.dispenseStoreReservation(storeData.store.id, reservationId);
      notify('Reservation successfully marked as Dispensed to patient counter!');
      fetchStoreData();
    } catch (err) {
      notify(err.message || 'Failed to dispense reservation', 'error');
    }
  };

  const store = storeData?.store;
  const stats = storeData?.stats;
  const orders = storeData?.orders || [];
  const reservations = storeData?.reservations || [];

  // Filter orders by search term
  const filteredOrders = orders.filter((o) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      o.order_number?.toLowerCase().includes(term) ||
      o.customer_name?.toLowerCase().includes(term) ||
      o.doctor_name?.toLowerCase().includes(term) ||
      o.items?.some((it) => it.medicine_name.toLowerCase().includes(term))
    );
  });

  return (
    <div className="fade-in" style={{ paddingBottom: '3.5rem' }}>
      {/* Toast Feedback */}
      {feedback && (
        <div
          style={{
            position: 'fixed',
            bottom: '1.5rem',
            right: '1.5rem',
            zIndex: 9999,
            padding: '0.85rem 1.25rem',
            borderRadius: 'var(--radius-md)',
            background: feedback.type === 'error' ? '#ef4444' : '#0d9488',
            color: '#ffffff',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.88rem',
            fontWeight: 600
          }}
        >
          {feedback.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle size={18} />}
          {feedback.msg}
        </div>
      )}

      {/* Hero Header Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f766e 0%, #115e59 50%, #134e4a 100%)',
          borderRadius: 'var(--radius-xl)',
          padding: '2rem 2.25rem',
          color: 'white',
          marginBottom: '2rem',
          boxShadow: '0 10px 25px -5px rgba(15, 118, 110, 0.25)',
          position: 'relative'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.25rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.65rem' }}>
              <span
                style={{
                  background: 'rgba(255, 255, 255, 0.2)',
                  color: '#ffffff',
                  padding: '0.25rem 0.75rem',
                  borderRadius: '9999px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backdropFilter: 'blur(4px)'
                }}
              >
                <Building size={13} color="#5eead4" /> Store Dispensary & Order Fulfillment Portal
              </span>

              {store?.is_jan_aushadhi ? (
                <span style={{ background: '#059669', color: '#ffffff', padding: '0.2rem 0.65rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 700 }}>
                  PMBJP Jan Aushadhi Kendra
                </span>
              ) : (
                <span style={{ background: '#334155', color: '#ffffff', padding: '0.2rem 0.65rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 700 }}>
                  Licensed Retail Pharmacy
                </span>
              )}
            </div>

            <h2 style={{ fontSize: '1.9rem', fontWeight: 800, margin: '0 0 0.4rem 0', color: '#f0fdfa' }}>
              {store?.name || 'Partner Pharmacy Dispensary'}
            </h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap', fontSize: '0.85rem', color: '#ccfbf1', marginTop: '0.5rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <MapPin size={14} color="#5eead4" /> {store?.locality}, {store?.city} ({store?.pincode})
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <User size={14} color="#5eead4" /> Manager: <strong>{store?.manager_name}</strong>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Phone size={14} color="#5eead4" /> {store?.phone}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Shield size={14} color="#5eead4" /> Lic: {store?.license_number}
              </span>
            </div>
          </div>

          {/* Store Switcher (Helpful for testing & Admin preview) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
            {allStores.length > 0 && (
              <div style={{ background: 'rgba(0,0,0,0.25)', padding: '0.45rem 0.75rem', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.74rem', color: '#99f6e4', fontWeight: 600 }}>Switch Store:</span>
                <select
                  value={currentStoreId || store?.id || ''}
                  onChange={(e) => setCurrentStoreId(e.target.value)}
                  style={{
                    background: '#ffffff',
                    color: '#0f172a',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.35rem 0.65rem',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {allStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.city} • {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {onExitPreview && (
              <button
                className="btn btn-secondary btn-sm"
                onClick={onExitPreview}
                style={{ background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.4)', fontSize: '0.76rem' }}
              >
                ← Return to Admin Dashboard
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div
        className="grid-3"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '1rem',
          marginBottom: '1.75rem'
        }}
      >
        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #0d9488' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Total Orders
            </span>
            <ShoppingBag size={18} color="#0d9488" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '0.3rem' }}>
            {stats?.total_orders || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Assigned to this store
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #2563eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#1e40af', textTransform: 'uppercase' }}>
              👨‍⚕️ Doctor Prescriptions
            </span>
            <Stethoscope size={18} color="#2563eb" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#1d4ed8', marginTop: '0.3rem' }}>
            {stats?.doctor_orders_count || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Clinically ordered by RMP
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #7c3aed' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#6d28d9', textTransform: 'uppercase' }}>
              👤 Patient Direct Orders
            </span>
            <User size={18} color="#7c3aed" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#5b21b6', marginTop: '0.3rem' }}>
            {stats?.patient_orders_count || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Direct counter reservations
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#b45309', textTransform: 'uppercase' }}>
              Pending Dispensing
            </span>
            <Clock size={18} color="#f59e0b" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#d97706', marginTop: '0.3rem' }}>
            {stats?.pending_count || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Awaiting pharmacist packaging
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#047857', textTransform: 'uppercase' }}>
              Gross Store Revenue
            </span>
            <Receipt size={18} color="#10b981" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669', marginTop: '0.3rem' }}>
            ₹{stats?.total_revenue?.toFixed(2) || '0.00'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Fulfilled medicine sales
          </div>
        </div>
      </div>

      {/* Main Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e2e8f0', marginBottom: '1.5rem' }}>
        <button
          className={`btn btn-sm ${activeTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('orders')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <ShoppingBag size={15} /> Live Orders & Prescriptions Queue ({filteredOrders.length})
        </button>

        <button
          className={`btn btn-sm ${activeTab === 'reservations' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('reservations')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <KeyRound size={15} /> Counter Reservation Holds ({reservations.length})
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: LIVE ORDERS QUEUE */}
      {/* ========================================================================= */}
      {activeTab === 'orders' && (
        <div className="card" style={{ padding: '1.5rem' }}>
          {/* Controls Bar */}
          <div
            style={{
              display: 'flex',
              gap: '0.75rem',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1.25rem',
              flexWrap: 'wrap'
            }}
          >
            {/* Search Box */}
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
              <Search
                size={16}
                color="#94a3b8"
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                placeholder="Search order #, patient name, doctor, medicine..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem 0.5rem 2.2rem',
                  fontSize: '0.85rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid #cbd5e1',
                  outline: 'none'
                }}
              />
            </div>

            {/* Filter Pills */}
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>ORIGIN:</span>
              {[
                { id: 'ALL', label: 'All Orders' },
                { id: 'DOCTOR', label: '👨‍⚕️ Prescribed by Doctor' },
                { id: 'PATIENT', label: '👤 Ordered by Patient' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => setSourceFilter(pill.id)}
                  style={{
                    padding: '0.3rem 0.75rem',
                    borderRadius: '9999px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: sourceFilter === pill.id ? '1px solid #0d9488' : '1px solid #e2e8f0',
                    background: sourceFilter === pill.id ? '#0d9488' : '#f8fafc',
                    color: sourceFilter === pill.id ? '#ffffff' : '#475569',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {pill.label}
                </button>
              ))}

              <button
                className="btn btn-secondary btn-sm"
                onClick={fetchStoreData}
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.5rem' }}
              >
                <RefreshCw size={14} className={loading ? 'spin-slow' : ''} /> Refresh
              </button>
            </div>
          </div>

          {/* Orders Feed */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
              <div className="spinner" style={{ width: '32px', height: '32px', border: '3px solid #ccfbf1', borderTopColor: '#0d9488', borderRadius: '50%', margin: '0 auto 0.75rem' }} />
              <span style={{ fontSize: '0.88rem', color: '#64748b' }}>Loading store fulfillment orders...</span>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
              <ShoppingBag size={42} color="#cbd5e1" style={{ margin: '0 auto 0.75rem' }} />
              <div style={{ fontWeight: 700, color: '#334155' }}>No orders found for this store view</div>
              <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.25rem' }}>
                When patients or doctors select this dispensary, orders will immediately appear here.
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {filteredOrders.map((ord) => {
                const isDoctorOrder = ord.order_source === 'DOCTOR' || ord.is_doctor_referral;
                return (
                  <div
                    key={ord.id}
                    style={{
                      background: '#ffffff',
                      border: isDoctorOrder ? '1.5px solid #bfdbfe' : '1px solid #e2e8f0',
                      borderRadius: '12px',
                      padding: '1.25rem',
                      boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
                      borderLeft: isDoctorOrder ? '5px solid #2563eb' : '5px solid #0d9488'
                    }}
                  >
                    {/* Header line */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#0f172a' }}>
                            {ord.order_number}
                          </span>

                          {/* Distinctive Doctor vs Patient Badges */}
                          {isDoctorOrder ? (
                            <span
                              style={{
                                background: '#dbeafe',
                                color: '#1e40af',
                                border: '1px solid #bfdbfe',
                                padding: '0.2rem 0.65rem',
                                borderRadius: '9999px',
                                fontSize: '0.75rem',
                                fontWeight: 800,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <Stethoscope size={13} /> DOCTOR CLINICAL PRESCRIPTION
                            </span>
                          ) : (
                            <span
                              style={{
                                background: '#f0fdfa',
                                color: '#0f766e',
                                border: '1px solid #ccfbf1',
                                padding: '0.2rem 0.65rem',
                                borderRadius: '9999px',
                                fontSize: '0.75rem',
                                fontWeight: 800,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                              }}
                            >
                              <User size={13} /> PATIENT DIRECT ORDER
                            </span>
                          )}

                          <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Calendar size={12} /> {new Date(ord.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        {/* Attribution Details */}
                        <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          {isDoctorOrder && (
                            <div style={{ fontSize: '0.84rem', color: '#1e40af', background: '#eff6ff', padding: '0.35rem 0.65rem', borderRadius: '6px', border: '1px solid #dbeafe', width: 'fit-content' }}>
                              Prescribed by: <strong>{ord.doctor_name || 'Registered Medical Practitioner'}</strong>
                              {ord.doctor_registration ? ` • Reg #${ord.doctor_registration}` : ''}
                            </div>
                          )}

                          <div style={{ fontSize: '0.82rem', color: '#334155' }}>
                            Patient: <strong>{ord.customer_name}</strong> {ord.customer_phone ? `(${ord.customer_phone})` : ''}
                          </div>

                          <div style={{ fontSize: '0.76rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <MapPin size={12} color="#0d9488" /> {ord.shipping_address}
                          </div>
                        </div>
                      </div>

                      {/* Right: Amount & Status Updater */}
                      <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
                        <div>
                          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Total Order Value:</span>
                          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                            ₹{ord.total_amount?.toFixed(2)}
                          </div>
                        </div>

                        {/* Quick Fulfillment Status Dropdown */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>Status:</span>
                          <select
                            value={ord.status}
                            disabled={updatingOrderId === ord.id}
                            onChange={(e) => handleStatusChange(ord.id, e.target.value)}
                            style={{
                              padding: '0.35rem 0.65rem',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              background: ord.status === 'DELIVERED' ? '#dcfce7' : ord.status === 'PROCESSING' ? '#e0f2fe' : '#fef3c7',
                              color: ord.status === 'DELIVERED' ? '#15803d' : ord.status === 'PROCESSING' ? '#0369a1' : '#b45309',
                              cursor: 'pointer'
                            }}
                          >
                            <option value="PENDING">PENDING REVIEW</option>
                            <option value="PROCESSING">IN PACKAGING / PROCESSING</option>
                            <option value="DISPATCHED">DISPATCHED / READY PICKUP</option>
                            <option value="DELIVERED">DISPENSED / COMPLETED</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Prescribed Item Breakdown */}
                    <div style={{ background: '#f8fafc', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', display: 'block', marginBottom: '0.5rem' }}>
                        Prescription Line Items to Dispense:
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        {ord.items?.map((it) => (
                          <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', borderBottom: '1px dashed #e2e8f0', paddingBottom: '0.35rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <Pill size={13} color="#0d9488" />
                              <span style={{ fontWeight: 700, color: '#1e293b' }}>{it.medicine_name}</span>
                              {it.strength && <span style={{ color: '#64748b', fontSize: '0.76rem' }}>({it.strength})</span>}
                              {it.dosage_form && <span style={{ color: '#64748b', fontSize: '0.76rem' }}>• {it.dosage_form}</span>}
                              <span style={{ background: '#ccfbf1', color: '#0f766e', fontWeight: 800, padding: '0.05rem 0.4rem', borderRadius: '4px', fontSize: '0.74rem' }}>
                                Qty: {it.quantity}
                              </span>
                            </div>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>
                              ₹{it.total_price?.toFixed(2)}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Notes / Instructions */}
                      {ord.notes && (
                        <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.5rem', background: '#ffffff', padding: '0.4rem 0.65rem', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                          <strong>Dispensing Note:</strong> {ord.notes}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: IN-STORE COUNTER RESERVATIONS */}
      {/* ========================================================================= */}
      {activeTab === 'reservations' && (
        <div className="card" style={{ padding: '1.5rem' }}>
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 0.25rem 0', color: '#0f172a' }}>
              Patient Counter Pickup Reservations
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Verify pickup reservation codes generated by patients or referred by doctors before handing over medication
            </span>
          </div>

          {reservations.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
              <KeyRound size={40} color="#cbd5e1" style={{ margin: '0 auto 0.75rem' }} />
              <div style={{ fontWeight: 700, color: '#334155' }}>No active reservation holds</div>
              <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                When users click "Reserve Stock" from the Store Locator, their 24-hour hold will appear here.
              </div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                    <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Hold Code</th>
                    <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Medicine & Quantity</th>
                    <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Patient Contact</th>
                    <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Referral Type</th>
                    <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Status</th>
                    <th style={{ padding: '0.75rem 0.95rem', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reservations.map((res) => {
                    const isDispensed = res.status === 'DISPENSED';
                    return (
                      <tr key={res.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '0.75rem 0.95rem' }}>
                          <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.9rem', color: '#0d9488', background: '#f0fdfa', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #ccfbf1' }}>
                            {res.reservation_code}
                          </span>
                        </td>

                        <td style={{ padding: '0.75rem 0.95rem' }}>
                          <div style={{ fontWeight: 700, color: '#1e293b' }}>{res.medicine_name}</div>
                          <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Qty: {res.quantity} unit(s)</span>
                        </td>

                        <td style={{ padding: '0.75rem 0.95rem' }}>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{res.patient_name}</div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{res.patient_phone}</div>
                        </td>

                        <td style={{ padding: '0.75rem 0.95rem' }}>
                          {res.is_doctor_referral ? (
                            <span style={{ background: '#dbeafe', color: '#1e40af', padding: '0.15rem 0.45rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                              <Stethoscope size={10} /> Doctor Referral {res.doctor_registration ? `(${res.doctor_registration})` : ''}
                            </span>
                          ) : (
                            <span style={{ background: '#f1f5f9', color: '#475569', padding: '0.15rem 0.45rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                              <User size={10} /> Direct Patient Hold
                            </span>
                          )}
                        </td>

                        <td style={{ padding: '0.75rem 0.95rem' }}>
                          <span
                            style={{
                              padding: '0.15rem 0.45rem',
                              borderRadius: '9999px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              background: isDispensed ? '#dcfce7' : '#fef3c7',
                              color: isDispensed ? '#15803d' : '#b45309'
                            }}
                          >
                            {res.status}
                          </span>
                        </td>

                        <td style={{ padding: '0.75rem 0.95rem', textAlign: 'right' }}>
                          {!isDispensed ? (
                            <button
                              className="btn btn-primary btn-sm"
                              style={{ padding: '0.25rem 0.6rem', fontSize: '0.74rem', background: '#059669', borderColor: '#059669' }}
                              onClick={() => handleDispenseReservation(res.id)}
                            >
                              <CheckCircle size={12} /> Dispense Over Counter
                            </button>
                          ) : (
                            <span style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 600 }}>
                              ✓ Dispensed
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
