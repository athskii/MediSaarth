import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Shield,
  Pill,
  Package,
  AlertTriangle,
  Clock,
  CheckCircle,
  XCircle,
  Plus,
  Search,
  Filter,
  ArrowUpDown,
  Download,
  Upload,
  RefreshCw,
  Edit,
  Trash2,
  Archive,
  Eye,
  History,
  FileSpreadsheet,
  Layers,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  Sparkles,
  ExternalLink,
  Check,
  X,
  Stethoscope,
  Info,
  Calendar,
  Truck,
  ShoppingBag,
  Building
} from 'lucide-react';
import OrdersManagementView from '../components/admin/OrdersManagementView';
import StoresManagementView from '../components/admin/StoresManagementView';
import StorePortalView from './StorePortalView';

export default function AdminDashboardView() {
  const { user, isAdmin } = useAuth();

  // Active view tab inside Admin Portal
  const [activeAdminTab, setActiveAdminTab] = useState('stores'); // 'stores' | 'orders' | 'catalog' | 'overview' | 'inventory' | 'generics' | 'audit' | 'doctors'
  const [previewStoreId, setPreviewStoreId] = useState(null);

  // Overview KPIs
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [orderStats, setOrderStats] = useState(null);

  // Medicines Table State
  const [medicines, setMedicines] = useState([]);
  const [totalMedicines, setTotalMedicines] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [tableLoading, setTableLoading] = useState(false);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [dosageFilter, setDosageFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [verificationFilter, setVerificationFilter] = useState('all');
  const [stockStatusFilter, setStockStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('brand_name');
  const [sortDir, setSortDir] = useState('asc');

  // Modals & Panels
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState(null); // null = Add, obj = Edit
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailMedicine, setDetailMedicine] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchMedicine, setBatchMedicine] = useState(null);

  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  // Audit Logs Tab
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // Global Batches Tab
  const [globalBatches, setGlobalBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [batchFilterType, setBatchFilterType] = useState('all'); // 'all' | 'low_stock' | 'expired' | 'nearing_expiry'

  // Generic Alternatives Tab
  const [selectedMedForGenerics, setSelectedMedForGenerics] = useState(null);
  const [genericAlternativesData, setGenericAlternativesData] = useState(null);
  const [genericsLoading, setGenericsLoading] = useState(false);

  // Doctor Verifications Tab (preserved)
  const [pendingDoctors, setPendingDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(false);

  // Notification Toast
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: '' }

  const notify = (message, type = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4500);
  };

  // Load Overview Metrics
  const loadOverviewStats = async () => {
    setStatsLoading(true);
    try {
      const [overviewData, ordersData] = await Promise.allSettled([
        api.admin.getOverview(),
        api.admin.getOrderStats(),
      ]);
      if (overviewData.status === 'fulfilled') setStats(overviewData.value);
      if (ordersData.status === 'fulfilled') setOrderStats(ordersData.value);
    } catch (err) {
      console.error('Failed to load admin stats:', err);
    } finally {
      setStatsLoading(false);
    }
  };

  // Load Medicines Catalog Table
  const loadMedicines = async () => {
    setTableLoading(true);
    try {
      const res = await api.admin.getMedicines({
        search: searchTerm,
        dosage_form: dosageFilter,
        status: statusFilter,
        verification_status: verificationFilter,
        stock_status: stockStatusFilter,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: pageSize,
      });
      setMedicines(res.items || []);
      setTotalMedicines(res.total || 0);
      setTotalPages(res.total_pages || 1);
    } catch (err) {
      console.error('Failed to load medicines:', err);
      notify(err.message, 'error');
    } finally {
      setTableLoading(false);
    }
  };

  // Load Global Batches
  const loadGlobalBatches = async () => {
    setBatchesLoading(true);
    try {
      const params = {};
      if (batchFilterType === 'low_stock') params.low_stock_only = true;
      if (batchFilterType === 'expired') params.expired_only = true;
      if (batchFilterType === 'nearing_expiry') params.nearing_expiry_only = true;
      const data = await api.admin.getBatches(params);
      setGlobalBatches(data || []);
    } catch (err) {
      console.error('Failed to load batches:', err);
    } finally {
      setBatchesLoading(false);
    }
  };

  // Load Audit History Logs
  const loadAuditLogs = async () => {
    setAuditLoading(true);
    try {
      const data = await api.admin.getAuditLogs({ limit: 100 });
      setAuditLogs(data || []);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setAuditLoading(false);
    }
  };

  // Load Doctor Verifications
  const loadPendingDoctors = async () => {
    setDoctorsLoading(true);
    try {
      const data = await api.admin.getPendingDoctors();
      setPendingDoctors(data || []);
    } catch (err) {
      console.error('Failed to load pending doctors:', err);
    } finally {
      setDoctorsLoading(false);
    }
  };

  useEffect(() => {
    loadOverviewStats();
  }, []);

  useEffect(() => {
    if (activeAdminTab === 'catalog') {
      loadMedicines();
    } else if (activeAdminTab === 'inventory') {
      loadGlobalBatches();
    } else if (activeAdminTab === 'audit') {
      loadAuditLogs();
    } else if (activeAdminTab === 'doctors') {
      loadPendingDoctors();
    }
  }, [activeAdminTab, page, pageSize, sortBy, sortDir, dosageFilter, statusFilter, verificationFilter, stockStatusFilter, batchFilterType]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeAdminTab === 'catalog') {
        setPage(1);
        loadMedicines();
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Handle Medicine Detail View
  const handleOpenDetail = async (medicineId) => {
    setDetailLoading(true);
    setShowDetailModal(true);
    try {
      const data = await api.admin.getMedicineDetail(medicineId);
      setDetailMedicine(data);
    } catch (err) {
      notify(err.message, 'error');
      setShowDetailModal(false);
    } finally {
      setDetailLoading(false);
    }
  };

  // Handle Archive / Restore
  const handleToggleArchive = async (medicine) => {
    try {
      const res = await api.admin.toggleArchive(medicine.id);
      notify(`${medicine.brand_name} is now ${res.is_active ? 'Active' : 'Archived'}.`);
      loadMedicines();
      loadOverviewStats();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // Handle Verification Status change
  const handleChangeVerification = async (medicineId, newStatus) => {
    try {
      await api.admin.updateVerification(medicineId, newStatus);
      notify(`Verification updated to ${newStatus}.`);
      loadMedicines();
      if (detailMedicine?.medicine?.id === medicineId) {
        handleOpenDetail(medicineId);
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // Handle CSV Export
  const handleExportCsv = async () => {
    try {
      notify('Exporting medicine records...', 'success');
      await api.admin.downloadExportCsv();
      notify('Export complete! Download started.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // Handle CSV Import
  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!importFile) {
      notify('Please select a CSV file first.', 'error');
      return;
    }
    setImporting(true);
    try {
      const res = await api.admin.importCsv(importFile);
      setImportResult(res);
      notify(`Imported successfully: ${res.created_count} created, ${res.updated_count} updated.`);
      loadMedicines();
      loadOverviewStats();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setImporting(false);
    }
  };

  // Open Generics for specific medicine
  const handleInspectGenerics = async (med) => {
    setSelectedMedForGenerics(med);
    setActiveAdminTab('generics');
    setGenericsLoading(true);
    try {
      const data = await api.admin.getAlternatives(med.id);
      setGenericAlternativesData(data);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setGenericsLoading(false);
    }
  };

  // Handle Doctor Verification
  const handleVerifyDoctor = async (doctorId, status, reason = '') => {
    try {
      await api.admin.verifyDoctor(doctorId, { status, rejection_reason: reason });
      notify(`Doctor application ${status.toLowerCase()} successfully.`);
      loadPendingDoctors();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="fade-in" style={{ paddingBottom: '3rem' }}>
      {/* Toast Feedback */}
      {feedback && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            zIndex: 1000,
            background: feedback.type === 'error' ? '#ef4444' : '#0d9488',
            color: '#ffffff',
            padding: '0.85rem 1.4rem',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-lg)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            fontWeight: 600,
            fontSize: '0.9rem',
            animation: 'fadeIn 0.2s ease-in-out'
          }}
        >
          {feedback.type === 'error' ? <XCircle size={18} /> : <CheckCircle size={18} />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Top Header & Platform Actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.25rem' }}>
            <span
              style={{
                background: '#7c3aed',
                color: '#ffffff',
                padding: '0.2rem 0.6rem',
                borderRadius: '9999px',
                fontSize: '0.72rem',
                fontWeight: 700,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <Shield size={12} /> Root Administration
            </span>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Connected to Production SQLite Formulary Engine
            </span>
          </div>
          <h2 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
            Medicine Management & Clinical Formulary
          </h2>
          <p style={{ fontSize: '0.9rem', color: '#64748b', marginTop: '0.3rem' }}>
            Comprehensive administration of pharmaceuticals, batch inventories, bioequivalent mappings, CSV pipelines, and regulatory audits.
          </p>
        </div>

        {/* Global Action Buttons */}
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              loadOverviewStats();
              if (activeAdminTab === 'catalog') loadMedicines();
              if (activeAdminTab === 'inventory') loadGlobalBatches();
              if (activeAdminTab === 'audit') loadAuditLogs();
            }}
            title="Refresh database records"
          >
            <RefreshCw size={14} /> Refresh
          </button>

          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setImportFile(null);
              setImportResult(null);
              setShowImportModal(true);
            }}
          >
            <Upload size={14} /> Import CSV
          </button>

          <button className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
            <Download size={14} /> Export CSV
          </button>

          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditingMedicine(null);
              setShowAddEditModal(true);
            }}
            style={{ fontWeight: 700 }}
          >
            <Plus size={15} /> Add Medicine
          </button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          borderBottom: '1px solid #e2e8f0',
          marginBottom: '1.75rem',
          overflowX: 'auto',
          paddingBottom: '0.25rem'
        }}
      >
        <button
          className={`btn btn-sm ${activeAdminTab === 'stores' && !previewStoreId ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => { setActiveAdminTab('stores'); setPreviewStoreId(null); }}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}
        >
          <Building size={15} /> Store Accounts & Logins
        </button>

        <button
          className={`btn btn-sm ${activeAdminTab === 'orders' && !previewStoreId ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => { setActiveAdminTab('orders'); setPreviewStoreId(null); }}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <ShoppingBag size={15} /> Orders & Fulfillment ({orderStats?.total_orders ?? '—'})
          {orderStats?.pending_orders > 0 && (
            <span style={{ background: '#f59e0b', color: '#ffffff', borderRadius: '9999px', padding: '0.1rem 0.45rem', fontSize: '0.7rem' }}>
              {orderStats.pending_orders} pending
            </span>
          )}
        </button>

        <button
          className={`btn btn-sm ${activeAdminTab === 'catalog' && !previewStoreId ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => { setActiveAdminTab('catalog'); setPreviewStoreId(null); }}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <Pill size={15} /> All Medicines ({totalMedicines})
        </button>

        <button
          className={`btn btn-sm ${activeAdminTab === 'overview' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveAdminTab('overview')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <Layers size={15} /> Medicine Overview & KPIs
        </button>

        <button
          className={`btn btn-sm ${activeAdminTab === 'inventory' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveAdminTab('inventory')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <Package size={15} /> Batch Inventory Management
          {stats?.low_stock_products > 0 && (
            <span style={{ background: '#f59e0b', color: '#ffffff', borderRadius: '9999px', padding: '0.1rem 0.45rem', fontSize: '0.7rem' }}>
              {stats.low_stock_products}
            </span>
          )}
        </button>

        <button
          className={`btn btn-sm ${activeAdminTab === 'generics' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveAdminTab('generics')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <TrendingDown size={15} /> Generic Alternatives Matrix
        </button>

        <button
          className={`btn btn-sm ${activeAdminTab === 'audit' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveAdminTab('audit')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <History size={15} /> Audit History
        </button>

        <button
          className={`btn btn-sm ${activeAdminTab === 'doctors' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveAdminTab('doctors')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <Stethoscope size={15} /> Doctor Credential Queue
          {pendingDoctors.length > 0 && (
            <span style={{ background: '#dc2626', color: '#ffffff', borderRadius: '9999px', padding: '0.1rem 0.45rem', fontSize: '0.7rem' }}>
              {pendingDoctors.length}
            </span>
          )}
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 1. MEDICINE OVERVIEW KPI WIDGETS (ALWAYS ACCESSIBLE OR ON OVERVIEW TAB) */}
      {/* ========================================================================= */}
      {(activeAdminTab === 'overview' || activeAdminTab === 'catalog') && stats && (
        <div style={{ marginBottom: '1.75rem' }}>
          <div className="grid-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            {/* Total Medicines */}
            <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #0d9488' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Total Medicines
                </span>
                <Pill size={18} color="#0d9488" />
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '0.3rem' }}>
                {stats.total_medicines}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                {stats.total_batches} registered batches
              </div>
            </div>

            {/* Available Products */}
            <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #10b981' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Available Products
                </span>
                <CheckCircle size={18} color="#10b981" />
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669', marginTop: '0.3rem' }}>
                {stats.available_products}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                Active in CDSCO formulary
              </div>
            </div>

            {/* Unavailable / Archived Products */}
            <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #64748b' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Unavailable / Archived
                </span>
                <Archive size={18} color="#64748b" />
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#475569', marginTop: '0.3rem' }}>
                {stats.unavailable_products}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                Deactivated from prescribing
              </div>
            </div>

            {/* Low Stock Alert */}
            <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #f59e0b' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Low Stock Products
                </span>
                <AlertTriangle size={18} color="#f59e0b" />
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#d97706', marginTop: '0.3rem' }}>
                {stats.low_stock_products}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                Stock ≤ reorder threshold
              </div>
            </div>

            {/* Expired Batches */}
            <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #ef4444' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Expired Batches
                </span>
                <XCircle size={18} color="#ef4444" />
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#dc2626', marginTop: '0.3rem' }}>
                {stats.expired_batches}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                Blocked from dispensing
              </div>
            </div>

            {/* Batches Nearing Expiry */}
            <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid #8b5cf6' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Expiring in 60 Days
                </span>
                <Clock size={18} color="#8b5cf6" />
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#7c3aed', marginTop: '0.3rem' }}>
                {stats.nearing_expiry_batches}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                {stats.total_stock_units.toLocaleString()} total units
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Overview Tab: Pharmaceutical Orders Snapshot */}
      {activeAdminTab === 'overview' && (
        <div style={{ marginBottom: '1.75rem' }}>
          <div className="card" style={{ padding: '1.5rem', borderLeft: '4px solid #7c3aed' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ShoppingBag size={20} color="#7c3aed" /> Pharmaceutical Orders & Fulfillment Snapshot
                </h3>
                <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                  Live customer orders, warehouse dispatch progress, and gross pharmacy fulfillment revenue
                </span>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setActiveAdminTab('orders')}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: '#7c3aed', borderColor: '#7c3aed' }}
              >
                Go to Orders Management <ChevronRight size={15} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem' }}>
              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b' }}>TOTAL ORDERS</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', marginTop: '0.2rem' }}>
                  {orderStats?.total_orders ?? '—'}
                </div>
              </div>

              <div style={{ background: '#fef3c7', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #fde68a' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#b45309' }}>PENDING REVIEW</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#92400e', marginTop: '0.2rem' }}>
                  {orderStats?.pending_orders ?? '—'}
                </div>
              </div>

              <div style={{ background: '#e0f2fe', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #bae6fd' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0369a1' }}>IN PROCESSING</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#075985', marginTop: '0.2rem' }}>
                  {orderStats?.processing_orders ?? '—'}
                </div>
              </div>

              <div style={{ background: '#ede9fe', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #ddd6fe' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#6d28d9' }}>DISPATCHED / TRANSIT</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#5b21b6', marginTop: '0.2rem' }}>
                  {orderStats?.dispatched_orders ?? '—'}
                </div>
              </div>

              <div style={{ background: '#dcfce7', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #bbf7d0' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#15803d' }}>DELIVERED SUCCESS</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#166534', marginTop: '0.2rem' }}>
                  {orderStats?.delivered_orders ?? '—'}
                </div>
              </div>

              <div style={{ background: '#fce7f3', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #fbcfe8' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#be185d' }}>GROSS REVENUE</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#9d174d', marginTop: '0.2rem' }}>
                  ₹{orderStats?.total_revenue?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? '0.00'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: ALL MEDICINES CATALOG (SEARCHABLE, FILTERABLE, SORTABLE TABLE) */}
      {/* ========================================================================= */}
      {activeAdminTab === 'catalog' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          {/* Controls Bar */}
          <div
            style={{
              display: 'flex',
              gap: '0.75rem',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1rem',
              flexWrap: 'wrap'
            }}
          >
            {/* Search Input */}
            <div style={{ position: 'relative', flex: '1 1 280px', minWidth: '240px' }}>
              <Search
                size={16}
                color="#94a3b8"
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                placeholder="Search brand, generic, salt, manufacturer, GTIN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem 0.5rem 2.2rem',
                  fontSize: '0.88rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid #cbd5e1',
                  outline: 'none'
                }}
              />
            </div>

            {/* Filter Dropdowns */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              >
                <option value="all">Status: All</option>
                <option value="active">Active Only</option>
                <option value="archived">Archived Only</option>
              </select>

              {/* Verification Filter */}
              <select
                value={verificationFilter}
                onChange={(e) => {
                  setVerificationFilter(e.target.value);
                  setPage(1);
                }}
                style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              >
                <option value="all">Verification: All</option>
                <option value="VERIFIED">Verified</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="PENDING_VERIFICATION">Pending</option>
                <option value="REJECTED">Rejected</option>
              </select>

              {/* Stock Filter */}
              <select
                value={stockStatusFilter}
                onChange={(e) => {
                  setStockStatusFilter(e.target.value);
                  setPage(1);
                }}
                style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              >
                <option value="all">Stock: All</option>
                <option value="low_stock">Low Stock Only</option>
                <option value="out_of_stock">Out of Stock</option>
                <option value="expired">Has Expired Batch</option>
              </select>

              {/* Dosage Form Filter */}
              <select
                value={dosageFilter}
                onChange={(e) => {
                  setDosageFilter(e.target.value);
                  setPage(1);
                }}
                style={{ padding: '0.5rem 0.75rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              >
                <option value="all">Form: All</option>
                <option value="Tablet">Tablet</option>
                <option value="Capsule">Capsule</option>
                <option value="Syrup">Syrup</option>
                <option value="Injection">Injection</option>
                <option value="Suspension">Suspension</option>
              </select>

              {/* Items Per Page */}
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                style={{ padding: '0.5rem 0.6rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              >
                <option value="10">10 / page</option>
                <option value="15">15 / page</option>
                <option value="25">25 / page</option>
                <option value="50">50 / page</option>
              </select>
            </div>
          </div>

          {/* Table Container */}
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                  <th
                    style={{ padding: '0.75rem 1rem', cursor: 'pointer' }}
                    onClick={() => {
                      setSortBy('brand_name');
                      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      Medicine / Brand <ArrowUpDown size={12} />
                    </div>
                  </th>
                  <th style={{ padding: '0.75rem 1rem' }}>Generic Name & Salt</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Strength & Form</th>
                  <th
                    style={{ padding: '0.75rem 1rem', cursor: 'pointer' }}
                    onClick={() => {
                      setSortBy('manufacturer');
                      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      Manufacturer <ArrowUpDown size={12} />
                    </div>
                  </th>
                  <th
                    style={{ padding: '0.75rem 1rem', cursor: 'pointer' }}
                    onClick={() => {
                      setSortBy('unit_price');
                      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      MRP / Unit Price <ArrowUpDown size={12} />
                    </div>
                  </th>
                  <th
                    style={{ padding: '0.75rem 1rem', cursor: 'pointer' }}
                    onClick={() => {
                      setSortBy('stock');
                      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      Stock Level <ArrowUpDown size={12} />
                    </div>
                  </th>
                  <th style={{ padding: '0.75rem 1rem' }}>Verification</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {tableLoading ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '3rem' }}>
                      <RefreshCw size={24} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />
                      <div style={{ marginTop: '0.5rem', color: '#64748b' }}>Loading medicines...</div>
                    </td>
                  </tr>
                ) : medicines.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                      <Pill size={36} color="#cbd5e1" style={{ marginBottom: '0.5rem' }} />
                      <div>No medicines found matching the current search & filters.</div>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setSearchTerm('');
                          setDosageFilter('all');
                          setStatusFilter('all');
                          setVerificationFilter('all');
                          setStockStatusFilter('all');
                        }}
                        style={{ marginTop: '0.75rem' }}
                      >
                        Reset All Filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  medicines.map((med) => {
                    const isLowStock = med.has_low_stock || med.total_stock <= 20;
                    const isOutOfStock = med.total_stock === 0;

                    return (
                      <tr
                        key={med.id}
                        style={{
                          borderBottom: '1px solid #f1f5f9',
                          background: !med.is_active ? '#fafafa' : '#ffffff',
                          opacity: !med.is_active ? 0.75 : 1
                        }}
                      >
                        {/* Medicine Name / Brand */}
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.88rem' }}>
                            {med.brand_name}
                          </div>
                          <div style={{ display: 'flex', gap: '0.3rem', marginTop: '0.15rem' }}>
                            {med.prescription_required ? (
                              <span style={{ fontSize: '0.68rem', background: '#fee2e2', color: '#b91c1c', padding: '0.1rem 0.35rem', borderRadius: '4px', fontWeight: 700 }}>
                                Rx
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.68rem', background: '#dcfce7', color: '#15803d', padding: '0.1rem 0.35rem', borderRadius: '4px', fontWeight: 700 }}>
                                OTC
                              </span>
                            )}
                            {med.gtin && (
                              <span style={{ fontSize: '0.68rem', color: '#64748b' }}>
                                GTIN: {med.gtin}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Generic Name & Salt */}
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <div style={{ color: '#0f766e', fontWeight: 600 }}>{med.generic_name}</div>
                          <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{med.composition}</div>
                        </td>

                        {/* Strength & Form */}
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <span style={{ fontWeight: 600, color: '#334155' }}>{med.strength}</span>
                          <span style={{ color: '#64748b', fontSize: '0.76rem', display: 'block' }}>{med.dosage_form}</span>
                        </td>

                        {/* Manufacturer */}
                        <td style={{ padding: '0.75rem 1rem', color: '#334155' }}>
                          {med.manufacturer}
                        </td>

                        {/* Price */}
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <div style={{ fontWeight: 700, color: '#059669' }}>₹{med.unit_price?.toFixed(2)} / unit</div>
                          <div style={{ fontSize: '0.74rem', color: '#64748b' }}>MRP ₹{med.mrp?.toFixed(2)} ({med.pack_size})</div>
                        </td>

                        {/* Stock */}
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '0.2rem 0.55rem',
                                borderRadius: '9999px',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                background: isOutOfStock
                                  ? '#fee2e2'
                                  : isLowStock
                                  ? '#fef3c7'
                                  : '#dcfce7',
                                color: isOutOfStock
                                  ? '#dc2626'
                                  : isLowStock
                                  ? '#d97706'
                                  : '#16a34a'
                              }}
                            >
                              {med.total_stock} units
                            </span>
                            {med.has_expired_batch && (
                              <span title="Contains expired batch!" style={{ color: '#dc2626' }}>
                                <AlertTriangle size={14} />
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            {med.batch_count} {med.batch_count === 1 ? 'batch' : 'batches'}
                          </span>
                        </td>

                        {/* Verification Status */}
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <span
                            style={{
                              padding: '0.2rem 0.55rem',
                              borderRadius: '9999px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              background:
                                med.verification_status === 'VERIFIED'
                                  ? '#ccfbf1'
                                  : med.verification_status === 'UNDER_REVIEW'
                                  ? '#fef3c7'
                                  : '#fee2e2',
                              color:
                                med.verification_status === 'VERIFIED'
                                  ? '#0f766e'
                                  : med.verification_status === 'UNDER_REVIEW'
                                  ? '#b45309'
                                  : '#b91c1c'
                            }}
                          >
                            {med.verification_status || 'VERIFIED'}
                          </span>
                        </td>

                        {/* Status (Active / Archived) */}
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <span
                            style={{
                              padding: '0.2rem 0.5rem',
                              borderRadius: '4px',
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              background: med.is_active ? '#f0fdf4' : '#f1f5f9',
                              color: med.is_active ? '#15803d' : '#64748b'
                            }}
                          >
                            {med.is_active ? 'Available' : 'Archived'}
                          </span>
                        </td>

                        {/* Actions */}
                        <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
                            {/* View Detail */}
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '0.25rem 0.45rem' }}
                              onClick={() => handleOpenDetail(med.id)}
                              title="View full pharmaceutical monograph"
                            >
                              <Eye size={13} />
                            </button>

                            {/* Edit */}
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '0.25rem 0.45rem' }}
                              onClick={() => {
                                setEditingMedicine(med);
                                setShowAddEditModal(true);
                              }}
                              title="Edit medicine formulation"
                            >
                              <Edit size={13} />
                            </button>

                            {/* Manage Batches */}
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '0.25rem 0.45rem' }}
                              onClick={() => {
                                setBatchMedicine(med);
                                setShowBatchModal(true);
                              }}
                              title="Manage batches & inventory"
                            >
                              <Package size={13} color="#0d9488" />
                            </button>

                            {/* Generic Alternatives */}
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '0.25rem 0.45rem' }}
                              onClick={() => handleInspectGenerics(med)}
                              title="Inspect generic alternatives"
                            >
                              <TrendingDown size={13} color="#2563eb" />
                            </button>

                            {/* Archive / Restore */}
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '0.25rem 0.45rem', color: med.is_active ? '#d97706' : '#16a34a' }}
                              onClick={() => handleToggleArchive(med)}
                              title={med.is_active ? 'Archive medicine' : 'Restore medicine'}
                            >
                              <Archive size={13} />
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
              marginTop: '1rem',
              flexWrap: 'wrap',
              gap: '0.5rem',
              fontSize: '0.84rem',
              color: '#64748b'
            }}
          >
            <div>
              Showing {medicines.length > 0 ? (page - 1) * pageSize + 1 : 0} to{' '}
              {Math.min(page * pageSize, totalMedicines)} of {totalMedicines} medicine records
            </div>

            <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
              <button
                className="btn btn-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft size={14} /> Previous
              </button>

              <span style={{ padding: '0 0.5rem', fontWeight: 600, color: '#0f172a' }}>
                Page {page} of {totalPages}
              </span>

              <button
                className="btn btn-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STORE DISPENSARY LIVE PREVIEW (ACCESSIBLE FROM ADMIN) */}
      {/* ========================================================================= */}
      {previewStoreId && (
        <StorePortalView
          previewStoreId={previewStoreId}
          onExitPreview={() => setPreviewStoreId(null)}
        />
      )}

      {/* ========================================================================= */}
      {/* TAB: STORES MANAGEMENT & STORE LOGINS */}
      {/* ========================================================================= */}
      {!previewStoreId && activeAdminTab === 'stores' && (
        <StoresManagementView
          onSwitchToStoreView={(store) => setPreviewStoreId(store.id)}
        />
      )}

      {/* ========================================================================= */}
      {/* TAB: PHARMACEUTICAL ORDERS & FULFILLMENT */}
      {/* ========================================================================= */}
      {!previewStoreId && activeAdminTab === 'orders' && (
        <OrdersManagementView onStatsChange={setOrderStats} />
      )}

      {/* ========================================================================= */}
      {/* TAB 2: INVENTORY & BATCH MANAGEMENT TAB */}
      {/* ========================================================================= */}
      {activeAdminTab === 'inventory' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Inventory Batches & Expiry Surveillance
              </h3>
              <p style={{ fontSize: '0.84rem', color: '#64748b', marginTop: '0.2rem' }}>
                Track manufacturing lots, stock quantities, suppliers, and regulatory product recalls.
              </p>
            </div>

            {/* Filter buttons */}
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                className={`btn btn-sm ${batchFilterType === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBatchFilterType('all')}
              >
                All Batches
              </button>
              <button
                className={`btn btn-sm ${batchFilterType === 'low_stock' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBatchFilterType('low_stock')}
              >
                Low Stock (≤20)
              </button>
              <button
                className={`btn btn-sm ${batchFilterType === 'nearing_expiry' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBatchFilterType('nearing_expiry')}
              >
                Expiring in 60 Days
              </button>
              <button
                className={`btn btn-sm ${batchFilterType === 'expired' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBatchFilterType('expired')}
              >
                Expired Batches
              </button>
            </div>
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Batch Number</th>
                  <th style={{ padding: '0.75rem 1rem' }}>GTIN / Barcode</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Stock Quantity</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Reorder Level</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Manufacturing Date</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Expiry Date</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Supplier</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Safety Status</th>
                </tr>
              </thead>
              <tbody>
                {batchesLoading ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '3rem' }}>
                      <RefreshCw size={24} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />
                    </td>
                  </tr>
                ) : globalBatches.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                      No inventory batches found matching current filter.
                    </td>
                  </tr>
                ) : (
                  globalBatches.map((batch) => (
                    <tr key={batch.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: '#0f172a' }}>
                        {batch.batch_number}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', color: '#64748b' }}>
                        {batch.gtin}
                      </td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <span
                          style={{
                            fontWeight: 700,
                            color: batch.is_low_stock ? '#d97706' : '#059669',
                            background: batch.is_low_stock ? '#fef3c7' : '#dcfce7',
                            padding: '0.15rem 0.5rem',
                            borderRadius: '9999px',
                            fontSize: '0.75rem'
                          }}
                        >
                          {batch.stock_quantity} units
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem 1rem', color: '#64748b' }}>
                        {batch.reorder_level} units
                      </td>
                      <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>
                        {batch.manufacturing_date}
                      </td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <span
                          style={{
                            fontWeight: 600,
                            color: batch.is_expired ? '#dc2626' : batch.is_nearing_expiry ? '#d97706' : '#334155'
                          }}
                        >
                          {batch.expiry_date}
                        </span>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          {batch.is_expired ? 'Expired!' : `${batch.days_until_expiry} days left`}
                        </div>
                      </td>
                      <td style={{ padding: '0.75rem 1rem', color: '#334155' }}>
                        {batch.supplier || 'Primary Distributor'}
                      </td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        {batch.is_recalled ? (
                          <span style={{ background: '#fee2e2', color: '#dc2626', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700, fontSize: '0.72rem' }}>
                            RECALLED ({batch.recall_reason || 'Safety Alert'})
                          </span>
                        ) : batch.is_expired ? (
                          <span style={{ background: '#fee2e2', color: '#dc2626', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700, fontSize: '0.72rem' }}>
                            EXPIRED
                          </span>
                        ) : batch.is_low_stock ? (
                          <span style={{ background: '#fef3c7', color: '#d97706', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700, fontSize: '0.72rem' }}>
                            LOW STOCK
                          </span>
                        ) : (
                          <span style={{ background: '#dcfce7', color: '#16a34a', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700, fontSize: '0.72rem' }}>
                            HEALTHY
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: GENERIC ALTERNATIVES MATRIX TAB */}
      {/* ========================================================================= */}
      {activeAdminTab === 'generics' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Generic Bioequivalence Alternatives Matrix
            </h3>
            <p style={{ fontSize: '0.84rem', color: '#64748b', marginTop: '0.2rem' }}>
              Inspect and verify bioequivalent chemical substitutions with price savings calculations.
            </p>
          </div>

          {/* Medicine Selector for Generics */}
          <div style={{ marginBottom: '1.5rem', background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
              Select Reference Medicine:
            </label>
            <select
              style={{ width: '100%', maxWidth: '500px', padding: '0.5rem 0.75rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              value={selectedMedForGenerics?.id || ''}
              onChange={(e) => {
                const found = medicines.find((m) => m.id === e.target.value);
                if (found) handleInspectGenerics(found);
              }}
            >
              <option value="">-- Choose a medicine from catalog --</option>
              {medicines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.brand_name} ({m.generic_name} • ₹{m.unit_price?.toFixed(2)}/unit)
                </option>
              ))}
            </select>
          </div>

          {/* Generics Results */}
          {genericsLoading ? (
            <div style={{ textAlign: 'center', padding: '3rem' }}>
              <RefreshCw size={28} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />
              <div style={{ marginTop: '0.5rem', color: '#64748b' }}>Analyzing bioequivalent substitutes...</div>
            </div>
          ) : genericAlternativesData ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                    Alternatives for {genericAlternativesData.reference_medicine?.brand_name}
                  </h4>
                  <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    Active Salt: <strong>{genericAlternativesData.normalized_salt}</strong> ({genericAlternativesData.strength} • {genericAlternativesData.dosage_form})
                  </span>
                </div>
                <div style={{ background: '#f0fdfa', border: '1px solid #ccfbf1', padding: '0.4rem 0.8rem', borderRadius: 'var(--radius-md)', color: '#0f766e', fontWeight: 700, fontSize: '0.85rem' }}>
                  Max Savings: {genericAlternativesData.max_savings_percentage}%
                </div>
              </div>

              {genericAlternativesData.alternatives?.length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: 'var(--radius-md)' }}>
                  No alternate generic formulations currently found with identical salt '{genericAlternativesData.normalized_salt}'.
                </div>
              ) : (
                <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                        <th style={{ padding: '0.75rem 1rem' }}>Substitute Brand / Generic</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Manufacturer</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Unit Price</th>
                        <th style={{ padding: '0.75rem 1rem' }}>MRP</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Savings %</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Per-Unit Savings</th>
                      </tr>
                    </thead>
                    <tbody>
                      {genericAlternativesData.alternatives.map((alt) => (
                        <tr key={alt.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: '#0f172a' }}>
                            {alt.brand_name}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>
                            {alt.manufacturer}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: '#059669' }}>
                            ₹{alt.unit_price?.toFixed(2)}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', color: '#64748b' }}>
                            ₹{alt.mrp?.toFixed(2)}
                          </td>
                          <td style={{ padding: '0.75rem 1rem' }}>
                            <span style={{ background: alt.is_cheaper ? '#dcfce7' : '#f1f5f9', color: alt.is_cheaper ? '#15803d' : '#64748b', padding: '0.2rem 0.5rem', borderRadius: '9999px', fontWeight: 700, fontSize: '0.74rem' }}>
                              {alt.is_cheaper ? `Save ${alt.savings_percentage}%` : 'Standard Price'}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem 1rem', color: alt.is_cheaper ? '#059669' : '#64748b', fontWeight: 600 }}>
                            {alt.savings_amount_per_unit > 0 ? `₹${alt.savings_amount_per_unit.toFixed(2)} / unit` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              Select a medicine above or click the "Generics" icon on any row in the All Medicines catalog to inspect substitutions.
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: AUDIT HISTORY LOGS */}
      {/* ========================================================================= */}
      {activeAdminTab === 'audit' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Administrative Audit Trail & Activity Log
              </h3>
              <p style={{ fontSize: '0.84rem', color: '#64748b', marginTop: '0.2rem' }}>
                Immutable forensic log recording all creations, modifications, batch changes, and bulk imports.
              </p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={loadAuditLogs}>
              <RefreshCw size={13} /> Refresh Logs
            </button>
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Timestamp (UTC)</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Action</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Target Medicine</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Admin Actor</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Change Summary / Diff</th>
                </tr>
              </thead>
              <tbody>
                {auditLoading ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '3rem' }}>
                      <RefreshCw size={24} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />
                    </td>
                  </tr>
                ) : auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                      No audit history entries recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => {
                    let detailsPreview = log.details;
                    try {
                      const parsed = JSON.parse(log.details);
                      detailsPreview = JSON.stringify(parsed, null, 2);
                    } catch {
                      // leave as string
                    }

                    return (
                      <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '0.75rem 1rem', color: '#64748b', fontSize: '0.78rem' }}>
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <span
                            style={{
                              padding: '0.15rem 0.5rem',
                              borderRadius: '4px',
                              fontWeight: 700,
                              fontSize: '0.72rem',
                              background:
                                log.action === 'CREATE'
                                  ? '#dcfce7'
                                  : log.action === 'UPDATE'
                                  ? '#e0e7ff'
                                  : log.action === 'ARCHIVE'
                                  ? '#fee2e2'
                                  : log.action === 'CSV_IMPORT'
                                  ? '#fef3c7'
                                  : '#f1f5f9',
                              color:
                                log.action === 'CREATE'
                                  ? '#15803d'
                                  : log.action === 'UPDATE'
                                  ? '#4338ca'
                                  : log.action === 'ARCHIVE'
                                  ? '#b91c1c'
                                  : log.action === 'CSV_IMPORT'
                                  ? '#b45309'
                                  : '#334155'
                            }}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem 1rem', fontWeight: 600, color: '#0f172a' }}>
                          {log.medicine_name || log.medicine_id || 'Global Formulary'}
                        </td>
                        <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>
                          <div>{log.user_name || 'Administrator'}</div>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{log.user_email}</div>
                        </td>
                        <td style={{ padding: '0.75rem 1rem', maxWidth: '380px' }}>
                          <pre
                            style={{
                              margin: 0,
                              fontSize: '0.74rem',
                              color: '#334155',
                              background: '#f8fafc',
                              padding: '0.4rem',
                              borderRadius: '4px',
                              maxHeight: '80px',
                              overflowY: 'auto'
                            }}
                          >
                            {detailsPreview || '—'}
                          </pre>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: DOCTOR CREDENTIAL REVIEW QUEUE (PRESERVED EXISTING ADMIN FEATURE) */}
      {/* ========================================================================= */}
      {activeAdminTab === 'doctors' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Medical Practitioner Licensing & Verification Queue
            </h3>
            <p style={{ fontSize: '0.84rem', color: '#64748b', marginTop: '0.2rem' }}>
              Verify state medical council registrations, qualifications, and hospital affiliations.
            </p>
          </div>

          {doctorsLoading ? (
            <div style={{ textAlign: 'center', padding: '3rem' }}>
              <RefreshCw size={24} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />
            </div>
          ) : pendingDoctors.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
              <CheckCircle size={36} color="#10b981" style={{ marginBottom: '0.5rem' }} />
              <div>All doctor applications are verified. No pending reviews in the queue.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {pendingDoctors.map((doc) => (
                <div
                  key={doc.doctor_profile_id}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: 'var(--radius-md)',
                    padding: '1.25rem',
                    background: '#f8fafc',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '1rem'
                  }}
                >
                  <div>
                    <h4 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                      {doc.full_name}
                    </h4>
                    <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '0.25rem' }}>
                      Registration: <strong>{doc.registration_number}</strong> ({doc.medical_council})
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                      Specialization: {doc.specialization} • Affiliation: {doc.hospital_affiliation}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                      Applied at: {new Date(doc.applied_at).toLocaleDateString()} • Contact: {doc.email}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => handleVerifyDoctor(doc.doctor_profile_id, 'APPROVED')}
                    >
                      <Check size={14} /> Approve License
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        const reason = prompt('Rejection reason:');
                        if (reason) handleVerifyDoctor(doc.doctor_profile_id, 'REJECTED', reason);
                      }}
                      style={{ color: '#dc2626' }}
                    >
                      <X size={14} /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 7: ORDERS & FULFILLMENT MANAGEMENT */}
      {/* ========================================================================= */}
      {activeAdminTab === 'orders' && (
        <OrdersManagementView
          onStatsChange={(newStats) => setOrderStats(newStats)}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ADD / EDIT MEDICINE MODAL */}
      {/* ========================================================================= */}
      {showAddEditModal && (
        <AddEditMedicineModal
          medicine={editingMedicine}
          onClose={() => setShowAddEditModal(false)}
          onSuccess={() => {
            setShowAddEditModal(false);
            loadMedicines();
            loadOverviewStats();
            notify(editingMedicine ? 'Medicine updated successfully.' : 'Medicine created successfully.');
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: MEDICINE DETAIL DRAWER / MODAL */}
      {/* ========================================================================= */}
      {showDetailModal && (
        <MedicineDetailModal
          loading={detailLoading}
          detail={detailMedicine}
          onClose={() => setShowDetailModal(false)}
          onEdit={() => {
            setEditingMedicine(detailMedicine?.medicine);
            setShowDetailModal(false);
            setShowAddEditModal(true);
          }}
          onManageBatches={() => {
            setBatchMedicine(detailMedicine?.medicine);
            setShowDetailModal(false);
            setShowBatchModal(true);
          }}
          onStatusChange={handleChangeVerification}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: BATCH & INVENTORY MANAGEMENT MODAL */}
      {/* ========================================================================= */}
      {showBatchModal && batchMedicine && (
        <BatchManagementModal
          medicine={batchMedicine}
          onClose={() => setShowBatchModal(false)}
          onUpdated={() => {
            loadMedicines();
            loadOverviewStats();
            if (activeAdminTab === 'inventory') loadGlobalBatches();
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: CSV BULK IMPORT MODAL */}
      {/* ========================================================================= */}
      {showImportModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1rem'
          }}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: '560px',
              background: '#ffffff',
              padding: '1.75rem',
              borderRadius: 'var(--radius-lg)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <FileSpreadsheet size={20} color="#0d9488" /> Bulk CSV Medicine Import
              </h3>
              <button
                onClick={() => setShowImportModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.86rem', color: '#475569', lineHeight: 1.5, marginBottom: '1rem' }}>
              Upload a standard RFC 4180 CSV file containing medicine formulations. Mandatory columns: <code>brand_name</code>, <code>generic_name</code>, <code>composition</code>, <code>unit_price</code>.
            </p>

            <form onSubmit={handleImportSubmit}>
              <div
                style={{
                  border: '2px dashed #cbd5e1',
                  borderRadius: 'var(--radius-md)',
                  padding: '2rem 1rem',
                  textAlign: 'center',
                  background: '#f8fafc',
                  marginBottom: '1rem'
                }}
              >
                <Upload size={32} color="#0d9488" style={{ marginBottom: '0.5rem' }} />
                <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#334155' }}>
                  {importFile ? importFile.name : 'Select CSV file from your computer'}
                </div>
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setImportFile(e.target.files[0])}
                  style={{ marginTop: '0.75rem', fontSize: '0.82rem' }}
                />
              </div>

              {importResult && (
                <div
                  style={{
                    background: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    borderRadius: 'var(--radius-md)',
                    padding: '0.85rem',
                    marginBottom: '1rem',
                    fontSize: '0.84rem',
                    color: '#166534'
                  }}
                >
                  <strong>Import Summary:</strong>
                  <div>Total Rows: {importResult.total_rows}</div>
                  <div>New Formulations Created: {importResult.created_count}</div>
                  <div>Existing Records Updated: {importResult.updated_count}</div>
                  {importResult.errors?.length > 0 && (
                    <div style={{ marginTop: '0.4rem', color: '#dc2626' }}>
                      Errors: {importResult.errors.join(', ')}
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowImportModal(false)}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!importFile || importing}
                >
                  {importing ? 'Processing Import...' : 'Upload & Process'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SUB-COMPONENT: ADD / EDIT MEDICINE MODAL
// ============================================================================
function AddEditMedicineModal({ medicine, onClose, onSuccess }) {
  const isEditing = Boolean(medicine);

  const [formData, setFormData] = useState({
    brand_name: medicine?.brand_name || '',
    generic_name: medicine?.generic_name || '',
    composition: medicine?.composition || '',
    normalized_salt: medicine?.normalized_salt || '',
    dosage_form: medicine?.dosage_form || 'Tablet',
    strength: medicine?.strength || '',
    manufacturer: medicine?.manufacturer || '',
    mrp: medicine?.mrp || '',
    unit_price: medicine?.unit_price || '',
    pack_size: medicine?.pack_size || '10 Tablets',
    prescription_required: medicine?.prescription_required !== undefined ? medicine.prescription_required : true,
    schedule_category: medicine?.schedule_category || 'Schedule H',
    gtin: medicine?.gtin || '',
    barcode: medicine?.barcode || '',
    uses: medicine?.uses || 'Broad spectrum clinical management',
    side_effects: medicine?.side_effects || 'Nausea, headache, mild gastric irritation',
    contraindications: medicine?.contraindications || 'Hypersensitivity to active compound',
    storage_instructions: medicine?.storage_instructions || 'Store below 25°C in a dry place',
    verification_status: medicine?.verification_status || 'VERIFIED',
    is_active: medicine?.is_active !== undefined ? medicine.is_active : true,

    // Initial batch (only for add)
    initial_batch_number: '',
    initial_stock_quantity: 100,
    initial_supplier: '',
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!formData.brand_name || !formData.generic_name || !formData.composition) {
      setError('Brand name, Generic name, and Composition are mandatory.');
      return;
    }
    if (!formData.mrp || !formData.unit_price) {
      setError('Please provide valid MRP and unit pricing.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        mrp: parseFloat(formData.mrp),
        unit_price: parseFloat(formData.unit_price),
        normalized_salt: formData.normalized_salt || formData.generic_name.toLowerCase(),
      };

      if (isEditing) {
        await api.admin.updateMedicine(medicine.id, payload);
      } else {
        await api.admin.createMedicine(payload);
      }
      onSuccess();
    } catch (err) {
      setError(err.message);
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
        zIndex: 110,
        padding: '1rem',
        overflowY: 'auto'
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '780px',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#ffffff',
          padding: '1.75rem',
          borderRadius: 'var(--radius-lg)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', position: 'sticky', top: '-1.75rem', background: '#ffffff', padding: '0.5rem 0', zIndex: 10, borderBottom: '1px solid #f1f5f9' }}>
          <h3 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Pill color="#0d9488" size={22} /> {isEditing ? `Edit Formulation: ${medicine.brand_name}` : 'Add New Pharmaceutical Formulation'}
          </h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
            <X size={20} />
          </button>
        </div>

        {error && (
          <div style={{ background: '#fee2e2', color: '#dc2626', padding: '0.75rem', borderRadius: 'var(--radius-md)', marginBottom: '1rem', fontSize: '0.85rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Row 1: Brand Name, Generic Name */}
          <div className="grid-2" style={{ gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Brand Name *
              </label>
              <input
                type="text"
                name="brand_name"
                required
                placeholder="e.g. Augmentin 625 Duo"
                value={formData.brand_name}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Generic Name *
              </label>
              <input
                type="text"
                name="generic_name"
                required
                placeholder="e.g. Amoxicillin and Clavulanate Potassium"
                value={formData.generic_name}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          {/* Row 2: Composition, Normalized Salt */}
          <div className="grid-2" style={{ gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Composition / Ingredients *
              </label>
              <input
                type="text"
                name="composition"
                required
                placeholder="e.g. Amoxicillin 500mg + Clavulanic Acid 125mg"
                value={formData.composition}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Normalized Active Salt (for bioequivalence)
              </label>
              <input
                type="text"
                name="normalized_salt"
                placeholder="e.g. amoxicillin+clavulanic acid"
                value={formData.normalized_salt}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          {/* Row 3: Form, Strength, Manufacturer */}
          <div className="grid-3" style={{ gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Dosage Form *
              </label>
              <select
                name="dosage_form"
                value={formData.dosage_form}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              >
                <option value="Tablet">Tablet</option>
                <option value="Capsule">Capsule</option>
                <option value="Syrup">Syrup</option>
                <option value="Injection">Injection</option>
                <option value="Suspension">Suspension</option>
                <option value="Ointment">Ointment</option>
                <option value="Eye Drops">Eye Drops</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Strength *
              </label>
              <input
                type="text"
                name="strength"
                required
                placeholder="e.g. 625mg, 500mg, 20mg"
                value={formData.strength}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Manufacturer *
              </label>
              <input
                type="text"
                name="manufacturer"
                required
                placeholder="e.g. GlaxoSmithKline Pharmaceuticals"
                value={formData.manufacturer}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          {/* Row 4: Pricing & Packaging */}
          <div className="grid-3" style={{ gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Maximum Retail Price (MRP ₹) *
              </label>
              <input
                type="number"
                step="0.01"
                name="mrp"
                required
                placeholder="e.g. 204.50"
                value={formData.mrp}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Calculated Unit Price (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                name="unit_price"
                required
                placeholder="e.g. 20.45"
                value={formData.unit_price}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Pack Size Description *
              </label>
              <input
                type="text"
                name="pack_size"
                required
                placeholder="e.g. Strip of 10 Tablets"
                value={formData.pack_size}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          {/* Row 5: Regulatory Status & GS1 Barcodes */}
          <div className="grid-3" style={{ gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Verification Status
              </label>
              <select
                name="verification_status"
                value={formData.verification_status}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              >
                <option value="VERIFIED">VERIFIED (Approved)</option>
                <option value="UNDER_REVIEW">UNDER_REVIEW (Auditing)</option>
                <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                GTIN (14-digit GS1)
              </label>
              <input
                type="text"
                name="gtin"
                placeholder="e.g. 8901088012345"
                value={formData.gtin}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.55rem', fontSize: '0.88rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  name="prescription_required"
                  checked={formData.prescription_required}
                  onChange={handleChange}
                />
                Requires Doctor Prescription (Rx)
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 600, marginTop: '0.4rem' }}>
                <input
                  type="checkbox"
                  name="is_active"
                  checked={formData.is_active}
                  onChange={handleChange}
                />
                Active Product (Visible in catalog)
              </label>
            </div>
          </div>

          {/* Optional Initial Batch Info (Only on Create) */}
          {!isEditing && (
            <div style={{ background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: 'var(--radius-md)', padding: '1rem', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#0f172a', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Package size={15} color="#0d9488" /> Initial Inventory Batch (Optional)
              </div>
              <div className="grid-3" style={{ gap: '0.75rem' }}>
                <div>
                  <input
                    type="text"
                    name="initial_batch_number"
                    placeholder="Batch Number (e.g. BT-2026-01)"
                    value={formData.initial_batch_number}
                    onChange={handleChange}
                    style={{ width: '100%', padding: '0.45rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div>
                  <input
                    type="number"
                    name="initial_stock_quantity"
                    placeholder="Initial Stock Units (e.g. 100)"
                    value={formData.initial_stock_quantity}
                    onChange={handleChange}
                    style={{ width: '100%', padding: '0.45rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div>
                  <input
                    type="text"
                    name="initial_supplier"
                    placeholder="Distributor / Supplier"
                    value={formData.initial_supplier}
                    onChange={handleChange}
                    style={{ width: '100%', padding: '0.45rem', fontSize: '0.82rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem', position: 'sticky', bottom: '-1.75rem', background: '#ffffff', padding: '0.75rem 0', borderTop: '1px solid #f1f5f9', zIndex: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving Formulation...' : isEditing ? 'Save Changes' : 'Create Medicine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// SUB-COMPONENT: MEDICINE DETAIL MODAL
// ============================================================================
function MedicineDetailModal({ loading, detail, onClose, onEdit, onManageBatches, onStatusChange }) {
  if (loading) {
    return (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120 }}>
        <div className="card" style={{ padding: '3rem', textAlign: 'center', background: '#fff' }}>
          <RefreshCw size={28} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />
        </div>
      </div>
    );
  }

  if (!detail) return null;
  const { medicine, batches, generic_alternatives, recent_audit_logs } = detail;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120, padding: '1rem' }}>
      <div className="card" style={{ width: '100%', maxWidth: '840px', maxHeight: '90vh', overflowY: 'auto', background: '#ffffff', padding: '1.75rem', borderRadius: 'var(--radius-lg)' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h3 style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                {medicine.brand_name}
              </h3>
              <span style={{ padding: '0.15rem 0.5rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 700, background: medicine.verification_status === 'VERIFIED' ? '#ccfbf1' : '#fef3c7', color: medicine.verification_status === 'VERIFIED' ? '#0f766e' : '#b45309' }}>
                {medicine.verification_status}
              </span>
            </div>
            <div style={{ fontSize: '0.88rem', color: '#0f766e', fontWeight: 600, marginTop: '0.2rem' }}>
              {medicine.generic_name} • {medicine.strength} • {medicine.dosage_form}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Manufacturer: {medicine.manufacturer} • Pack: {medicine.pack_size}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button className="btn btn-secondary btn-sm" onClick={onEdit}>
              <Edit size={13} /> Edit
            </button>
            <button className="btn btn-primary btn-sm" onClick={onManageBatches}>
              <Package size={13} /> Batches ({batches.length})
            </button>
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '0.25rem' }}>
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Pricing & Stock Card */}
        <div className="grid-3" style={{ gap: '0.75rem', marginBottom: '1.25rem' }}>
          <div style={{ background: '#f8fafc', padding: '0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Pricing & Economics</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#059669', marginTop: '0.2rem' }}>
              ₹{medicine.unit_price?.toFixed(2)} / unit
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>MRP ₹{medicine.mrp?.toFixed(2)}</div>
          </div>

          <div style={{ background: '#f8fafc', padding: '0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Total Available Stock</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, color: medicine.total_stock <= 20 ? '#d97706' : '#0f172a', marginTop: '0.2rem' }}>
              {medicine.total_stock} units
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Across {batches.length} lots</div>
          </div>

          <div style={{ background: '#f8fafc', padding: '0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Regulatory Classification</div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#334155', marginTop: '0.35rem' }}>
              {medicine.schedule_category}
            </div>
            <div style={{ fontSize: '0.75rem', color: medicine.prescription_required ? '#dc2626' : '#16a34a' }}>
              {medicine.prescription_required ? 'Prescription Required (Rx)' : 'Over-the-Counter (OTC)'}
            </div>
          </div>
        </div>

        {/* Clinical Monograph */}
        <div style={{ marginBottom: '1.25rem' }}>
          <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.35rem' }}>
            Chemical Composition & Ingredients:
          </h4>
          <p style={{ fontSize: '0.84rem', color: '#475569', background: '#f8fafc', padding: '0.6rem', borderRadius: '4px', margin: 0 }}>
            {medicine.composition} (Normalized salt: <code>{medicine.normalized_salt}</code>)
          </p>
        </div>

        <div className="grid-2" style={{ gap: '0.75rem', marginBottom: '1.25rem' }}>
          <div>
            <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.25rem' }}>Uses & Indications:</h4>
            <div style={{ fontSize: '0.82rem', color: '#475569' }}>{medicine.uses}</div>
          </div>
          <div>
            <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.25rem' }}>Storage Instructions:</h4>
            <div style={{ fontSize: '0.82rem', color: '#475569' }}>{medicine.storage_instructions}</div>
          </div>
        </div>

        {/* Inventory Batches Table */}
        <div style={{ marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
            <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
              Registered Manufacturing Batches ({batches.length})
            </h4>
          </div>
          {batches.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: '#64748b', fontStyle: 'italic' }}>No active batches registered.</div>
          ) : (
            <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '0.5rem 0.75rem' }}>Batch #</th>
                    <th style={{ padding: '0.5rem 0.75rem' }}>Stock</th>
                    <th style={{ padding: '0.5rem 0.75rem' }}>Expiry Date</th>
                    <th style={{ padding: '0.5rem 0.75rem' }}>Supplier</th>
                    <th style={{ padding: '0.5rem 0.75rem' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '0.5rem 0.75rem', fontWeight: 600 }}>{b.batch_number}</td>
                      <td style={{ padding: '0.5rem 0.75rem', fontWeight: 700, color: b.is_low_stock ? '#d97706' : '#059669' }}>
                        {b.stock_quantity} units
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{b.expiry_date}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{b.supplier}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>
                        {b.is_recalled ? (
                          <span style={{ color: '#dc2626', fontWeight: 700 }}>Recalled</span>
                        ) : b.is_expired ? (
                          <span style={{ color: '#dc2626', fontWeight: 700 }}>Expired</span>
                        ) : (
                          <span style={{ color: '#16a34a' }}>Valid</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Generic Substitutes */}
        <div style={{ marginBottom: '1.25rem' }}>
          <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.4rem' }}>
            Bioequivalent Generics Found ({generic_alternatives?.length || 0}):
          </h4>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {generic_alternatives?.map((alt) => (
              <span
                key={alt.id}
                style={{
                  background: '#f0fdfa',
                  border: '1px solid #ccfbf1',
                  color: '#0f766e',
                  padding: '0.3rem 0.65rem',
                  borderRadius: '9999px',
                  fontSize: '0.78rem',
                  fontWeight: 600
                }}
              >
                {alt.brand_name} (₹{alt.unit_price?.toFixed(2)}) {alt.is_cheaper && `• ${alt.savings_percentage}% less`}
              </span>
            ))}
          </div>
        </div>

        {/* Verification Controls */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569' }}>Update Verification:</span>
            <button className="btn btn-secondary btn-sm" onClick={() => onStatusChange(medicine.id, 'VERIFIED')}>
              Approve Verified
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => onStatusChange(medicine.id, 'UNDER_REVIEW')}>
              Flag Under Review
            </button>
          </div>

          <button className="btn btn-secondary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SUB-COMPONENT: BATCH & INVENTORY MANAGEMENT MODAL
// ============================================================================
function BatchManagementModal({ medicine, onClose, onUpdated }) {
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

  // New batch form state
  const [newBatch, setNewBatch] = useState({
    batch_number: '',
    gtin: medicine.gtin || '',
    expiry_date: '',
    manufacturing_date: '',
    stock_quantity: 100,
    supplier: medicine.manufacturer || '',
    reorder_level: 20
  });

  const loadBatches = async () => {
    setLoading(true);
    try {
      const data = await api.admin.getBatches({ medicine_id: medicine.id });
      setBatches(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBatches();
  }, [medicine.id]);

  const handleCreateBatch = async (e) => {
    e.preventDefault();
    if (!newBatch.batch_number || !newBatch.expiry_date) {
      alert('Batch number and expiry date are required.');
      return;
    }
    try {
      await api.admin.createBatch(medicine.id, newBatch);
      setNewBatch({
        batch_number: '',
        gtin: medicine.gtin || '',
        expiry_date: '',
        manufacturing_date: '',
        stock_quantity: 100,
        supplier: medicine.manufacturer || '',
        reorder_level: 20
      });
      setShowAddForm(false);
      loadBatches();
      onUpdated();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUpdateStock = async (batchId, currentStock) => {
    const newQtyStr = prompt('Enter updated stock quantity:', currentStock);
    if (newQtyStr === null) return;
    const newQty = parseInt(newQtyStr, 10);
    if (isNaN(newQty) || newQty < 0) {
      alert('Invalid stock quantity.');
      return;
    }
    try {
      await api.admin.updateBatch(medicine.id, batchId, { stock_quantity: newQty });
      loadBatches();
      onUpdated();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleToggleRecall = async (batch) => {
    const shouldRecall = !batch.is_recalled;
    let reason = null;
    if (shouldRecall) {
      reason = prompt('Enter voluntary or statutory recall reason:');
      if (!reason) return;
    }
    try {
      await api.admin.updateBatch(medicine.id, batch.id, {
        is_recalled: shouldRecall,
        recall_reason: reason
      });
      loadBatches();
      onUpdated();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteBatch = async (batchId) => {
    if (!confirm('Are you sure you want to delete this batch?')) return;
    try {
      await api.admin.deleteBatch(medicine.id, batchId);
      loadBatches();
      onUpdated();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 120, padding: '1rem' }}>
      <div className="card" style={{ width: '100%', maxWidth: '780px', maxHeight: '90vh', overflowY: 'auto', background: '#ffffff', padding: '1.75rem', borderRadius: 'var(--radius-lg)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div>
            <h3 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Package color="#0d9488" size={20} /> Batches: {medicine.brand_name}
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Manage physical stock units, expiry timelines, and recall notices
            </span>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-primary btn-sm" onClick={() => setShowAddForm(!showAddForm)}>
              <Plus size={14} /> {showAddForm ? 'Cancel Form' : 'Add New Lot / Batch'}
            </button>
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Add Batch Form */}
        {showAddForm && (
          <form onSubmit={handleCreateBatch} style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid #cbd5e1', marginBottom: '1.25rem' }}>
            <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a', margin: '0 0 0.75rem 0' }}>
              Register New Manufacturing Lot
            </h4>
            <div className="grid-3" style={{ gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>Batch Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BT-AUG-2026"
                  value={newBatch.batch_number}
                  onChange={(e) => setNewBatch({ ...newBatch, batch_number: e.target.value })}
                  style={{ width: '100%', padding: '0.45rem', fontSize: '0.82rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>Stock Quantity (Units) *</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={newBatch.stock_quantity}
                  onChange={(e) => setNewBatch({ ...newBatch, stock_quantity: parseInt(e.target.value, 10) || 0 })}
                  style={{ width: '100%', padding: '0.45rem', fontSize: '0.82rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>Reorder Threshold</label>
                <input
                  type="number"
                  min="0"
                  value={newBatch.reorder_level}
                  onChange={(e) => setNewBatch({ ...newBatch, reorder_level: parseInt(e.target.value, 10) || 0 })}
                  style={{ width: '100%', padding: '0.45rem', fontSize: '0.82rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>

            <div className="grid-3" style={{ gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>Expiry Date *</label>
                <input
                  type="date"
                  required
                  value={newBatch.expiry_date}
                  onChange={(e) => setNewBatch({ ...newBatch, expiry_date: e.target.value })}
                  style={{ width: '100%', padding: '0.45rem', fontSize: '0.82rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>Manufacturing Date</label>
                <input
                  type="date"
                  value={newBatch.manufacturing_date}
                  onChange={(e) => setNewBatch({ ...newBatch, manufacturing_date: e.target.value })}
                  style={{ width: '100%', padding: '0.45rem', fontSize: '0.82rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#334155', marginBottom: '0.2rem' }}>Distributor / Supplier</label>
                <input
                  type="text"
                  placeholder="Supplier name"
                  value={newBatch.supplier}
                  onChange={(e) => setNewBatch({ ...newBatch, supplier: e.target.value })}
                  style={{ width: '100%', padding: '0.45rem', fontSize: '0.82rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-sm">
              Save Batch Record
            </button>
          </form>
        )}

        {/* Batches Table */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            <RefreshCw size={24} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />
          </div>
        ) : batches.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
            No batches registered for this medicine. Click "Add New Lot" above to record physical stock.
          </div>
        ) : (
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-md)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
                  <th style={{ padding: '0.65rem 0.85rem' }}>Batch #</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>Stock Quantity</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>Expiry Date</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>Supplier</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>Safety Status</th>
                  <th style={{ padding: '0.65rem 0.85rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '0.65rem 0.85rem', fontWeight: 700 }}>{b.batch_number}</td>
                    <td style={{ padding: '0.65rem 0.85rem' }}>
                      <span
                        style={{
                          fontWeight: 700,
                          color: b.is_low_stock ? '#d97706' : '#059669',
                          background: b.is_low_stock ? '#fef3c7' : '#dcfce7',
                          padding: '0.15rem 0.45rem',
                          borderRadius: '9999px',
                          fontSize: '0.74rem'
                        }}
                      >
                        {b.stock_quantity} units
                      </span>
                    </td>
                    <td style={{ padding: '0.65rem 0.85rem' }}>
                      <span style={{ color: b.is_expired ? '#dc2626' : '#334155', fontWeight: 600 }}>{b.expiry_date}</span>
                      <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        {b.is_expired ? 'Expired' : `${b.days_until_expiry} days left`}
                      </div>
                    </td>
                    <td style={{ padding: '0.65rem 0.85rem', color: '#475569' }}>{b.supplier}</td>
                    <td style={{ padding: '0.65rem 0.85rem' }}>
                      {b.is_recalled ? (
                        <span style={{ color: '#dc2626', fontWeight: 700, fontSize: '0.75rem' }}>Recalled</span>
                      ) : b.is_expired ? (
                        <span style={{ color: '#dc2626', fontWeight: 700, fontSize: '0.75rem' }}>Expired</span>
                      ) : (
                        <span style={{ color: '#16a34a', fontWeight: 600, fontSize: '0.75rem' }}>Active</span>
                      )}
                    </td>
                    <td style={{ padding: '0.65rem 0.85rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.72rem', padding: '0.2rem 0.45rem' }}
                          onClick={() => handleUpdateStock(b.id, b.stock_quantity)}
                          title="Adjust stock quantity"
                        >
                          Qty
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.72rem', padding: '0.2rem 0.45rem', color: b.is_recalled ? '#16a34a' : '#dc2626' }}
                          onClick={() => handleToggleRecall(b)}
                          title={b.is_recalled ? 'Clear recall' : 'Mark batch recalled'}
                        >
                          {b.is_recalled ? 'Un-Recall' : 'Recall'}
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.72rem', padding: '0.2rem 0.45rem', color: '#dc2626' }}
                          onClick={() => handleDeleteBatch(b.id)}
                          title="Delete lot"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
