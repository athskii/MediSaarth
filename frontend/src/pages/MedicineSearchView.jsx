import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  Search,
  Filter,
  Pill,
  Sparkles,
  ArrowRight,
  TrendingDown,
  Info,
  CheckCircle,
  AlertTriangle,
  Scale,
  X,
  Building
} from 'lucide-react';
import StoreAvailabilityModal from '../components/StoreAvailabilityModal';

export default function MedicineSearchView({
  onSelectForCompare,
  selectedForCompare = [],
  onNavigateToCompare,
}) {
  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState('all');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [alternativesData, setAlternativesData] = useState(null);
  const [alternativesLoading, setAlternativesLoading] = useState(false);
  const [storeModalMed, setStoreModalMed] = useState(null);

  // Initial load: search for common medicines
  useEffect(() => {
    executeSearch(query, searchType);
  }, [searchType]);

  const executeSearch = async (searchTerm, type) => {
    setLoading(true);
    try {
      const data = await api.medicines.search(searchTerm, type, 24);
      setResults(data.results || []);
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    executeSearch(query, searchType);
  };

  const loadAlternatives = async (medicine) => {
    setSelectedMedicine(medicine);
    setAlternativesLoading(true);
    setAlternativesData(null);
    try {
      const data = await api.medicines.getAlternatives(medicine.id);
      setAlternativesData(data);
    } catch (err) {
      console.error('Failed to load alternatives:', err);
    } finally {
      setAlternativesLoading(false);
    }
  };

  const isSelectedForCompare = (id) => selectedForCompare.some((m) => m.id === id);

  return (
    <div className="fade-in">
      {/* Hero Banner & Search Bar */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 50%, #10b981 100%)',
          borderRadius: 'var(--radius-xl)',
          padding: '2.5rem 2rem',
          color: 'white',
          marginBottom: '2rem',
          boxShadow: '0 10px 25px -5px rgba(13, 148, 136, 0.3)',
        }}
      >
        <div style={{ maxWidth: '780px', margin: '0 auto', textAlign: 'center' }}>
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
            <Sparkles size={14} /> National Generic Medicine & Bioequivalence Engine
          </div>
          <h2 style={{ fontSize: '2.1rem', fontWeight: 800, marginBottom: '0.65rem' }}>
            Find Affordable Bioequivalent Medicines
          </h2>
          <p style={{ fontSize: '1rem', opacity: 0.9, marginBottom: '1.75rem', lineHeight: 1.5 }}>
            Save up to 75% on healthcare bills by discovering clinically identical PMBJP Jan Aushadhi
            and bioequivalent generic alternatives with guaranteed pharmacological potency.
          </p>

          {/* Search Box */}
          <form
            onSubmit={handleSearchSubmit}
            style={{
              display: 'flex',
              gap: '0.5rem',
              background: 'white',
              padding: '0.45rem',
              borderRadius: 'var(--radius-lg)',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.15)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', flex: 1, paddingLeft: '0.75rem' }}>
              <Search size={20} color="#0d9488" style={{ marginRight: '0.5rem' }} />
              <input
                type="text"
                placeholder="Search brand (e.g. Augmentin, Lipitor), salt (Amoxicillin, Atorvastatin), or symptom (fever, acidity)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{
                  width: '100%',
                  border: 'none',
                  outline: 'none',
                  fontSize: '0.98rem',
                  color: '#0f172a',
                }}
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 1.75rem' }}>
              Search Catalog
            </button>
          </form>

          {/* Search filter tags */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              marginTop: '1.25rem',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: '0.8rem', opacity: 0.85, fontWeight: 600 }}>Filter:</span>
            {[
              { id: 'all', label: 'All Modes' },
              { id: 'brand', label: 'Brand Name' },
              { id: 'salt', label: 'Generic Salt' },
              { id: 'symptom', label: 'Symptom / Indication' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setSearchType(f.id)}
                style={{
                  background: searchType === f.id ? 'white' : 'rgba(255, 255, 255, 0.2)',
                  color: searchType === f.id ? '#0d9488' : 'white',
                  padding: '0.25rem 0.75rem',
                  borderRadius: '9999px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  transition: 'all 0.15s ease',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selected for Comparison Floating Bar */}
      {selectedForCompare.length > 0 && (
        <div
          style={{
            position: 'sticky',
            top: '75px',
            zIndex: 40,
            background: '#ffffff',
            border: '2px solid #0d9488',
            borderRadius: 'var(--radius-lg)',
            padding: '0.85rem 1.25rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Scale size={20} color="#0d9488" />
            <div>
              <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>
                Comparison Dock ({selectedForCompare.length} / 4 medicines selected)
              </strong>
              <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.2rem' }}>
                {selectedForCompare.map((m) => (
                  <span
                    key={m.id}
                    className="badge badge-brand"
                    style={{ fontSize: '0.75rem', textTransform: 'none' }}
                  >
                    {m.brand_name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className="btn btn-primary btn-sm"
              onClick={onNavigateToCompare}
              disabled={selectedForCompare.length < 2}
            >
              Open Comparison Matrix <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Catalog Results Grid */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
          Medicines Catalog {loading ? '(Searching...)' : `(${results.length} found)`}
        </h3>
        <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
          Showing certified pharmaceutical monographs & verified MRPs
        </span>
      </div>

      {results.length === 0 && !loading && (
        <div className="card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem' }}>
          <Pill size={42} color="#94a3b8" style={{ marginBottom: '0.75rem' }} />
          <h4 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#334155' }}>No medicines found</h4>
          <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0.35rem auto 1.25rem auto' }}>
            Try searching by chemical salt (e.g. "amoxicillin", "atorvastatin", "paracetamol") or symptom (e.g. "fever", "heartburn").
          </p>
          <button className="btn btn-outline btn-sm" onClick={() => { setQuery(''); setSearchType('all'); }}>
            Reset Filters
          </button>
        </div>
      )}

      <div className="grid-3">
        {results.map(({ medicine: med, has_cheaper_generic, max_savings_percentage, cheapest_unit_price }) => {
          const inCompare = isSelectedForCompare(med.id);
          return (
            <div key={med.id} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
              {/* Header Badges */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.65rem' }}>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <span className={med.prescription_required ? 'badge badge-schedule' : 'badge badge-otc'}>
                    {med.schedule_category}
                  </span>
                  <span className="badge badge-brand">{med.dosage_form}</span>
                </div>

                {has_cheaper_generic && (
                  <span className="badge badge-savings" title="Bioequivalent generic available">
                    <TrendingDown size={11} style={{ marginRight: '2px' }} />
                    Save {max_savings_percentage}%
                  </span>
                )}
              </div>

              {/* Title & Active Salt */}
              <h4 style={{ fontSize: '1.12rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.2rem' }}>
                {med.brand_name}
              </h4>
              <p style={{ fontSize: '0.82rem', color: '#0d9488', fontWeight: 600, marginBottom: '0.45rem' }}>
                {med.composition}
              </p>
              <p style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '0.85rem' }}>
                Mfr: {med.manufacturer} • Pack: {med.pack_size}
              </p>

              {/* Clinical Uses summary snippet */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.55rem 0.75rem',
                  fontSize: '0.79rem',
                  color: '#475569',
                  marginBottom: '1rem',
                  flex: 1,
                }}
              >
                <strong>Indication:</strong> {med.uses.slice(0, 95)}...
              </div>

              {/* Pricing breakdown */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  borderTop: '1px solid #f1f5f9',
                  paddingTop: '0.75rem',
                  marginBottom: '1rem',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                    Unit Price
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                    ₹{med.unit_price.toFixed(2)}
                    <span style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748b', marginLeft: '3px' }}>
                      / unit (MRP ₹{med.mrp.toFixed(2)})
                    </span>
                  </div>
                </div>

                {has_cheaper_generic && cheapest_unit_price && (
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.7rem', color: '#059669', fontWeight: 700 }}>
                      Generic from
                    </div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#059669' }}>
                      ₹{cheapest_unit_price.toFixed(2)}
                    </div>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1.2 }}
                  onClick={() => loadAlternatives(med)}
                >
                  <TrendingDown size={14} /> Alternatives
                </button>

                <button
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  onClick={() => setStoreModalMed(med)}
                  title="Check Live Pharmacy & Jan Aushadhi Store Stock"
                >
                  <Building size={14} color="#0d9488" /> Stores
                </button>

                <button
                  className={`btn btn-sm ${inCompare ? 'btn-danger' : 'btn-secondary'}`}
                  onClick={() => onSelectForCompare(med)}
                  title={inCompare ? 'Remove from comparison' : 'Add to compare'}
                >
                  <Scale size={14} /> {inCompare ? 'Remove' : 'Compare'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bioequivalent Generic Alternatives Modal / Drawer */}
      {selectedMedicine && (
        <div className="modal-overlay" onClick={() => setSelectedMedicine(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '750px' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
                  Bioequivalent Generic Substitution
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#64748b' }}>
                  Reference Formulation: <strong>{selectedMedicine.brand_name}</strong> ({selectedMedicine.strength})
                </p>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedMedicine(null)}
                style={{ padding: '0.3rem' }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              {alternativesLoading ? (
                <div style={{ textAlign: 'center', padding: '2.5rem' }}>
                  <Pill size={32} color="#0d9488" style={{ animation: 'pulseGlow 1s infinite' }} />
                  <p style={{ marginTop: '0.5rem', color: '#64748b', fontSize: '0.9rem' }}>
                    Matching identical active chemical salts in PMBJP Jan Aushadhi & Indian Pharmacopoeia database...
                  </p>
                </div>
              ) : alternativesData ? (
                <div>
                  {/* Reference Medicine Summary Banner */}
                  <div
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: 'var(--radius-md)',
                      padding: '1rem',
                      marginBottom: '1.25rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                        Brand You Selected
                      </div>
                      <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                        {selectedMedicine.brand_name}
                      </h4>
                      <p style={{ fontSize: '0.82rem', color: '#0d9488', fontWeight: 600 }}>
                        {selectedMedicine.composition}
                      </p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Current Unit Price</div>
                      <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>
                        ₹{selectedMedicine.unit_price.toFixed(2)}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        Pack MRP: ₹{selectedMedicine.mrp.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Clinical Advisory Banner */}
                  <div className="alert-box alert-info" style={{ marginBottom: '1.25rem' }}>
                    <Info size={20} style={{ flexShrink: 0 }} />
                    <div style={{ fontSize: '0.84rem' }}>{alternativesData.clinical_advisory}</div>
                  </div>

                  {/* List of Cheaper Generic Alternatives */}
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#334155', marginBottom: '0.75rem' }}>
                    Available Bioequivalent Alternatives ({alternativesData.alternatives.length} verified):
                  </h4>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {alternativesData.alternatives.map((alt) => (
                      <div
                        key={alt.id}
                        style={{
                          background: alt.is_cheaper ? '#f0fdf4' : '#ffffff',
                          border: alt.is_cheaper ? '1px solid #86efac' : '1px solid #e2e8f0',
                          borderRadius: 'var(--radius-md)',
                          padding: '1rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem' }}>
                            <strong style={{ fontSize: '0.98rem', color: '#0f172a' }}>{alt.brand_name}</strong>
                            {alt.is_cheaper && (
                              <span className="badge badge-savings">Save {alt.savings_percentage}%</span>
                            )}
                            <span className="badge badge-generic">Bioequivalent</span>
                          </div>
                          <p style={{ fontSize: '0.8rem', color: '#475569' }}>
                            Manufacturer: <strong>{alt.manufacturer}</strong> • Pack: {alt.pack_size}
                          </p>
                          <p style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 600, marginTop: '2px' }}>
                            Save ₹{alt.savings_amount_per_unit.toFixed(2)} per unit compared to {selectedMedicine.brand_name}
                          </p>

                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ marginTop: '0.45rem', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.76rem', padding: '0.3rem 0.65rem' }}
                            onClick={() => setStoreModalMed({ id: alt.id, brand_name: alt.brand_name, composition: alt.generic_name || selectedMedicine.composition })}
                          >
                            <Building size={12} color="#0d9488" /> Check Store Stock
                          </button>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Unit Price</div>
                          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: alt.is_cheaper ? '#059669' : '#0f172a' }}>
                            ₹{alt.unit_price.toFixed(2)}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>MRP: ₹{alt.mrp.toFixed(2)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                  No alternative formulations found.
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setSelectedMedicine(null)}>
                Close
              </button>
              {selectedMedicine && (
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    onSelectForCompare(selectedMedicine);
                    setSelectedMedicine(null);
                  }}
                >
                  <Scale size={15} /> Add to Compare Dock
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Store Availability Modal on Demand */}
      {storeModalMed && (
        <StoreAvailabilityModal
          isOpen={true}
          onClose={() => setStoreModalMed(null)}
          medicine={storeModalMed}
        />
      )}
    </div>
  );
}
