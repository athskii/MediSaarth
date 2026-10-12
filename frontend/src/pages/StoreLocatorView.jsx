import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StoreAvailabilityModal from '../components/StoreAvailabilityModal';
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
  Search,
  Filter,
  Check,
  Shield,
  Stethoscope,
  Pill,
  ExternalLink
} from 'lucide-react';

const QUICK_MEDICINES = [
  'Augmentin 625 Duo',
  'Pan-D',
  'Dolo 650',
  'Telma 40',
  'Glycomet GP2',
  'Azithral 500',
  'Montair-LC',
  'Atorva 10'
];

export default function StoreLocatorView({ onNavigateToSearch }) {
  const { user, isDoctor } = useAuth();
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCity, setSelectedCity] = useState('All');
  const [selectedType, setSelectedType] = useState('ALL'); // 'ALL' | 'JAN_AUSHADHI' | 'RETAIL'
  const [inStockOnly, setInStockOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('Augmentin 625 Duo');
  const [areaFilter, setAreaFilter] = useState('');
  const [summaryData, setSummaryData] = useState(null);
  const [activeModalMedicine, setActiveModalMedicine] = useState(null);

  useEffect(() => {
    loadStores();
  }, [selectedCity, selectedType, inStockOnly, searchQuery]);

  const loadStores = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.stores.searchStores({
        q: searchQuery,
        city: selectedCity,
        store_type: selectedType,
        in_stock_only: inStockOnly,
      });
      setStores(res.stores || []);
      setSummaryData(res);
    } catch (err) {
      console.error('Failed to load stores:', err);
      setError(err.message || 'Unable to fetch store directory.');
    } finally {
      setLoading(false);
    }
  };

  const filteredStores = stores.filter((s) => {
    if (!areaFilter) return true;
    const q = areaFilter.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.locality.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q) ||
      s.pincode.includes(q)
    );
  });

  return (
    <div className="fade-in">
      {/* Hero Banner */}
      <div
        style={{
          background: isDoctor
            ? 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 50%, #0284c7 100%)'
            : 'linear-gradient(135deg, #0f766e 0%, #0d9488 50%, #10b981 100%)',
          borderRadius: 'var(--radius-xl)',
          padding: '2.5rem 2rem',
          color: 'white',
          marginBottom: '2rem',
          boxShadow: '0 10px 25px -5px rgba(13, 148, 136, 0.25)',
        }}
      >
        <div style={{ maxWidth: '850px', margin: '0 auto', textAlign: 'center' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              background: 'rgba(255, 255, 255, 0.2)',
              padding: '0.3rem 0.85rem',
              borderRadius: '9999px',
              fontSize: '0.8rem',
              fontWeight: 700,
              marginBottom: '1rem',
              backdropFilter: 'blur(4px)',
            }}
          >
            {isDoctor ? <Stethoscope size={14} /> : <Building size={14} />}
            {isDoctor
              ? 'Doctor Portal • Clinical Pharmacy & Jan Aushadhi Kendra Inventory Verification'
              : 'PMBJP Jan Aushadhi & Retail Pharmacy Store Locator'}
          </div>

          <h2 style={{ fontSize: '2.1rem', fontWeight: 800, marginBottom: '0.65rem' }}>
            {isDoctor
              ? 'Verify Local Medicine Availability Before Prescribing'
              : 'Find Which Nearby Store Has Your Medicine In Stock'}
          </h2>

          <p style={{ fontSize: '1rem', opacity: 0.9, marginBottom: '1.75rem', lineHeight: 1.5 }}>
            {isDoctor
              ? 'Ensure patients can fulfill generic prescriptions without delays by checking real-time stock across Jan Aushadhi Kendras and retail dispensaries.'
              : 'Save 70%–80% by locating certified PMBJP Jan Aushadhi Kendras and licensed pharmacies stocking your formulation with live inventory counts.'}
          </p>

          {/* Search Input for Medicine */}
          <div
            style={{
              display: 'flex',
              gap: '0.5rem',
              background: 'white',
              padding: '0.45rem',
              borderRadius: 'var(--radius-lg)',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.15)',
              maxWidth: '680px',
              margin: '0 auto',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', flex: 1, paddingLeft: '0.75rem' }}>
              <Pill size={20} color="#0d9488" style={{ marginRight: '0.5rem' }} />
              <input
                type="text"
                placeholder="Search medicine brand or generic salt (e.g. Augmentin, Dolo, Pan-D, Metformin)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  border: 'none',
                  outline: 'none',
                  width: '100%',
                  fontSize: '0.95rem',
                  color: '#0f172a',
                  fontWeight: 600,
                }}
              />
            </div>
            <button
              className="btn btn-primary"
              onClick={loadStores}
              style={{
                padding: '0.65rem 1.4rem',
                fontSize: '0.9rem',
                fontWeight: 700,
                background: isDoctor
                  ? 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)'
                  : 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
              }}
            >
              <Search size={16} /> Check Stock
            </button>
          </div>

          {/* Quick Medicine Chips */}
          <div style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.75rem', opacity: 0.85, fontWeight: 600 }}>Quick Check:</span>
            {QUICK_MEDICINES.map((medName) => (
              <button
                key={medName}
                type="button"
                onClick={() => setSearchQuery(medName)}
                style={{
                  background: searchQuery === medName ? 'white' : 'rgba(255, 255, 255, 0.2)',
                  color: searchQuery === medName ? '#0f766e' : 'white',
                  border: 'none',
                  padding: '3px 9px',
                  borderRadius: '9999px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {medName}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Filters Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            paddingBottom: '1.25rem',
            borderBottom: '1px solid #e2e8f0',
            marginBottom: '1.25rem'
          }}
        >
          {/* Store Type Filter */}
          <div style={{ display: 'flex', background: '#f1f5f9', padding: '4px', borderRadius: '10px', gap: '4px' }}>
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
                  padding: '0.45rem 1rem',
                  borderRadius: '7px',
                  border: 'none',
                  fontSize: '0.82rem',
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

          {/* City & Area Filters */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>City:</span>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                style={{
                  padding: '0.45rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  color: '#0f172a',
                  background: '#ffffff',
                  cursor: 'pointer'
                }}
              >
                <option value="All">All Cities</option>
                <option value="Mumbai">Mumbai (MMR)</option>
                <option value="Pune">Pune</option>
                <option value="Delhi">Delhi NCR</option>
                <option value="Bengaluru">Bengaluru</option>
              </select>
            </div>

            <div style={{ position: 'relative' }}>
              <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Filter area / pincode..."
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                style={{
                  padding: '0.45rem 0.75rem 0.45rem 2rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.82rem',
                  outline: 'none',
                  width: '200px'
                }}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: '#334155', fontWeight: 600, cursor: 'pointer' }}>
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

        {/* Current Query Banner */}
        {summaryData && summaryData.medicine && (
          <div
            style={{
              background: '#f0fdfa',
              border: '1px solid #ccfbf1',
              borderRadius: '10px',
              padding: '0.85rem 1.25rem',
              marginBottom: '1.25rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem'
            }}
          >
            <div>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#0f766e', textTransform: 'uppercase' }}>
                Active Stock Inquiry:
              </span>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                {summaryData.medicine.brand_name}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                Composition: <strong>{summaryData.medicine.composition}</strong> • Standard MRP: ₹{Number(summaryData.medicine.mrp || 100).toFixed(2)}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem' }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Live Availability:</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#059669' }}>
                  {summaryData.in_stock_stores_count} Stores Stocked
                </div>
                <div style={{ fontSize: '0.75rem', color: '#0f766e', fontWeight: 600 }}>
                  ({summaryData.jan_aushadhi_kendras_in_stock} PMBJP Kendras)
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Store Cards Grid */}
        {loading ? (
          <div style={{ padding: '4rem', textAlign: 'center' }}>
            <div className="spinner" style={{ margin: '0 auto 1rem', width: '40px', height: '40px', border: '3.5px solid #ccfbf1', borderTopColor: '#0d9488', borderRadius: '50%' }} />
            <span style={{ fontSize: '0.95rem', color: '#0f766e', fontWeight: 700 }}>
              Scanning regional dispensary inventory & Jan Aushadhi hubs...
            </span>
          </div>
        ) : error ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#dc2626' }}>
            <AlertTriangle size={36} style={{ margin: '0 auto 0.5rem' }} />
            <p>{error}</p>
          </div>
        ) : filteredStores.length === 0 ? (
          <div style={{ padding: '3.5rem', textAlign: 'center', color: '#64748b' }}>
            <Building size={48} color="#cbd5e1" style={{ margin: '0 auto 1rem' }} />
            <h3 style={{ fontSize: '1.15rem', color: '#0f172a', marginBottom: '0.35rem' }}>No pharmacies matched your criteria</h3>
            <p style={{ fontSize: '0.88rem', maxWidth: '420px', margin: '0 auto 1.25rem' }}>
              Try searching a different medicine, selecting "All Cities", or unchecking "In-Stock Only".
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(420px, 1fr))', gap: '1.25rem' }}>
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
                    border: isJan ? '1.5px solid #0d9488' : '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '1.25rem',
                    background: isJan ? '#fafdfd' : '#ffffff',
                    boxShadow: isJan ? '0 4px 12px rgba(13, 148, 136, 0.08)' : '0 2px 6px rgba(0,0,0,0.03)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '0.85rem',
                  }}
                >
                  {/* Top section: Store Name & Badges */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.4rem' }}>
                      <h4 style={{ fontSize: '1.08rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        {store.name}
                      </h4>

                      <div>
                        {isInStock && (
                          <span style={{ background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '2px 8px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <CheckCircle size={12} color="#16a34a" /> {inv.stock_quantity} units
                          </span>
                        )}
                        {isLimited && (
                          <span style={{ background: '#fefce8', color: '#854d0e', border: '1px solid #fef08a', padding: '2px 8px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <AlertTriangle size={12} color="#ca8a04" /> {inv.stock_quantity} left
                          </span>
                        )}
                        {isOut && (
                          <span style={{ background: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca', padding: '2px 8px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <XCircle size={12} color="#dc2626" /> Out of stock
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                      {isJan ? (
                        <span style={{ background: '#f0fdfa', border: '1px solid #99f6e4', color: '#0f766e', fontSize: '0.68rem', fontWeight: 800, padding: '2px 8px', borderRadius: '9999px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Shield size={11} color="#0d9488" /> PMBJP JAN AUSHADHI KENDRA
                        </span>
                      ) : (
                        <span style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '0.68rem', fontWeight: 700, padding: '2px 8px', borderRadius: '9999px' }}>
                          LICENSED RETAIL PHARMACY
                        </span>
                      )}

                      {store.is_24x7 && (
                        <span style={{ background: '#fef3c7', color: '#92400e', fontSize: '0.68rem', fontWeight: 700, padding: '2px 6px', borderRadius: '4px' }}>
                          24x7 OPEN
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '0.8rem', color: '#64748b', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <MapPin size={13} color="#0d9488" />
                        <span>{store.address}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.15rem' }}>
                        <span style={{ color: '#0d9488', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Navigation size={12} /> {store.distance_km} km away
                        </span>
                        <span>•</span>
                        <span><Clock size={12} style={{ display: 'inline', marginRight: '3px' }} />{store.timings}</span>
                      </div>
                    </div>
                  </div>

                  {/* Pricing and Formulation Box */}
                  <div
                    style={{
                      background: isJan ? '#f0fdfa' : '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      padding: '0.65rem 0.85rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.7rem', color: isJan ? '#0f766e' : '#64748b', fontWeight: 800, textTransform: 'uppercase' }}>
                        {isJan ? '⭐ Jan Aushadhi Formulation:' : 'Formulation Stocked:'}
                      </div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>
                        {isJan ? inv.generic_name : (inv.branded_name || searchQuery)}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.2rem', fontWeight: 800, color: isJan ? '#059669' : '#0f172a' }}>
                        ₹{(inv.store_selling_price || 30).toFixed(2)}
                      </div>
                      {isJan && inv.savings_percentage && (
                        <div style={{ fontSize: '0.7rem', color: '#16a34a', fontWeight: 700 }}>
                          Save {inv.savings_percentage}%
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <a
                      href={`tel:${store.phone.replace(/[^0-9+]/g, '')}`}
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
                    >
                      <Phone size={13} /> Call
                    </a>

                    <a
                      href={gmapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
                    >
                      <Navigation size={13} color="#0d9488" /> Directions
                    </a>

                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1.2 }}
                      onClick={() => setActiveModalMedicine(summaryData?.medicine || { brand_name: searchQuery })}
                    >
                      {isDoctor ? 'Refer Patient' : 'Reserve Stock'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Store Availability Modal Triggered on Demand */}
      {activeModalMedicine && (
        <StoreAvailabilityModal
          isOpen={true}
          onClose={() => setActiveModalMedicine(null)}
          medicine={activeModalMedicine}
          isDoctorView={isDoctor}
        />
      )}
    </div>
  );
}
