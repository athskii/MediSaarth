import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  ShoppingBag,
  Clock,
  RefreshCw,
  Truck,
  CheckCircle,
  XCircle,
  Search,
  Filter,
  Plus,
  Eye,
  Trash2,
  MapPin,
  CreditCard,
  Receipt,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Check,
  X,
  Pill,
  Calendar,
  AlertTriangle,
  FileText,
  Building
} from 'lucide-react';

export default function OrdersManagementView({ onStatsChange }) {
  // Orders Data State
  const [orders, setOrders] = useState([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [orderSourceFilter, setOrderSourceFilter] = useState('ALL');

  // Stats State
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Modals
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailOrder, setDetailOrder] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  // Catalog medicines & stores for order builder
  const [catalogMedicines, setCatalogMedicines] = useState([]);
  const [storesList, setStoresList] = useState([]);

  // Toast Feedback
  const [feedback, setFeedback] = useState(null);
  const notify = (message, type = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  // Fetch Order Stats
  const loadOrderStats = async () => {
    setStatsLoading(true);
    try {
      const data = await api.admin.getOrderStats();
      setStats(data);
      if (onStatsChange) onStatsChange(data);
    } catch (err) {
      console.error('Failed to load order stats:', err);
    } finally {
      setStatsLoading(false);
    }
  };

  // Fetch Orders Table Data
  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await api.admin.getOrders({
        page,
        page_size: pageSize,
        status: statusFilter,
        store_id: storeFilter !== 'ALL' ? storeFilter : undefined,
        order_source: orderSourceFilter !== 'ALL' ? orderSourceFilter : undefined,
        search: searchTerm,
      });
      setOrders(res.items || []);
      setTotalOrders(res.total || 0);
      setTotalPages(res.total_pages || 1);
    } catch (err) {
      console.error('Failed to load orders:', err);
      notify(err.message || 'Failed to load order list', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Fetch Catalog Medicines & Stores for picker dropdowns
  const loadAuxData = async () => {
    try {
      const [medRes, storeRes] = await Promise.allSettled([
        api.admin.getMedicines({ page: 1, page_size: 100 }),
        api.stores.searchStores({ city: 'All' })
      ]);
      if (medRes.status === 'fulfilled') {
        setCatalogMedicines(medRes.value.items || []);
      }
      if (storeRes.status === 'fulfilled') {
        setStoresList(storeRes.value.stores || []);
      }
    } catch (err) {
      console.error('Failed to load aux data for picker:', err);
    }
  };

  useEffect(() => {
    loadOrderStats();
    loadAuxData();
  }, []);

  useEffect(() => {
    loadOrders();
  }, [page, pageSize, statusFilter, storeFilter, orderSourceFilter]);

  // Debounced Search
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      loadOrders();
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // View Order Details
  const handleViewDetails = async (orderId) => {
    setSelectedOrderId(orderId);
    setShowDetailModal(true);
    setDetailLoading(true);
    try {
      const data = await api.admin.getOrderDetail(orderId);
      setDetailOrder(data);
    } catch (err) {
      notify(err.message || 'Failed to fetch order details', 'error');
      setShowDetailModal(false);
    } finally {
      setDetailLoading(false);
    }
  };

  // Quick Status Update
  const handleQuickStatusChange = async (orderId, newStatus) => {
    setUpdatingStatusId(orderId);
    try {
      const updated = await api.admin.updateOrderStatus(orderId, { status: newStatus });
      notify(`Order ${updated.order_number} marked as ${newStatus}`);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (detailOrder && detailOrder.id === orderId) {
        setDetailOrder(updated);
      }
      loadOrderStats();
    } catch (err) {
      notify(err.message || 'Failed to update order status', 'error');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  // Delete Order
  const handleDeleteOrder = async (orderId, orderNumber) => {
    if (!window.confirm(`Are you sure you want to permanently delete order ${orderNumber}?`)) return;
    try {
      await api.admin.deleteOrder(orderId);
      notify(`Order ${orderNumber} deleted successfully`);
      loadOrders();
      loadOrderStats();
      if (showDetailModal && selectedOrderId === orderId) {
        setShowDetailModal(false);
      }
    } catch (err) {
      notify(err.message || 'Failed to delete order', 'error');
    }
  };

  // Status Badge Helper
  const renderStatusBadge = (status) => {
    const s = (status || '').toUpperCase();
    let bg = '#f1f5f9';
    let color = '#475569';
    let border = '#cbd5e1';
    let icon = <Clock size={12} />;

    if (s === 'PENDING') {
      bg = '#fef3c7';
      color = '#b45309';
      border = '#fde68a';
      icon = <Clock size={12} />;
    } else if (s === 'PROCESSING') {
      bg = '#e0f2fe';
      color = '#0369a1';
      border = '#bae6fd';
      icon = <RefreshCw size={12} className="spin-slow" />;
    } else if (s === 'DISPATCHED') {
      bg = '#ede9fe';
      color = '#6d28d9';
      border = '#ddd6fe';
      icon = <Truck size={12} />;
    } else if (s === 'DELIVERED') {
      bg = '#dcfce7';
      color = '#15803d';
      border = '#bbf7d0';
      icon = <CheckCircle size={12} />;
    } else if (s === 'CANCELLED') {
      bg = '#fee2e2';
      color = '#b91c1c';
      border = '#fecaca';
      icon = <XCircle size={12} />;
    }

    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.35rem',
          padding: '0.2rem 0.55rem',
          borderRadius: '9999px',
          fontSize: '0.75rem',
          fontWeight: 700,
          background: bg,
          color: color,
          border: `1px solid ${border}`,
          textTransform: 'uppercase',
          letterSpacing: '0.02em'
        }}
      >
        {icon}
        {s}
      </span>
    );
  };

  // Payment Badge Helper
  const renderPaymentBadge = (status, method) => {
    const isPaid = (status || '').toUpperCase() === 'PAID';
    const isRefunded = (status || '').toUpperCase() === 'REFUNDED';
    const bg = isPaid ? '#ecfdf5' : isRefunded ? '#f8fafc' : '#fffbeb';
    const color = isPaid ? '#047857' : isRefunded ? '#64748b' : '#b45309';
    const border = isPaid ? '#a7f3d0' : isRefunded ? '#e2e8f0' : '#fde68a';

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            padding: '0.15rem 0.45rem',
            borderRadius: '4px',
            fontSize: '0.72rem',
            fontWeight: 700,
            background: bg,
            color: color,
            border: `1px solid ${border}`,
            width: 'fit-content'
          }}
        >
          {status}
        </span>
        <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
          via {method || 'Online'}
        </span>
      </div>
    );
  };

  return (
    <div className="fade-in">
      {/* Toast Notification */}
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

      {/* ========================================================================= */}
      {/* KPI METRIC CARDS */}
      {/* ========================================================================= */}
      <div
        className="grid-3"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '1rem',
          marginBottom: '1.75rem'
        }}
      >
        {/* Total Orders */}
        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #0d9488' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Total Orders
            </span>
            <div style={{ background: '#ccfbf1', padding: '0.35rem', borderRadius: '8px' }}>
              <ShoppingBag size={18} color="#0d9488" />
            </div>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '0.3rem' }}>
            {stats?.total_orders ?? '—'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Cumulative orders received
          </div>
        </div>

        {/* Pending Orders */}
        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Pending Review
            </span>
            <div style={{ background: '#fef3c7', padding: '0.35rem', borderRadius: '8px' }}>
              <Clock size={18} color="#f59e0b" />
            </div>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#d97706', marginTop: '0.3rem' }}>
            {stats?.pending_orders ?? '—'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Awaiting pharmacist review
          </div>
        </div>

        {/* Processing Orders */}
        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #0284c7' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Processing / Packing
            </span>
            <div style={{ background: '#e0f2fe', padding: '0.35rem', borderRadius: '8px' }}>
              <RefreshCw size={18} color="#0284c7" />
            </div>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0369a1', marginTop: '0.3rem' }}>
            {stats?.processing_orders ?? '—'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Packaging in progress
          </div>
        </div>

        {/* Dispatched Orders */}
        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #7c3aed' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              In Transit
            </span>
            <div style={{ background: '#ede9fe', padding: '0.35rem', borderRadius: '8px' }}>
              <Truck size={18} color="#7c3aed" />
            </div>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#6d28d9', marginTop: '0.3rem' }}>
            {stats?.dispatched_orders ?? '—'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Shipped with courier tracking
          </div>
        </div>

        {/* Delivered Orders */}
        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Delivered
            </span>
            <div style={{ background: '#dcfce7', padding: '0.35rem', borderRadius: '8px' }}>
              <CheckCircle size={18} color="#10b981" />
            </div>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669', marginTop: '0.3rem' }}>
            {stats?.delivered_orders ?? '—'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Successfully fulfilled
          </div>
        </div>

        {/* Total Gross Revenue */}
        <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #ec4899' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Gross Revenue
            </span>
            <div style={{ background: '#fce7f3', padding: '0.35rem', borderRadius: '8px' }}>
              <Receipt size={18} color="#ec4899" />
            </div>
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#be185d', marginTop: '0.3rem' }}>
            ₹{stats?.total_revenue?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? '0.00'}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
            Excluding cancelled orders
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ORDERS DATA TABLE CONTAINER */}
      {/* ========================================================================= */}
      <div className="card" style={{ padding: '1.25rem' }}>
        {/* Controls / Filter Bar */}
        <div
          style={{
            display: 'flex',
            gap: '0.75rem',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            marginBottom: '1.25rem'
          }}
        >
          {/* Search Box */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 280px', maxWidth: '420px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: 'var(--radius-md)',
                padding: '0.45rem 0.75rem',
                width: '100%'
              }}
            >
              <Search size={16} color="#64748b" />
              <input
                type="text"
                placeholder="Search by Order #, Customer, Email, Tracking ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  outline: 'none',
                  fontSize: '0.85rem',
                  width: '100%',
                  color: '#0f172a'
                }}
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {/* Store Filter Dropdown */}
            <select
              value={storeFilter}
              onChange={(e) => {
                setStoreFilter(e.target.value);
                setPage(1);
              }}
              style={{
                padding: '0.45rem 0.75rem',
                fontSize: '0.82rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#1e293b'
              }}
            >
              <option value="ALL">All Dispensaries & Stores</option>
              {storesList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.city} • {s.name}
                </option>
              ))}
            </select>

            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                loadOrders();
                loadOrderStats();
              }}
              title="Refresh order data"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <RefreshCw size={14} className={loading ? 'spin-slow' : ''} /> Refresh
            </button>

            <button
              className="btn btn-primary btn-sm"
              onClick={() => setShowCreateModal(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Plus size={15} /> Create Fulfillment Order
            </button>
          </div>
        </div>

        {/* Origin / Source Filter: Doctor vs Patient */}
        <div
          style={{
            display: 'flex',
            gap: '0.4rem',
            alignItems: 'center',
            overflowX: 'auto',
            paddingBottom: '0.45rem',
            marginBottom: '0.65rem'
          }}
        >
          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b', marginRight: '0.35rem' }}>
            ORDER ORIGIN:
          </span>
          {[
            { id: 'ALL', label: 'All Origins' },
            { id: 'DOCTOR', label: '👨‍⚕️ Prescribed by Doctor' },
            { id: 'PATIENT', label: '👤 Ordered by Patient' }
          ].map((pill) => {
            const isActive = orderSourceFilter === pill.id;
            return (
              <button
                key={pill.id}
                onClick={() => {
                  setOrderSourceFilter(pill.id);
                  setPage(1);
                }}
                style={{
                  background: isActive ? '#1e40af' : '#f8fafc',
                  color: isActive ? '#ffffff' : '#475569',
                  border: `1px solid ${isActive ? '#1e40af' : '#e2e8f0'}`,
                  borderRadius: '9999px',
                  padding: '0.25rem 0.65rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  whiteSpace: 'nowrap'
                }}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Status Filter Pills */}
        <div
          style={{
            display: 'flex',
            gap: '0.4rem',
            alignItems: 'center',
            overflowX: 'auto',
            paddingBottom: '0.75rem',
            marginBottom: '1rem',
            borderBottom: '1px solid #f1f5f9'
          }}
        >
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginRight: '0.4rem' }}>
            FILTER:
          </span>
          {[
            { id: 'ALL', label: 'All Orders', count: stats?.total_orders },
            { id: 'PENDING', label: 'Pending', count: stats?.pending_orders },
            { id: 'PROCESSING', label: 'Processing', count: stats?.processing_orders },
            { id: 'DISPATCHED', label: 'Dispatched', count: stats?.dispatched_orders },
            { id: 'DELIVERED', label: 'Delivered', count: stats?.delivered_orders },
            { id: 'CANCELLED', label: 'Cancelled', count: stats?.cancelled_orders },
          ].map((pill) => {
            const isActive = statusFilter === pill.id;
            return (
              <button
                key={pill.id}
                onClick={() => {
                  setStatusFilter(pill.id);
                  setPage(1);
                }}
                style={{
                  background: isActive ? '#0d9488' : '#f8fafc',
                  color: isActive ? '#ffffff' : '#475569',
                  border: `1px solid ${isActive ? '#0d9488' : '#e2e8f0'}`,
                  borderRadius: '9999px',
                  padding: '0.3rem 0.75rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease'
                }}
              >
                <span>{pill.label}</span>
                {pill.count !== undefined && (
                  <span
                    style={{
                      background: isActive ? 'rgba(255,255,255,0.25)' : '#e2e8f0',
                      color: isActive ? '#ffffff' : '#475569',
                      padding: '0.05rem 0.35rem',
                      borderRadius: '9999px',
                      fontSize: '0.68rem',
                      fontWeight: 700
                    }}
                  >
                    {pill.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Orders Table */}
        <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Order # & Date</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Origin & Dispensary</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Customer & Shipping</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Items Prescribed</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Amount & Payment</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Fulfillment Status</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'left' }}>Tracking #</th>
                <th style={{ padding: '0.75rem 0.95rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                      <div className="spinner" style={{ width: '32px', height: '32px', border: '3px solid #ccfbf1', borderTopColor: '#0d9488', borderRadius: '50%' }} />
                      <span style={{ fontSize: '0.88rem', color: '#64748b' }}>Loading customer orders...</span>
                    </div>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                      <ShoppingBag size={42} color="#cbd5e1" />
                      <div style={{ fontWeight: 700, color: '#334155' }}>No orders found</div>
                      <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                        {searchTerm || statusFilter !== 'ALL'
                          ? 'Try clearing your search filters or status criteria.'
                          : 'No pharmacy orders have been placed yet.'}
                      </div>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => setShowCreateModal(true)}
                        style={{ marginTop: '0.5rem' }}
                      >
                        <Plus size={14} /> Create First Order
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const createdDate = new Date(order.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  });

                  return (
                    <tr
                      key={order.id}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#fafafa')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      {/* Order Number & Timestamp */}
                      <td style={{ padding: '0.75rem 0.95rem', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>
                          {order.order_number}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.2rem' }}>
                          <Calendar size={11} /> {createdDate}
                        </div>
                      </td>

                      {/* Origin & Dispensary */}
                      <td style={{ padding: '0.75rem 0.95rem', verticalAlign: 'top', maxWidth: '210px' }}>
                        {order.order_source === 'DOCTOR' ? (
                          <div style={{ marginBottom: '0.35rem' }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                padding: '0.15rem 0.45rem',
                                borderRadius: '4px',
                                fontSize: '0.7rem',
                                fontWeight: 800,
                                background: '#eff6ff',
                                color: '#1d4ed8',
                                border: '1px solid #bfdbfe'
                              }}
                            >
                              👨‍⚕️ Doctor Rx
                            </span>
                            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e3a8a', marginTop: '0.2rem' }}>
                              Dr. {order.doctor_name || 'Verified Physician'}
                            </div>
                            {order.doctor_registration && (
                              <div style={{ fontSize: '0.68rem', color: '#64748b' }}>
                                Reg: {order.doctor_registration}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div style={{ marginBottom: '0.35rem' }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                padding: '0.15rem 0.45rem',
                                borderRadius: '4px',
                                fontSize: '0.7rem',
                                fontWeight: 800,
                                background: '#f8fafc',
                                color: '#475569',
                                border: '1px solid #cbd5e1'
                              }}
                            >
                              👤 Patient Direct
                            </span>
                          </div>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.25rem' }}>
                          <Building size={12} color="#0d9488" style={{ flexShrink: 0 }} />
                          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0f766e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={order.store_name || 'Central Dispensary'}>
                            {order.store_name || 'Central Dispensary'}
                          </span>
                        </div>
                      </td>

                      {/* Customer Details */}
                      <td style={{ padding: '0.75rem 0.95rem', verticalAlign: 'top', maxWidth: '240px' }}>
                        <div style={{ fontWeight: 700, color: '#1e293b' }}>{order.customer_name}</div>
                        {order.customer_email && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{order.customer_email}</div>
                        )}
                        {order.customer_phone && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{order.customer_phone}</div>
                        )}
                        <div
                          style={{
                            fontSize: '0.71rem',
                            color: '#475569',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.25rem',
                            marginTop: '0.3rem',
                            lineHeight: 1.3
                          }}
                          title={order.shipping_address}
                        >
                          <MapPin size={12} color="#0d9488" style={{ flexShrink: 0, marginTop: '1px' }} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                            {order.shipping_address}
                          </span>
                        </div>
                      </td>

                      {/* Items */}
                      <td style={{ padding: '0.75rem 0.95rem', verticalAlign: 'top' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                          {order.items?.map((item) => (
                            <div
                              key={item.id}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                padding: '0.15rem 0.45rem',
                                borderRadius: '4px',
                                fontSize: '0.74rem'
                              }}
                            >
                              <Pill size={11} color="#0d9488" />
                              <span style={{ fontWeight: 600, color: '#1e293b' }}>{item.medicine_name}</span>
                              <span style={{ color: '#0d9488', fontWeight: 700 }}>×{item.quantity}</span>
                            </div>
                          ))}
                          {(!order.items || order.items.length === 0) && (
                            <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>No item breakdown</span>
                          )}
                        </div>
                      </td>

                      {/* Amount & Payment */}
                      <td style={{ padding: '0.75rem 0.95rem', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.92rem' }}>
                          ₹{order.total_amount?.toFixed(2)}
                        </div>
                        <div style={{ marginTop: '0.3rem' }}>
                          {renderPaymentBadge(order.payment_status, order.payment_method)}
                        </div>
                      </td>

                      {/* Status & Quick Status Update */}
                      <td style={{ padding: '0.75rem 0.95rem', verticalAlign: 'top' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                          <div>{renderStatusBadge(order.status)}</div>

                          {/* Quick Status Select */}
                          <select
                            value={order.status}
                            disabled={updatingStatusId === order.id}
                            onChange={(e) => handleQuickStatusChange(order.id, e.target.value)}
                            style={{
                              fontSize: '0.72rem',
                              padding: '0.25rem 0.45rem',
                              borderRadius: '4px',
                              border: '1px solid #cbd5e1',
                              background: '#ffffff',
                              color: '#334155',
                              cursor: 'pointer',
                              width: 'fit-content'
                            }}
                          >
                            <option value="PENDING">PENDING</option>
                            <option value="PROCESSING">PROCESSING</option>
                            <option value="DISPATCHED">DISPATCHED</option>
                            <option value="DELIVERED">DELIVERED</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                        </div>
                      </td>

                      {/* Tracking ID */}
                      <td style={{ padding: '0.75rem 0.95rem', verticalAlign: 'top' }}>
                        {order.tracking_number ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', background: '#f5f3ff', border: '1px solid #ddd6fe', padding: '0.2rem 0.5rem', borderRadius: '4px', width: 'fit-content' }}>
                            <Truck size={12} color="#7c3aed" />
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#6d28d9' }}>
                              {order.tracking_number}
                            </span>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontStyle: 'italic' }}>
                            No tracking ID yet
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td style={{ padding: '0.75rem 0.95rem', verticalAlign: 'top', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '0.3rem 0.55rem', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem' }}
                            onClick={() => handleViewDetails(order.id)}
                            title="View complete order breakdown"
                          >
                            <Eye size={13} color="#0d9488" /> View
                          </button>

                          <button
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '0.3rem 0.55rem', color: '#dc2626' }}
                            onClick={() => handleDeleteOrder(order.id, order.order_number)}
                            title="Delete order"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '1.25rem',
            flexWrap: 'wrap',
            gap: '0.75rem',
            fontSize: '0.82rem',
            color: '#64748b'
          }}
        >
          <div>
            Showing {orders.length > 0 ? (page - 1) * pageSize + 1 : 0} to{' '}
            {Math.min(page * pageSize, totalOrders)} of {totalOrders} orders
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button
              className="btn btn-secondary btn-sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
            >
              <ChevronLeft size={14} /> Previous
            </button>

            <span style={{ fontWeight: 600, color: '#334155' }}>
              Page {page} of {totalPages}
            </span>

            <button
              className="btn btn-secondary btn-sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: ORDER DETAIL DRAWER / MODAL */}
      {/* ========================================================================= */}
      {showDetailModal && (
        <OrderDetailModal
          loading={detailLoading}
          order={detailOrder}
          onClose={() => setShowDetailModal(false)}
          onStatusChange={async (newStatus, trackingNumber, notes) => {
            try {
              const updated = await api.admin.updateOrderStatus(detailOrder.id, {
                status: newStatus,
                tracking_number: trackingNumber,
                notes: notes,
              });
              setDetailOrder(updated);
              setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
              loadOrderStats();
              notify(`Order ${updated.order_number} status updated to ${newStatus}`);
            } catch (err) {
              notify(err.message || 'Failed to update order status', 'error');
            }
          }}
          onDelete={() => handleDeleteOrder(detailOrder.id, detailOrder.order_number)}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: CREATE ORDER MODAL */}
      {/* ========================================================================= */}
      {showCreateModal && (
        <CreateOrderModal
          catalogMedicines={catalogMedicines}
          storesList={storesList}
          onClose={() => setShowCreateModal(false)}
          onSuccess={(created) => {
            setShowCreateModal(false);
            notify(`Order ${created.order_number} created successfully`);
            loadOrders();
            loadOrderStats();
          }}
        />
      )}
    </div>
  );
}

// ============================================================================
// SUB-COMPONENT: ORDER DETAIL MODAL
// ============================================================================
function OrderDetailModal({ loading, order, onClose, onStatusChange, onDelete }) {
  const [editStatus, setEditStatus] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (order) {
      setEditStatus(order.status || 'PENDING');
      setTrackingNumber(order.tracking_number || '');
      setNotes(order.notes || '');
    }
  }, [order]);

  const handleSaveStatus = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onStatusChange(editStatus, trackingNumber, notes);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '1rem'
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '740px',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#ffffff',
          padding: '1.75rem',
          borderRadius: 'var(--radius-lg)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            borderBottom: '1px solid #e2e8f0',
            paddingBottom: '1rem',
            marginBottom: '1.25rem'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                {order ? order.order_number : 'Order Details'}
              </h3>
              {order && (
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '0.2rem 0.55rem',
                    borderRadius: '9999px',
                    background: order.status === 'DELIVERED' ? '#dcfce7' : order.status === 'CANCELLED' ? '#fee2e2' : '#e0f2fe',
                    color: order.status === 'DELIVERED' ? '#15803d' : order.status === 'CANCELLED' ? '#b91c1c' : '#0369a1',
                    textTransform: 'uppercase'
                  }}
                >
                  {order.status}
                </span>
              )}
            </div>
            {order && (
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Placed on {new Date(order.created_at).toLocaleString('en-IN')}
              </span>
            )}
          </div>

          <button
            onClick={onClose}
            style={{
              background: '#f1f5f9',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#64748b'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {loading || !order ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="spinner" style={{ width: '32px', height: '32px', margin: '0 auto 1rem', border: '3px solid #ccfbf1', borderTopColor: '#0d9488', borderRadius: '50%' }} />
            <span style={{ color: '#64748b', fontSize: '0.88rem' }}>Loading detailed order breakdown...</span>
          </div>
        ) : (
          <div>
            {/* Grid: Customer, Origin & Shipping Details */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '1rem',
                background: '#f8fafc',
                padding: '1.25rem',
                borderRadius: 'var(--radius-md)',
                marginBottom: '1.25rem',
                border: '1px solid #e2e8f0'
              }}
            >
              <div>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  CUSTOMER INFORMATION
                </span>
                <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '1.05rem', marginTop: '0.2rem' }}>
                  {order.customer_name}
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: '0.2rem' }}>
                  ✉ {order.customer_email || 'No email provided'}
                </div>
                <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: '0.15rem' }}>
                  ☎ {order.customer_phone || 'No phone provided'}
                </div>
              </div>

              <div>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  ORIGIN & DISPENSARY
                </span>
                <div style={{ marginTop: '0.35rem' }}>
                  {order.order_source === 'DOCTOR' ? (
                    <div>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.15rem 0.45rem', borderRadius: '4px', background: '#eff6ff', color: '#1d4ed8', fontWeight: 800, fontSize: '0.72rem', border: '1px solid #bfdbfe' }}>
                        👨‍⚕️ Prescribed by Doctor
                      </span>
                      <div style={{ fontWeight: 700, color: '#1e3a8a', fontSize: '0.88rem', marginTop: '0.25rem' }}>
                        Dr. {order.doctor_name || 'Verified Physician'}
                      </div>
                      {order.doctor_registration && (
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          Reg: {order.doctor_registration}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.15rem 0.45rem', borderRadius: '4px', background: '#f8fafc', color: '#475569', fontWeight: 800, fontSize: '0.72rem', border: '1px solid #cbd5e1' }}>
                        👤 Direct Patient Self-Order
                      </span>
                    </div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.45rem', fontSize: '0.82rem', color: '#0f766e', fontWeight: 700 }}>
                    <Building size={14} /> {order.store_name || 'Central Pharmacy Warehouse'}
                  </div>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  SHIPPING & DELIVERY ADDRESS
                </span>
                <div style={{ fontSize: '0.88rem', color: '#334155', marginTop: '0.3rem', lineHeight: 1.45 }}>
                  <MapPin size={14} color="#0d9488" style={{ display: 'inline', marginRight: '0.35rem', verticalAlign: 'text-bottom' }} />
                  {order.shipping_address}
                </div>
                {order.prescription_id && (
                  <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', color: '#0d9488', fontWeight: 700 }}>
                    <FileText size={13} /> Linked to Prescription Record: #{order.prescription_id.substring(0, 8)}
                  </div>
                )}
              </div>
            </div>

            {/* Itemized Medicine Bill Table */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Receipt size={16} color="#0d9488" /> Prescribed Pharmaceutical Items
              </div>
              <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                      <th style={{ padding: '0.6rem 0.85rem', textAlign: 'left' }}>Item Description</th>
                      <th style={{ padding: '0.6rem 0.85rem', textAlign: 'left' }}>Dosage & Strength</th>
                      <th style={{ padding: '0.6rem 0.85rem', textAlign: 'left' }}>Batch #</th>
                      <th style={{ padding: '0.6rem 0.85rem', textAlign: 'center' }}>Qty</th>
                      <th style={{ padding: '0.6rem 0.85rem', textAlign: 'right' }}>Unit Price</th>
                      <th style={{ padding: '0.6rem 0.85rem', textAlign: 'right' }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items?.map((item) => (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '0.6rem 0.85rem', fontWeight: 700, color: '#0f172a' }}>
                          {item.medicine_name}
                        </td>
                        <td style={{ padding: '0.6rem 0.85rem', color: '#475569' }}>
                          {item.dosage_form || 'Formulation'} {item.strength ? `(${item.strength})` : ''}
                        </td>
                        <td style={{ padding: '0.6rem 0.85rem', color: '#64748b', fontSize: '0.78rem' }}>
                          {item.batch_number || 'Default lot'}
                        </td>
                        <td style={{ padding: '0.6rem 0.85rem', textAlign: 'center', fontWeight: 700 }}>
                          {item.quantity}
                        </td>
                        <td style={{ padding: '0.6rem 0.85rem', textAlign: 'right', color: '#475569' }}>
                          ₹{item.unit_price?.toFixed(2)}
                        </td>
                        <td style={{ padding: '0.6rem 0.85rem', textAlign: 'right', fontWeight: 800, color: '#0f172a' }}>
                          ₹{item.total_price?.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={{ background: '#fafafa', borderTop: '2px solid #e2e8f0' }}>
                      <td colSpan="5" style={{ padding: '0.65rem 0.85rem', textAlign: 'right', fontWeight: 700, color: '#475569' }}>
                        Grand Total Payable:
                      </td>
                      <td style={{ padding: '0.65rem 0.85rem', textAlign: 'right', fontWeight: 900, color: '#0d9488', fontSize: '1rem' }}>
                        ₹{order.total_amount?.toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Logistics & Lifecycle Status Updater Form */}
            <form
              onSubmit={handleSaveStatus}
              style={{
                background: '#f8fafc',
                border: '1.5px solid #ccfbf1',
                borderRadius: 'var(--radius-md)',
                padding: '1.25rem',
                marginBottom: '1rem'
              }}
            >
              <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f766e', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Truck size={16} /> Update Logistics & Order Status
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>
                    Order Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="input"
                    style={{ width: '100%', fontSize: '0.85rem' }}
                  >
                    <option value="PENDING">PENDING — Waiting Pharmacist Review</option>
                    <option value="PROCESSING">PROCESSING — Packing In Warehouse</option>
                    <option value="DISPATCHED">DISPATCHED — In Transit via Courier</option>
                    <option value="DELIVERED">DELIVERED — Successfully Handed Over</option>
                    <option value="CANCELLED">CANCELLED — Order Voided</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>
                    Courier Tracking ID
                  </label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. BLUEDART-KOL-78129"
                    className="input"
                    style={{ width: '100%', fontSize: '0.85rem' }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>
                  Internal Dispatch Notes / Instructions
                </label>
                <textarea
                  rows="2"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Notes on cold storage, packaging integrity, or delivery confirmation..."
                  className="input"
                  style={{ width: '100%', fontSize: '0.85rem', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onDelete}
                  style={{ color: '#dc2626' }}
                >
                  <Trash2 size={13} /> Delete Order
                </button>

                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={saving}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Check size={14} /> {saving ? 'Saving...' : 'Save Logistics Update'}
                </button>
              </div>
            </form>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button className="btn btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// SUB-COMPONENT: CREATE ORDER MODAL
// ============================================================================
function CreateOrderModal({ catalogMedicines = [], storesList = [], onClose, onSuccess }) {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [storeId, setStoreId] = useState('');
  const [orderSource, setOrderSource] = useState('PATIENT');
  const [doctorName, setDoctorName] = useState('');
  const [doctorRegistration, setDoctorRegistration] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [paymentStatus, setPaymentStatus] = useState('PAID');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Line items state
  const [items, setItems] = useState([
    {
      medicine_id: '',
      medicine_name: '',
      dosage_form: 'Tablet',
      strength: '',
      batch_number: '',
      quantity: 1,
      unit_price: 0.0,
    }
  ]);

  // Handle select medicine from catalog
  const handleSelectMedicine = (index, medicineId) => {
    const med = catalogMedicines.find((m) => m.id === medicineId);
    if (!med) return;
    const newItems = [...items];
    newItems[index] = {
      ...newItems[index],
      medicine_id: med.id,
      medicine_name: med.brand_name,
      dosage_form: med.dosage_form || 'Tablet',
      strength: med.strength || '',
      unit_price: med.unit_price || 0.0,
      batch_number: med.batches?.[0]?.batch_number || `BT-${med.id.slice(-3)}-01`
    };
    setItems(newItems);
  };

  const handleUpdateItem = (index, field, value) => {
    const newItems = [...items];
    newItems[index] = {
      ...newItems[index],
      [field]: field === 'quantity' ? Math.max(1, parseInt(value) || 1) : field === 'unit_price' ? parseFloat(value) || 0 : value
    };
    setItems(newItems);
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        medicine_id: '',
        medicine_name: '',
        dosage_form: 'Tablet',
        strength: '',
        batch_number: '',
        quantity: 1,
        unit_price: 0.0,
      }
    ]);
  };

  const handleRemoveItem = (index) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Calculate live total
  const totalAmount = items.reduce((sum, item) => sum + (item.quantity * (item.unit_price || 0)), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!customerName.trim() || !shippingAddress.trim()) {
      alert('Please fill out Customer Name and Shipping Address');
      return;
    }

    const validItems = items.filter((it) => it.medicine_name.trim().length > 0);
    if (validItems.length === 0) {
      alert('Please add at least one medicine item to the order');
      return;
    }

    setSubmitting(true);
    try {
      const selectedStore = storesList.find((s) => s.id === storeId);
      const payload = {
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim() || null,
        customer_phone: customerPhone.trim() || null,
        shipping_address: shippingAddress.trim(),
        store_id: storeId || null,
        store_name: selectedStore ? selectedStore.name : null,
        order_source: orderSource,
        doctor_name: orderSource === 'DOCTOR' ? (doctorName.trim() || 'Verified Physician') : null,
        doctor_registration: orderSource === 'DOCTOR' ? (doctorRegistration.trim() || null) : null,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        notes: notes.trim() || null,
        items: validItems.map((it) => ({
          medicine_id: it.medicine_id || null,
          medicine_name: it.medicine_name.trim(),
          dosage_form: it.dosage_form || null,
          strength: it.strength || null,
          batch_number: it.batch_number || null,
          quantity: it.quantity,
          unit_price: it.unit_price
        }))
      };

      const res = await api.admin.createOrder(payload);
      onSuccess(res);
    } catch (err) {
      alert(err.message || 'Failed to create order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '1rem'
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '800px',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#ffffff',
          padding: '1.75rem',
          borderRadius: 'var(--radius-lg)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
          <h3 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShoppingBag size={20} color="#0d9488" /> Create Pharmaceutical Fulfillment Order
          </h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Dispensary & Order Origin Assignment */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 'var(--radius-md)',
              padding: '1rem',
              marginBottom: '1.25rem'
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', alignItems: 'center' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                  <Building size={14} style={{ display: 'inline', marginRight: '0.3rem', verticalAlign: 'text-bottom' }} />
                  Fulfilling Dispensary / Store
                </label>
                <select
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value)}
                  className="input"
                  style={{ width: '100%', fontSize: '0.85rem' }}
                >
                  <option value="">-- Central Distribution Warehouse --</option>
                  {storesList.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.city} • {st.name} ({st.type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                  Order Origin
                </label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setOrderSource('PATIENT')}
                    style={{
                      flex: 1,
                      padding: '0.45rem 0.65rem',
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: orderSource === 'PATIENT' ? '2px solid #0d9488' : '1px solid #cbd5e1',
                      background: orderSource === 'PATIENT' ? '#f0fdfa' : '#ffffff',
                      color: orderSource === 'PATIENT' ? '#0f766e' : '#475569'
                    }}
                  >
                    👤 Patient Direct
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderSource('DOCTOR')}
                    style={{
                      flex: 1,
                      padding: '0.45rem 0.65rem',
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: orderSource === 'DOCTOR' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                      background: orderSource === 'DOCTOR' ? '#eff6ff' : '#ffffff',
                      color: orderSource === 'DOCTOR' ? '#1d4ed8' : '#475569'
                    }}
                  >
                    👨‍⚕️ Doctor Rx
                  </button>
                </div>
              </div>
            </div>

            {orderSource === 'DOCTOR' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', marginTop: '0.85rem', paddingTop: '0.85rem', borderTop: '1px dashed #cbd5e1' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#1e40af', marginBottom: '0.25rem' }}>
                    Prescribing Doctor Full Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Dr. Ananya Sharma, MD"
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    className="input"
                    style={{ width: '100%', fontSize: '0.85rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#1e40af', marginBottom: '0.25rem' }}>
                    Medical Registration Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MMC-2018-9941"
                    value={doctorRegistration}
                    onChange={(e) => setDoctorRegistration(e.target.value)}
                    className="input"
                    style={{ width: '100%', fontSize: '0.85rem' }}
                  />
                </div>
              </div>
            )}
          </div>
          {/* Customer Details Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem', marginBottom: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                Customer Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rahul Sharma"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="input"
                style={{ width: '100%', fontSize: '0.85rem' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                Email Address
              </label>
              <input
                type="email"
                placeholder="e.g. rahul@example.com"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="input"
                style={{ width: '100%', fontSize: '0.85rem' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                Phone Number
              </label>
              <input
                type="tel"
                placeholder="e.g. +91 98765 43210"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="input"
                style={{ width: '100%', fontSize: '0.85rem' }}
              />
            </div>
          </div>

          {/* Shipping Address */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
              Shipping / Delivery Address *
            </label>
            <textarea
              required
              rows="2"
              placeholder="Full delivery address with city, state, pin code..."
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              className="input"
              style={{ width: '100%', fontSize: '0.85rem', resize: 'vertical' }}
            />
          </div>

          {/* Payment Method & Status */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', marginBottom: '1.25rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="input"
                style={{ width: '100%', fontSize: '0.85rem' }}
              >
                <option value="UPI">UPI (GooglePay / PhonePe / Paytm)</option>
                <option value="ONLINE">Online Net Banking / Debit Card</option>
                <option value="COD">Cash On Delivery (COD)</option>
                <option value="INSURANCE">Health Insurance Direct Settle</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
                Payment Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="input"
                style={{ width: '100%', fontSize: '0.85rem' }}
              >
                <option value="PAID">PAID — Confirmed Received</option>
                <option value="PENDING">PENDING — Collect On Delivery</option>
                <option value="REFUNDED">REFUNDED</option>
              </select>
            </div>
          </div>

          {/* Order Items Builder */}
          <div style={{ marginBottom: '1.25rem', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                Medicine Line Items ({items.length})
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleAddItem}
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
              >
                <Plus size={13} /> Add Another Item
              </button>
            </div>

            {items.map((item, idx) => (
              <div
                key={idx}
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.85rem',
                  marginBottom: '0.65rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b' }}>
                    ITEM #{idx + 1}
                  </span>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.5rem' }}>
                  {/* Select from catalog if available */}
                  {catalogMedicines.length > 0 && (
                    <div style={{ gridColumn: 'span 2' }}>
                      <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#475569', marginBottom: '0.2rem' }}>
                        Quick Select Catalog Formulation
                      </label>
                      <select
                        value={item.medicine_id}
                        onChange={(e) => handleSelectMedicine(idx, e.target.value)}
                        className="input"
                        style={{ width: '100%', fontSize: '0.8rem' }}
                      >
                        <option value="">-- Choose from Catalog or Type Custom Below --</option>
                        {catalogMedicines.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.brand_name} ({m.strength}) — ₹{m.unit_price} / unit
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#475569', marginBottom: '0.2rem' }}>
                      Medicine Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Augmentin 625 Duo"
                      value={item.medicine_name}
                      onChange={(e) => handleUpdateItem(idx, 'medicine_name', e.target.value)}
                      className="input"
                      style={{ width: '100%', fontSize: '0.8rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#475569', marginBottom: '0.2rem' }}>
                      Strength / Dosage
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 625mg"
                      value={item.strength}
                      onChange={(e) => handleUpdateItem(idx, 'strength', e.target.value)}
                      className="input"
                      style={{ width: '100%', fontSize: '0.8rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#475569', marginBottom: '0.2rem' }}>
                      Batch Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. BT-001-01"
                      value={item.batch_number}
                      onChange={(e) => handleUpdateItem(idx, 'batch_number', e.target.value)}
                      className="input"
                      style={{ width: '100%', fontSize: '0.8rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#475569', marginBottom: '0.2rem' }}>
                      Quantity *
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={item.quantity}
                      onChange={(e) => handleUpdateItem(idx, 'quantity', e.target.value)}
                      className="input"
                      style={{ width: '100%', fontSize: '0.8rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#475569', marginBottom: '0.2rem' }}>
                      Unit Price (₹) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={item.unit_price}
                      onChange={(e) => handleUpdateItem(idx, 'unit_price', e.target.value)}
                      className="input"
                      style={{ width: '100%', fontSize: '0.8rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#475569', marginBottom: '0.2rem' }}>
                      Line Total
                    </label>
                    <div style={{ padding: '0.45rem', fontWeight: 800, color: '#0d9488', fontSize: '0.85rem' }}>
                      ₹{(item.quantity * (item.unit_price || 0)).toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Notes */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '0.3rem' }}>
              Order Notes / Delivery Instructions
            </label>
            <textarea
              rows="2"
              placeholder="Special fulfillment or packing instructions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input"
              style={{ width: '100%', fontSize: '0.85rem', resize: 'vertical' }}
            />
          </div>

          {/* Total & Submit */}
          <div
            style={{
              background: '#f0fdfa',
              border: '1px solid #ccfbf1',
              padding: '1rem',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1.25rem'
            }}
          >
            <div>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f766e', textTransform: 'uppercase' }}>
                Total Order Value
              </span>
              <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0f766e' }}>
                ₹{totalAmount.toFixed(2)}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Creating Order...' : 'Create & Submit Order'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
