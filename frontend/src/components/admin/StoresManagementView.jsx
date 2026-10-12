import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  Building,
  Shield,
  KeyRound,
  User,
  Mail,
  Phone,
  MapPin,
  Clock,
  Plus,
  Search,
  Filter,
  RefreshCw,
  ExternalLink,
  CheckCircle,
  XCircle,
  ShoppingBag,
  Stethoscope,
  Eye,
  Edit,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  FileText,
  Truck,
  Pill,
  Lock
} from 'lucide-react';

export default function StoresManagementView({ onSelectStoreForFulfillment, onSwitchToStoreView }) {
  const [stores, setStores] = useState([]);
  const [totalStores, setTotalStores] = useState(0);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [cityFilter, setCityFilter] = useState('All');
  const [storeTypeFilter, setStoreTypeFilter] = useState('ALL');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCredsModal, setShowCredsModal] = useState(false);
  const [selectedStore, setSelectedStore] = useState(null);

  // Store Orders Drilldown Modal
  const [showOrdersModal, setShowOrdersModal] = useState(false);
  const [storeOrdersData, setStoreOrdersData] = useState(null);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersSourceFilter, setOrdersSourceFilter] = useState('ALL');

  // Toast Feedback
  const [feedback, setFeedback] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const notify = (message, type = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadStores = async () => {
    setLoading(true);
    try {
      const res = await api.stores.getAdminStores({
        search: searchTerm,
        city: cityFilter,
        store_type: storeTypeFilter,
      });
      setStores(res.stores || []);
      setTotalStores(res.total_stores || 0);
    } catch (err) {
      console.error('Failed to load stores:', err);
      notify(err.message || 'Failed to fetch stores directory', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStores();
  }, [cityFilter, storeTypeFilter]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      loadStores();
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleOpenOrdersModal = async (store) => {
    setSelectedStore(store);
    setShowOrdersModal(true);
    setOrdersLoading(true);
    try {
      const res = await api.stores.getStoreOrders(store.id, {
        source_filter: ordersSourceFilter,
      });
      setStoreOrdersData(res);
    } catch (err) {
      notify(err.message || 'Failed to load store orders', 'error');
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleFilterStoreOrders = async (source) => {
    setOrdersSourceFilter(source);
    if (!selectedStore) return;
    setOrdersLoading(true);
    try {
      const res = await api.stores.getStoreOrders(selectedStore.id, {
        source_filter: source,
      });
      setStoreOrdersData(res);
    } catch (err) {
      notify(err.message || 'Failed to filter store orders', 'error');
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleCopyCredentials = (store) => {
    const credText = `Store: ${store.name}\nManager: ${store.manager_name}\nLogin Email: ${store.manager_email}\nDefault Password: Store@123456\nPortal: /stores/my-store`;
    navigator.clipboard.writeText(credText);
    setCopiedId(store.id);
    notify(`Copied login credentials for ${store.name}`);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Aggregate statistics across stores
  const totalOrdersAcrossStores = stores.reduce((sum, s) => sum + (s.stats?.total_orders || 0), 0);
  const totalDoctorOrders = stores.reduce((sum, s) => sum + (s.stats?.doctor_orders || 0), 0);
  const totalPatientOrders = stores.reduce((sum, s) => sum + (s.stats?.patient_orders || 0), 0);
  const janAushadhiCount = stores.filter((s) => s.is_jan_aushadhi).length;
  const retailCount = stores.filter((s) => !s.is_jan_aushadhi).length;

  return (
    <div className="fade-in">
      {/* Toast */}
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
          {feedback.message}
        </div>
      )}

      {/* KPI Overview Cards */}
      <div
        className="grid-3"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '1rem',
          marginBottom: '1.75rem'
        }}
      >
        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #0d9488' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Partner Dispensaries
            </span>
            <Building size={18} color="#0d9488" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '0.3rem' }}>
            {totalStores}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            {janAushadhiCount} Jan Aushadhi • {retailCount} Retail
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Active Store Logins
            </span>
            <KeyRound size={18} color="#10b981" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669', marginTop: '0.3rem' }}>
            {stores.filter((s) => s.has_login_account).length}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            100% store accounts provisioned
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #2563eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Doctor Clinical Orders
            </span>
            <Stethoscope size={18} color="#2563eb" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#1d4ed8', marginTop: '0.3rem' }}>
            {totalDoctorOrders}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Sent by verified RMP doctors
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #8b5cf6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Patient Direct Orders
            </span>
            <User size={18} color="#8b5cf6" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#7c3aed', marginTop: '0.3rem' }}>
            {totalPatientOrders}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Direct pharmacy reservations
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Total Orders Distributed
            </span>
            <ShoppingBag size={18} color="#f59e0b" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#d97706', marginTop: '0.3rem' }}>
            {totalOrdersAcrossStores}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Across all network stores
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="card" style={{ padding: '1.25rem' }}>
        {/* Top Controls Bar */}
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
          {/* Search Input */}
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
            <Search
              size={16}
              color="#94a3b8"
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Search store name, city, license, manager email..."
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

          {/* Filter Dropdowns */}
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
            >
              <option value="All">All Cities</option>
              <option value="Mumbai">Mumbai</option>
              <option value="Pune">Pune</option>
              <option value="Delhi">Delhi</option>
              <option value="Bengaluru">Bengaluru</option>
            </select>

            <select
              value={storeTypeFilter}
              onChange={(e) => setStoreTypeFilter(e.target.value)}
              style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
            >
              <option value="ALL">All Store Types</option>
              <option value="JAN_AUSHADHI">PMBJP Jan Aushadhi Kendras</option>
              <option value="RETAIL">Retail Pharmacies</option>
            </select>

            <button
              className="btn btn-secondary btn-sm"
              onClick={loadStores}
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <RefreshCw size={14} className={loading ? 'spin-slow' : ''} /> Refresh
            </button>

            <button
              className="btn btn-primary btn-sm"
              onClick={() => setShowAddModal(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}
            >
              <Plus size={15} /> Add Store & Provision Login
            </button>
          </div>
        </div>

        {/* Stores Data Table */}
        <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Dispensary & Type</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>City & Location</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Store Manager & Login Account</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Default Password</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Orders Received</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                      <div className="spinner" style={{ width: '32px', height: '32px', border: '3px solid #ccfbf1', borderTopColor: '#0d9488', borderRadius: '50%' }} />
                      <span style={{ fontSize: '0.88rem', color: '#64748b' }}>Loading partner dispensaries...</span>
                    </div>
                  </td>
                </tr>
              ) : stores.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                      <Building size={40} color="#cbd5e1" />
                      <div style={{ fontWeight: 700, color: '#334155' }}>No stores matching criteria</div>
                      <div style={{ fontSize: '0.82rem', color: '#64748b' }}>Try adjusting your city filter or search terms.</div>
                    </div>
                  </td>
                </tr>
              ) : (
                stores.map((store) => {
                  return (
                    <tr
                      key={store.id}
                      style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s ease' }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#fafafa')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      {/* Dispensary & Type */}
                      <td style={{ padding: '0.8rem 0.95rem', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Building size={15} color="#0d9488" />
                          <span>{store.name}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.3rem', flexWrap: 'wrap' }}>
                          {store.is_jan_aushadhi ? (
                            <span style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '0.1rem 0.45rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700 }}>
                              PMBJP Jan Aushadhi
                            </span>
                          ) : (
                            <span style={{ background: '#f8fafc', color: '#475569', border: '1px solid #e2e8f0', padding: '0.1rem 0.45rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700 }}>
                              Retail Pharmacy
                            </span>
                          )}
                          <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                            Lic: {store.license_number}
                          </span>
                        </div>
                      </td>

                      {/* City & Address */}
                      <td style={{ padding: '0.8rem 0.95rem', verticalAlign: 'top', maxWidth: '240px' }}>
                        <div style={{ fontWeight: 700, color: '#1e293b' }}>
                          {store.city} • <span style={{ color: '#0d9488' }}>{store.locality}</span>
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.2rem', lineHeight: 1.3 }}>
                          {store.address}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#475569', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Phone size={11} color="#64748b" /> {store.phone}
                        </div>
                      </td>

                      {/* Manager & Login Account */}
                      <td style={{ padding: '0.8rem 0.95rem', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <User size={13} color="#64748b" />
                          <span>{store.manager_name}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.25rem' }}>
                          <Mail size={12} color="#0d9488" />
                          <code style={{ fontSize: '0.76rem', color: '#0f766e', background: '#f0fdfa', padding: '0.1rem 0.35rem', borderRadius: '4px', border: '1px solid #ccfbf1' }}>
                            {store.manager_email}
                          </code>
                        </div>
                        <div style={{ marginTop: '0.3rem' }}>
                          {store.login_active ? (
                            <span style={{ fontSize: '0.68rem', color: '#059669', display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontWeight: 600 }}>
                              <CheckCircle size={11} /> Login Account Active
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.68rem', color: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontWeight: 600 }}>
                              <XCircle size={11} /> Account Suspended
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Default Password / Credentials Action */}
                      <td style={{ padding: '0.8rem 0.95rem', verticalAlign: 'top' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{ fontFamily: 'monospace', fontSize: '0.78rem', background: '#f1f5f9', padding: '0.15rem 0.45rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}>
                            Store@123456
                          </span>
                          <button
                            onClick={() => handleCopyCredentials(store)}
                            style={{
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              color: copiedId === store.id ? '#059669' : '#64748b',
                              display: 'flex',
                              alignItems: 'center',
                              padding: '2px'
                            }}
                            title="Copy store login credentials"
                          >
                            {copiedId === store.id ? <Check size={14} color="#059669" /> : <Copy size={14} />}
                          </button>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.25rem' }}>
                          Role: <strong style={{ color: '#0d9488' }}>STORE</strong>
                        </div>
                      </td>

                      {/* Orders Received: Breakdown between Doctor and Patient */}
                      <td style={{ padding: '0.8rem 0.95rem', verticalAlign: 'top' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>
                              {store.stats?.total_orders || 0}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: '#64748b' }}>total orders</span>
                          </div>

                          {/* Doctor vs Patient badges */}
                          <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                padding: '0.1rem 0.45rem',
                                borderRadius: '4px',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                background: '#eff6ff',
                                color: '#1d4ed8',
                                border: '1px solid #bfdbfe'
                              }}
                              title="Clinical orders referred or prescribed by doctors"
                            >
                              <Stethoscope size={10} /> {store.stats?.doctor_orders || 0} Doctor
                            </span>

                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                padding: '0.1rem 0.45rem',
                                borderRadius: '4px',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                background: '#f5f3ff',
                                color: '#6d28d9',
                                border: '1px solid #ddd6fe'
                              }}
                              title="Direct patient store reservations"
                            >
                              <User size={10} /> {store.stats?.patient_orders || 0} Patient
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Actions */}
                      <td style={{ padding: '0.8rem 0.95rem', verticalAlign: 'top', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '0.25rem 0.55rem', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                            onClick={() => handleOpenOrdersModal(store)}
                            title="View all patient and doctor orders for this store"
                          >
                            <Eye size={12} color="#0d9488" /> View Orders
                          </button>

                          <button
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '0.25rem 0.55rem', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                            onClick={() => {
                              setSelectedStore(store);
                              setShowCredsModal(true);
                            }}
                            title="Edit login email or reset password"
                          >
                            <KeyRound size={12} color="#7c3aed" /> Credentials
                          </button>

                          {onSwitchToStoreView && (
                            <button
                              className="btn btn-primary btn-sm"
                              style={{ padding: '0.25rem 0.55rem', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '0.25rem', background: '#059669', borderColor: '#059669' }}
                              onClick={() => onSwitchToStoreView(store)}
                              title="Open store manager dispensary portal"
                            >
                              <ExternalLink size={12} /> Store View
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. STORE ORDERS & DISPENSING BREAKDOWN MODAL */}
      {/* ========================================================================= */}
      {showOrdersModal && selectedStore && (
        <div className="modal-overlay" onClick={() => setShowOrdersModal(false)} style={{ zIndex: 1200 }}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '920px',
              width: '95%',
              maxHeight: '90vh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              padding: 0,
              borderRadius: '16px'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '1.25rem 1.75rem',
                background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
                color: 'white',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <Building size={18} color="#5eead4" />
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#99f6e4' }}>
                    Dispensary Order Fulfillment
                  </span>
                </div>
                <h3 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0 }}>
                  {selectedStore.name}
                </h3>
                <span style={{ fontSize: '0.78rem', opacity: 0.9 }}>
                  Manager: {selectedStore.manager_name} ({selectedStore.manager_email}) • {selectedStore.city}
                </span>
              </div>
              <button
                onClick={() => setShowOrdersModal(false)}
                style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.5rem', padding: '0.2rem' }}
              >
                ✕
              </button>
            </div>

            {/* Modal Sub-Header: Source Filter & Metrics */}
            <div
              style={{
                padding: '1rem 1.75rem',
                background: '#f8fafc',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}
            >
              {/* Order Source Tabs */}
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginRight: '0.25rem' }}>
                  VIEW ORDERS:
                </span>
                {[
                  { id: 'ALL', label: `All (${storeOrdersData?.stats?.total_orders || 0})` },
                  { id: 'DOCTOR', label: `👨‍⚕️ Doctor Clinical Referrals (${storeOrdersData?.stats?.doctor_orders_count || 0})` },
                  { id: 'PATIENT', label: `👤 Direct Patient Orders (${storeOrdersData?.stats?.patient_orders_count || 0})` }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => handleFilterStoreOrders(tab.id)}
                    style={{
                      padding: '0.3rem 0.75rem',
                      borderRadius: '9999px',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: ordersSourceFilter === tab.id ? '1px solid #0d9488' : '1px solid #cbd5e1',
                      background: ordersSourceFilter === tab.id ? '#0d9488' : '#ffffff',
                      color: ordersSourceFilter === tab.id ? '#ffffff' : '#475569',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Revenue */}
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>
                Store Gross Revenue: <span style={{ color: '#0d9488', fontSize: '0.95rem' }}>₹{storeOrdersData?.stats?.total_revenue?.toFixed(2) || '0.00'}</span>
              </div>
            </div>

            {/* Modal Body: Orders List */}
            <div style={{ padding: '1.25rem 1.75rem', overflowY: 'auto', flex: 1 }}>
              {ordersLoading ? (
                <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                  <div className="spinner" style={{ width: '32px', height: '32px', border: '3px solid #ccfbf1', borderTopColor: '#0d9488', borderRadius: '50%', margin: '0 auto 0.75rem' }} />
                  <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Loading store order records...</span>
                </div>
              ) : !storeOrdersData?.orders || storeOrdersData.orders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                  <ShoppingBag size={40} color="#cbd5e1" style={{ margin: '0 auto 0.75rem' }} />
                  <div style={{ fontWeight: 700, color: '#334155' }}>No orders assigned to this store yet</div>
                  <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.25rem' }}>
                    Orders placed by patients or doctors directing to this dispensary will appear here.
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                  {storeOrdersData.orders.map((ord) => {
                    const isDoctorOrder = ord.order_source === 'DOCTOR' || ord.is_doctor_referral;
                    return (
                      <div
                        key={ord.id}
                        style={{
                          background: '#ffffff',
                          border: isDoctorOrder ? '1.5px solid #bfdbfe' : '1px solid #e2e8f0',
                          borderRadius: '10px',
                          padding: '1.1rem',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                          borderLeft: isDoctorOrder ? '4px solid #2563eb' : '4px solid #0d9488'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>
                                {ord.order_number}
                              </span>
                              {isDoctorOrder ? (
                                <span style={{ background: '#dbeafe', color: '#1e40af', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                  <Stethoscope size={11} /> DOCTOR CLINICAL ORDER
                                </span>
                              ) : (
                                <span style={{ background: '#f0fdfa', color: '#0f766e', padding: '0.15rem 0.55rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                                  <User size={11} /> PATIENT DIRECT ORDER
                                </span>
                              )}
                              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                {new Date(ord.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>

                            {/* Doctor or Patient Attribution */}
                            {isDoctorOrder && ord.doctor_name && (
                              <div style={{ fontSize: '0.78rem', color: '#1e40af', marginTop: '0.25rem', fontWeight: 600 }}>
                                Prescribing Doctor: <strong>{ord.doctor_name}</strong> {ord.doctor_registration ? `(${ord.doctor_registration})` : ''}
                              </div>
                            )}
                            <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.15rem' }}>
                              Patient: <strong>{ord.customer_name}</strong> {ord.customer_phone ? `• ${ord.customer_phone}` : ''}
                            </div>
                          </div>

                          {/* Status & Amount */}
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                              ₹{ord.total_amount?.toFixed(2)}
                            </div>
                            <span
                              style={{
                                display: 'inline-block',
                                marginTop: '0.25rem',
                                padding: '0.15rem 0.55rem',
                                borderRadius: '9999px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                background: ord.status === 'DELIVERED' ? '#dcfce7' : ord.status === 'PROCESSING' ? '#e0f2fe' : '#fef3c7',
                                color: ord.status === 'DELIVERED' ? '#15803d' : ord.status === 'PROCESSING' ? '#0369a1' : '#b45309'
                              }}
                            >
                              {ord.status}
                            </span>
                          </div>
                        </div>

                        {/* Prescribed Item Breakdown */}
                        <div style={{ background: '#f8fafc', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid #e2e8f0', marginTop: '0.5rem' }}>
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', display: 'block', marginBottom: '0.35rem' }}>
                            Prescribed Medicines:
                          </span>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                            {ord.items?.map((it) => (
                              <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                  <Pill size={12} color="#0d9488" />
                                  <span style={{ fontWeight: 600, color: '#1e293b' }}>{it.medicine_name}</span>
                                  {it.strength && <span style={{ color: '#64748b' }}>({it.strength})</span>}
                                  <span style={{ color: '#0d9488', fontWeight: 700 }}>×{it.quantity}</span>
                                </div>
                                <span style={{ fontWeight: 600, color: '#0f172a' }}>₹{it.total_price?.toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                          {ord.notes && (
                            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.4rem', borderTop: '1px dashed #cbd5e1', paddingTop: '0.35rem' }}>
                              Note: {ord.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{ padding: '0.9rem 1.75rem', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowOrdersModal(false)}>
                Close Orders Breakdown
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. ADD STORE & PROVISION LOGIN MODAL */}
      {/* ========================================================================= */}
      {showAddModal && (
        <AddStoreModal
          onClose={() => setShowAddModal(false)}
          onSuccess={(msg) => {
            setShowAddModal(false);
            notify(msg);
            loadStores();
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* 3. EDIT STORE CREDENTIALS MODAL */}
      {/* ========================================================================= */}
      {showCredsModal && selectedStore && (
        <EditStoreCredsModal
          store={selectedStore}
          onClose={() => {
            setShowCredsModal(false);
            setSelectedStore(null);
          }}
          onSuccess={(msg) => {
            setShowCredsModal(false);
            setSelectedStore(null);
            notify(msg);
            loadStores();
          }}
        />
      )}
    </div>
  );
}


function AddStoreModal({ onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    store_type: 'JAN_AUSHADHI',
    license_number: '',
    city: 'Mumbai',
    locality: '',
    address: '',
    pincode: '400001',
    phone: '+91 98201 00000',
    timings: '8:30 AM – 9:30 PM',
    manager_name: '',
    manager_email: '',
    password: 'Store@123456',
    is_jan_aushadhi: true,
    is_24x7: false,
    home_delivery: true,
    discount_description: 'Up to 80% subsidized Jan Aushadhi generic pricing'
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await api.stores.createStore(formData);
      onSuccess(res.message || 'Store created successfully!');
    } catch (err) {
      setError(err.message || 'Failed to create store');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1200 }}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '640px', width: '95%', padding: '1.75rem', borderRadius: '14px' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              Register Store & Provision Login
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Add a new Jan Aushadhi Kendra or retail pharmacy with manager portal credentials
            </span>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.25rem', color: '#64748b' }}>
            ✕
          </button>
        </div>

        {error && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '0.65rem', borderRadius: '6px', fontSize: '0.82rem', marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
              Dispensary / Store Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. PMBJP Kendra #1520 — Dadar Station West"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
                Store Type *
              </label>
              <select
                value={formData.store_type}
                onChange={(e) => setFormData({
                  ...formData,
                  store_type: e.target.value,
                  is_jan_aushadhi: e.target.value === 'JAN_AUSHADHI'
                })}
                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
              >
                <option value="JAN_AUSHADHI">PMBJP Jan Aushadhi Kendra</option>
                <option value="RETAIL_PHARMACY">Retail Pharmacy</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
                Drug License # *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. PMBJP-MH-MUM-1520"
                value={formData.license_number}
                onChange={(e) => setFormData({ ...formData, license_number: e.target.value })}
                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
                City *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Mumbai"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
                Locality / Area *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Dadar West"
                value={formData.locality}
                onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
              Full Address *
            </label>
            <input
              type="text"
              required
              placeholder="Shop 1, Near Station Gate, Bhavani Shankar Road"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
            />
          </div>

          {/* Manager Login Credentials Section */}
          <div style={{ background: '#f0fdfa', border: '1px solid #ccfbf1', padding: '1rem', borderRadius: '8px', marginTop: '0.4rem' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#0f766e', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.65rem' }}>
              <KeyRound size={14} color="#0d9488" /> Store Manager Login Credentials:
            </span>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
                  Pharmacist / Manager Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rajesh Patil"
                  value={formData.manager_name}
                  onChange={(e) => setFormData({ ...formData, manager_name: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
                  Manager Login Email *
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. dadar.kendra@medisaarth.com"
                  value={formData.manager_email}
                  onChange={(e) => setFormData({ ...formData, manager_email: e.target.value })}
                  style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
                />
              </div>
            </div>

            <div style={{ marginTop: '0.65rem' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
                Initial Password *
              </label>
              <input
                type="text"
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.75rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving} style={{ fontWeight: 700 }}>
              {saving ? 'Creating Store...' : 'Register Store & Provision'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


function EditStoreCredsModal({ store, onClose, onSuccess }) {
  const [managerName, setManagerName] = useState(store.manager_name || '');
  const [managerEmail, setManagerEmail] = useState(store.manager_email || '');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState(store.phone || '');
  const [isActive, setIsActive] = useState(store.login_active !== false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        manager_name: managerName.trim(),
        manager_email: managerEmail.trim(),
        phone: phone.trim(),
        is_active: isActive
      };
      if (password.trim()) {
        payload.password = password.trim();
      }
      const res = await api.stores.updateStoreCredentials(store.id, payload);
      onSuccess(res.message || 'Credentials updated successfully!');
    } catch (err) {
      setError(err.message || 'Failed to update credentials');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1200 }}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '520px', width: '95%', padding: '1.75rem', borderRadius: '14px' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
              Manage Store Login Credentials
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              {store.name} ({store.city})
            </span>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.25rem', color: '#64748b' }}>
            ✕
          </button>
        </div>

        {error && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '0.65rem', borderRadius: '6px', fontSize: '0.82rem', marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
              Manager / Pharmacist Name *
            </label>
            <input
              type="text"
              required
              value={managerName}
              onChange={(e) => setManagerName(e.target.value)}
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
              Manager Login Email *
            </label>
            <input
              type="email"
              required
              value={managerEmail}
              onChange={(e) => setManagerEmail(e.target.value)}
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
              Reset Password (leave empty to keep current)
            </label>
            <input
              type="text"
              placeholder="Enter new password (optional)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.25rem' }}>
              Contact Phone
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.86rem' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}>
            <input
              type="checkbox"
              id="isActiveCheck"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <label htmlFor="isActiveCheck" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
              Account Active (Store manager can log in)
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.75rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving} style={{ fontWeight: 700 }}>
              {saving ? 'Updating...' : 'Save Credentials'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
