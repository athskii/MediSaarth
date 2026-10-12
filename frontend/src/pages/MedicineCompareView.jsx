import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  Scale,
  CheckCircle,
  AlertTriangle,
  TrendingDown,
  Info,
  ShieldAlert,
  ArrowRight,
  RefreshCw,
  Plus,
  Trash2,
  Search,
  Pill,
  Sparkles,
  X,
  Building
} from 'lucide-react';
import StoreAvailabilityModal from '../components/StoreAvailabilityModal';

const PRESET_COMPARISONS = [
  {
    name: 'Amoxicillin-Clavulanate 625 (Antibiotic Generics)',
    ids: ['med-001', 'med-002', 'med-003'],
    badge: '71% Max Savings',
  },
  {
    name: 'Atorvastatin 20mg (Cholesterol Statins)',
    ids: ['med-010', 'med-011', 'med-012'],
    badge: '90% Max Savings',
  },
  {
    name: 'Pantoprazole + Domperidone (Antacid GERD)',
    ids: ['med-007', 'med-008', 'med-009'],
    badge: '79% Max Savings',
  },
  {
    name: 'Drug Interaction Hazard (Pan-D vs Lipitor)',
    ids: ['med-007', 'med-010'],
    badge: 'Safety Alert DDI',
  },
];

const POPULAR_CATALOG_MEDS = [
  { id: 'med-001', name: 'Augmentin 625 Duo', form: 'Tab', price: 204.5 },
  { id: 'med-002', name: 'Moxikind-CV 625', form: 'Tab', price: 122.0 },
  { id: 'med-003', name: 'Generic Amoxy-Clav (Jan Aushadhi)', form: 'Tab', price: 58.5 },
  { id: 'med-007', name: 'Pan-D', form: 'Cap', price: 199.0 },
  { id: 'med-008', name: 'Pantocid DSR', form: 'Cap', price: 215.0 },
  { id: 'med-009', name: 'Generic Pantoprazole-Domperidone', form: 'Cap', price: 42.0 },
  { id: 'med-010', name: 'Lipitor 20', form: 'Tab', price: 380.0 },
  { id: 'med-011', name: 'Atorva 20', form: 'Tab', price: 145.0 },
  { id: 'med-012', name: 'Generic Atorvastatin 20', form: 'Tab', price: 35.0 },
  { id: 'med-004', name: 'Dolo 650', form: 'Tab', price: 34.0 },
  { id: 'med-006', name: 'Generic Paracetamol 650', form: 'Tab', price: 14.0 },
  { id: 'med-013', name: 'Telma 40', form: 'Tab', price: 156.0 },
];

export default function MedicineCompareView({
  selectedForCompare = [],
  onClearCompare,
  onRemoveFromCompare,
  onSelectForCompare,
  onNavigateToSearch,
}) {
  const [activeMedicineIds, setActiveMedicineIds] = useState([]);
  const [comparisonData, setComparisonData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activePresetIndex, setActivePresetIndex] = useState(-1);
  const [storeModalMed, setStoreModalMed] = useState(null);

  // Sync external selectedForCompare (only compares when manually selected)
  useEffect(() => {
    if (selectedForCompare.length >= 2 && selectedForCompare.length <= 4) {
      const ids = selectedForCompare.map((m) => m.id);
      setActiveMedicineIds(ids);
      loadComparison(ids);
    } else if (selectedForCompare.length === 1) {
      // 1 item selected: show single item plus suggest adding more
      setActiveMedicineIds([selectedForCompare[0].id]);
      setComparisonData(null);
    } else if (selectedForCompare.length === 0) {
      // Nothing selected: remain empty until user manually selects medicines
      setActiveMedicineIds([]);
      setComparisonData(null);
      setActivePresetIndex(-1);
    }
  }, [selectedForCompare]);

  // Handle in-page live search for medicines
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await api.medicines.search(searchQuery.trim(), 'all', 6);
        const items = res.results || [];
        setSearchResults(items);
      } catch (err) {
        console.warn('Medicine search failed:', err);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadComparison = async (ids) => {
    if (!ids || ids.length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.medicines.compare(ids);
      setComparisonData(data);
    } catch (err) {
      setError(`Failed to compare medicines: ${err.message}. Please verify the backend is running.`);
      setComparisonData(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPreset = (preset, index) => {
    setActivePresetIndex(index);
    setActiveMedicineIds(preset.ids);
    loadComparison(preset.ids);
  };

  const handleAddMedicineId = (medId) => {
    if (activeMedicineIds.includes(medId)) return;
    if (activeMedicineIds.length >= 4) {
      alert('You can compare a maximum of 4 medicines simultaneously.');
      return;
    }
    const newIds = [...activeMedicineIds, medId];
    setActiveMedicineIds(newIds);
    setSearchQuery('');
    setSearchResults([]);
    if (newIds.length >= 2) {
      loadComparison(newIds);
    }
  };

  const handleRemoveMedicineId = (medId) => {
    const newIds = activeMedicineIds.filter((id) => id !== medId);
    setActiveMedicineIds(newIds);
    if (onRemoveFromCompare) {
      onRemoveFromCompare(medId);
    }
    if (newIds.length >= 2) {
      loadComparison(newIds);
    } else {
      setComparisonData(null);
    }
  };

  const handleClear = () => {
    if (onClearCompare) onClearCompare();
    setActiveMedicineIds([]);
    setComparisonData(null);
    setActivePresetIndex(-1);
  };

  return (
    <div className="fade-in">
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Scale color="#0d9488" size={26} /> Side-by-Side Medicine Comparison Engine
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#64748b' }}>
            Compare 2 to 4 pharmaceutical formulations across bioequivalence, chemical composition, unit pricing, and drug safety.
          </p>
        </div>

        {/* Quick Presets (Manual load only) */}
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Quick Presets:</span>
          {PRESET_COMPARISONS.map((p, idx) => (
            <button
              key={idx}
              className={`btn btn-sm ${activePresetIndex === idx && activeMedicineIds.join(',') === p.ids.join(',') ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleSelectPreset(p, idx)}
              style={{ fontSize: '0.78rem' }}
            >
              <Sparkles size={13} /> {p.name.split(' (')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive In-Page Medicine Selector & Quick Pills */}
      <div className="card" style={{ marginBottom: '1.5rem', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: '#0f172a', fontSize: '0.95rem' }}>
            <Pill size={16} color="#0d9488" /> Active Comparison Medicines ({activeMedicineIds.length}/4 selected)
          </div>
          {activeMedicineIds.length > 0 && (
            <button className="btn btn-secondary btn-sm" onClick={handleClear} style={{ fontSize: '0.75rem' }}>
              <Trash2 size={12} /> Clear Selection
            </button>
          )}
        </div>

        {/* Active Medicine Chips */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem', alignItems: 'center' }}>
          {activeMedicineIds.map((id) => {
            const medInComparison = comparisonData?.medicines?.find((m) => m.id === id);
            const medInPopular = POPULAR_CATALOG_MEDS.find((m) => m.id === id);
            const label = medInComparison?.brand_name || medInPopular?.name || id;
            const price = medInComparison?.unit_price || medInPopular?.price;
            return (
              <span
                key={id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  background: '#ffffff',
                  border: '1.5px solid #0d9488',
                  color: '#0f766e',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '9999px',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  boxShadow: 'var(--shadow-sm)'
                }}
              >
                <span>{label}</span>
                {price && <span style={{ color: '#059669', fontSize: '0.75rem' }}>₹{price.toFixed(2)}</span>}
                <button
                  onClick={() => handleRemoveMedicineId(id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    padding: 0
                  }}
                  title="Remove from comparison"
                >
                  <X size={14} />
                </button>
              </span>
            );
          })}

          {activeMedicineIds.length < 4 && (
            <span style={{ fontSize: '0.78rem', color: '#64748b', fontStyle: 'italic' }}>
              (+ Add up to {4 - activeMedicineIds.length} more)
            </span>
          )}
        </div>

        {/* Live Search Input & Quick Pills */}
        <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 'var(--radius-md)', padding: '0.45rem 0.75rem' }}>
            <Search size={16} color="#94a3b8" style={{ marginRight: '0.5rem' }} />
            <input
              type="text"
              placeholder="Search catalog to add medicine (e.g. Augmentin, Pan-D, Dolo, Atorva, Telma)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ border: 'none', outline: 'none', width: '100%', fontSize: '0.88rem' }}
            />
            {isSearching && <RefreshCw size={14} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />}
          </div>

          {/* Search Dropdown Results */}
          {searchResults.length > 0 && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-md)',
                zIndex: 40,
                marginTop: '4px',
                maxHeight: '260px',
                overflowY: 'auto'
              }}
            >
              {searchResults.map((med) => {
                const isSelected = activeMedicineIds.includes(med.id);
                return (
                  <div
                    key={med.id}
                    onClick={() => handleAddMedicineId(med.id)}
                    style={{
                      padding: '0.65rem 1rem',
                      borderBottom: '1px solid #f1f5f9',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: isSelected ? 'default' : 'pointer',
                      background: isSelected ? '#f8fafc' : '#ffffff',
                      opacity: isSelected ? 0.6 : 1
                    }}
                  >
                    <div>
                      <strong style={{ color: '#0f172a', fontSize: '0.88rem' }}>{med.brand_name}</strong>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {med.dosage_form} • {med.strength} • ₹{med.unit_price?.toFixed(2)}/unit
                      </div>
                    </div>
                    <button
                      className="btn btn-secondary btn-sm"
                      disabled={isSelected || activeMedicineIds.length >= 4}
                      style={{ fontSize: '0.75rem' }}
                    >
                      {isSelected ? 'Added' : '+ Add'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Formulary Chips Bar */}
        <div>
          <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
            Quick Formulary Picks:
          </div>
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            {POPULAR_CATALOG_MEDS.map((m) => {
              const isSelected = activeMedicineIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  onClick={() => isSelected ? handleRemoveMedicineId(m.id) : handleAddMedicineId(m.id)}
                  className="btn btn-secondary btn-sm"
                  style={{
                    fontSize: '0.74rem',
                    padding: '0.2rem 0.55rem',
                    background: isSelected ? '#ccfbf1' : '#ffffff',
                    borderColor: isSelected ? '#0d9488' : '#e2e8f0',
                    color: isSelected ? '#0f766e' : '#334155'
                  }}
                >
                  {isSelected ? `✓ ${m.name}` : `+ ${m.name}`}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Error notification */}
      {error && (
        <div className="alert-box alert-danger">
          <AlertTriangle size={20} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span>{error}</span>
            <button className="btn btn-primary btn-sm" onClick={() => loadComparison(activeMedicineIds)}>
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="card" style={{ textAlign: 'center', padding: '3.5rem' }}>
          <RefreshCw size={36} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ marginTop: '0.75rem', color: '#64748b', fontWeight: 600 }}>
            Analyzing pharmaceutical composition, price differentials, and drug interactions...
          </p>
        </div>
      )}

      {/* Need at least 2 items guide - Manual selection required */}
      {!loading && activeMedicineIds.length < 2 && (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 1.5rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 'var(--radius-lg)' }}>
          <div style={{
            width: '60px',
            height: '60px',
            borderRadius: '50%',
            background: '#e0f2fe',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1rem auto'
          }}>
            <Scale size={30} color="#0284c7" />
          </div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
            {activeMedicineIds.length === 0
              ? 'Select Medicines to Compare'
              : 'Add at Least 1 More Medicine to Compare'}
          </h3>
          <p style={{ color: '#475569', fontSize: '0.9rem', maxWidth: '520px', margin: '0 auto 1.5rem auto', lineHeight: 1.5 }}>
            {activeMedicineIds.length === 0
              ? 'Comparison runs only when medicines are manually selected. Use the search bar or formulary picks above, or browse the medicine catalog to compare bioequivalence, unit prices, and clinical safety.'
              : 'You have 1 medicine selected. Please select at least 1 more medicine (up to 4 total) to run side-by-side bioequivalence and pricing comparison.'}
          </p>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            {onNavigateToSearch && (
              <button
                className="btn btn-primary btn-sm"
                onClick={onNavigateToSearch}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem' }}
              >
                <Search size={14} /> Browse Medicine Catalog
              </button>
            )}
          </div>
        </div>
      )}

      {/* Comparison Results */}
      {!loading && comparisonData && activeMedicineIds.length >= 2 && (
        <div>
          {/* Summary Metric Cards */}
          <div className="grid-3" style={{ marginBottom: '1.5rem' }}>
            {/* Bioequivalence Verdict Card */}
            <div className="card" style={{ borderLeft: comparisonData.summary.is_bioequivalent_substitutable ? '4px solid #10b981' : '4px solid #f59e0b' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                Bioequivalence Status
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', marginTop: '0.2rem', marginBottom: '0.45rem' }}>
                {comparisonData.summary.is_bioequivalent_substitutable ? (
                  <span style={{ color: '#059669', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <CheckCircle size={18} /> Therapeutically Substitutable
                  </span>
                ) : (
                  <span style={{ color: '#d97706', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <AlertTriangle size={18} /> Non-Interchangeable
                  </span>
                )}
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#475569' }}>
                {comparisonData.summary.is_same_active_ingredient
                  ? 'Identical active chemical molecule across all formulations.'
                  : 'Different active chemical ingredients. Do not substitute without doctor advice.'}
              </p>
            </div>

            {/* Economics & Savings Card */}
            <div className="card" style={{ borderLeft: '4px solid #0d9488' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                Economic Savings Potential
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669', marginTop: '0.1rem' }}>
                Save up to {comparisonData.summary.max_savings_percentage}%
              </div>
              <p style={{ fontSize: '0.8rem', color: '#475569' }}>
                <strong>{comparisonData.summary.cheapest_brand_name}</strong> (₹{comparisonData.summary.cheapest_unit_price.toFixed(2)}/unit) vs{' '}
                <strong>{comparisonData.summary.highest_price_brand_name}</strong> (₹{comparisonData.summary.highest_unit_price.toFixed(2)}/unit).
              </p>
            </div>

            {/* Safety & DDI Screening Card */}
            <div className="card" style={{ borderLeft: comparisonData.interactions.total_interactions_found > 0 ? '4px solid #ef4444' : '4px solid #10b981' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                Cross-Drug Interaction Screen
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: '0.2rem', marginBottom: '0.45rem' }}>
                {comparisonData.interactions.total_interactions_found > 0 ? (
                  <span style={{ color: '#dc2626', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <ShieldAlert size={18} /> {comparisonData.interactions.total_interactions_found} Interaction(s) Detected
                  </span>
                ) : (
                  <span style={{ color: '#059669', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <CheckCircle size={18} /> No Direct Interactions
                  </span>
                )}
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#475569' }}>
                {comparisonData.interactions.total_interactions_found > 0
                  ? 'Severe or moderate pharmacological clash detected between these drugs.'
                  : 'Pairwise safety check verified across Indian Pharmacopoeia matrix.'}
              </p>
            </div>
          </div>

          {/* DDI Alert Banner if interactions detected */}
          {comparisonData.interactions.total_interactions_found > 0 && (
            <div className="alert-box alert-danger" style={{ marginBottom: '1.5rem' }}>
              <ShieldAlert size={24} style={{ flexShrink: 0 }} />
              <div>
                <strong style={{ fontSize: '0.95rem' }}>
                  Safety Alert: Pairwise Adverse Drug Interaction Identified!
                </strong>
                {comparisonData.interactions.interactions.map((inter, idx) => (
                  <div key={idx} style={{ marginTop: '0.45rem', fontSize: '0.85rem' }}>
                    <span className="badge" style={{ background: '#b91c1c', color: 'white', marginRight: '6px' }}>
                      {inter.severity}
                    </span>
                    <strong>{inter.drug_a_salt} + {inter.drug_b_salt}:</strong> {inter.description}
                    <div style={{ fontSize: '0.8rem', marginTop: '2px', opacity: 0.9 }}>
                      <em>Management:</em> {inter.management_advice}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Clinical Verdict Box */}
          <div className="alert-box alert-info" style={{ marginBottom: '1.5rem' }}>
            <Info size={22} style={{ flexShrink: 0 }} />
            <div>
              <strong style={{ fontSize: '0.92rem' }}>Clinical Pharmacological Verdict:</strong>
              <p style={{ fontSize: '0.86rem', marginTop: '0.25rem' }}>{comparisonData.summary.clinical_verdict}</p>
            </div>
          </div>

          {/* Side-by-Side Detailed Matrix Table */}
          <div className="card" style={{ padding: '0', overflow: 'hidden', marginBottom: '1.5rem' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                Detailed Pharmaceutical & Economic Comparison Matrix
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Highlighted yellow rows denote points of variance among compared medicines.
              </p>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th style={{ width: '22%' }}>Parameter</th>
                    {comparisonData.medicines.map((m) => (
                      <th key={m.id} style={{ width: `${78 / comparisonData.medicines.length}%` }}>
                        <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>{m.brand_name}</div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0d9488' }}>{m.strength}</div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ marginTop: '0.4rem', fontSize: '0.72rem', padding: '2px 8px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                          onClick={() => setStoreModalMed(m)}
                          title="Check Store Stock & Jan Aushadhi Availability"
                        >
                          <Building size={12} color="#0d9488" /> Check Stores
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparisonData.matrix.map((row, idx) => (
                    <tr key={idx} className={row.has_difference ? 'diff-row' : ''}>
                      <td style={{ fontWeight: 700, color: '#334155' }}>
                        {row.metric_name}
                        {row.has_difference && (
                          <span style={{ fontSize: '0.68rem', color: '#b45309', marginLeft: '6px', fontWeight: 600 }}>
                            (Differs)
                          </span>
                        )}
                      </td>
                      {comparisonData.medicines.map((m) => (
                        <td key={m.id} style={{ color: '#1e293b' }}>
                          {row.values[m.id]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Legal / Clinical Disclaimer */}
          <div style={{ fontSize: '0.78rem', color: '#64748b', fontStyle: 'italic', padding: '0.5rem 0' }}>
            {comparisonData.disclaimer}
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
