import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Plus,
  RefreshCw,
  TrendingUp,
  Award,
  Calendar,
  X
} from 'lucide-react';

export default function RemindersView() {
  const { user, quickLoginAs } = useAuth();
  const [reminders, setReminders] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMedName, setNewMedName] = useState('');
  const [newDosage, setNewDosage] = useState('1 Tablet');
  const [newTimes, setNewTimes] = useState('09:00, 21:00');
  const [newMeal, setNewMeal] = useState('AFTER_FOOD');
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [remList, adherence] = await Promise.all([
        api.reminders.list(true),
        api.reminders.getAdherenceStats(30),
      ]);
      setReminders(remList || []);
      setStats(adherence);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogDose = async (reminderId, status) => {
    try {
      await api.reminders.logDose(reminderId, {
        status,
        notes: `Dose logged via web app: ${status}`,
      });
      loadData();
    } catch (err) {
      alert(`Failed to log dose: ${err.message}`);
    }
  };

  const handleCreateReminder = async (e) => {
    e.preventDefault();
    if (!newMedName.trim()) return;

    try {
      const timesList = newTimes.split(',').map((t) => t.trim()).filter(Boolean);
      await api.reminders.create({
        medicine_name: newMedName.trim(),
        dosage: newDosage.trim(),
        schedule_times: timesList,
        meal_relation: newMeal,
        start_date: new Date().toISOString().split('T')[0],
      });
      setShowAddModal(false);
      setNewMedName('');
      loadData();
    } catch (err) {
      alert(`Failed to create reminder: ${err.message}`);
    }
  };

  if (!user) {
    return (
      <div className="card fade-in" style={{ textAlign: 'center', padding: '3.5rem 1.5rem', maxWidth: '640px', margin: '2rem auto' }}>
        <Clock size={48} color="#0d9488" style={{ margin: '0 auto 1rem auto' }} />
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
          Medication Adherence & Daily Dose Compliance Tracker
        </h2>
        <p style={{ color: '#64748b', fontSize: '0.92rem', margin: '0.5rem 0 1.5rem 0' }}>
          Track daily medication schedules, meal timings, dose intakes, and compute adherence compliance analytics to prevent skipped doses and antibiotic resistance.
        </p>

        <button
          className="btn btn-primary"
          onClick={() => quickLoginAs('patient')}
          style={{ padding: '0.75rem 1.75rem', fontSize: '0.95rem' }}
        >
          Authenticate as Demo Patient
        </button>
      </div>
    );
  }

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Clock color="#0d9488" size={26} /> Medication Adherence & Smart Reminders
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#64748b' }}>
            Personalized medication schedules with meal association and real-time compliance reporting.
          </p>
        </div>

        <button className="btn btn-primary btn-sm" onClick={() => setShowAddModal(true)}>
          <Plus size={15} /> Add Medication Schedule
        </button>
      </div>

      {error && (
        <div className="alert-box alert-danger">
          <AlertTriangle size={20} />
          <div>{error}</div>
        </div>
      )}

      {/* Compliance Analytics Stats Bar */}
      {stats && (
        <div className="grid-4" style={{ marginBottom: '1.75rem' }}>
          <div className="card" style={{ borderLeft: '4px solid #0d9488' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Compliance Score
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0f766e', marginTop: '0.1rem' }}>
              {Math.round(stats.adherence_rate_percentage ?? stats.compliance_percentage ?? 100)}%
            </div>
            <span className="badge badge-generic" style={{ marginTop: '0.25rem' }}>
              Rating: {stats.adherence_badge || stats.compliance_rating || 'EXCELLENT'}
            </span>
          </div>

          <div className="card">
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Scheduled Doses (30 Days)
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0f172a', marginTop: '0.1rem' }}>
              {stats.total_doses_scheduled ?? 0}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Prescribed intake checkpoints</div>
          </div>

          <div className="card">
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Taken on Time
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669', marginTop: '0.1rem' }}>
              {stats.total_taken ?? stats.doses_taken ?? 0}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#059669', fontWeight: 600 }}>Active compliance count</div>
          </div>

          <div className="card">
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Missed / Skipped
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#dc2626', marginTop: '0.1rem' }}>
              {(stats.total_missed ?? stats.doses_missed ?? 0) + (stats.total_skipped ?? stats.doses_skipped ?? 0)}
            </div>

            <div style={{ fontSize: '0.78rem', color: '#dc2626' }}>Requires adherence focus</div>
          </div>
        </div>
      )}

      {/* Medication Reminder Cards */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
          Active Regimens ({reminders.length})
        </h3>
        <button className="btn btn-secondary btn-sm" onClick={loadData}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {loading && reminders.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
          <RefreshCw size={32} color="#0d9488" style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ marginTop: '0.5rem', color: '#64748b' }}>Loading active dose schedules...</p>
        </div>
      ) : reminders.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
          <Clock size={40} color="#cbd5e1" style={{ marginBottom: '0.5rem' }} />
          <h4 style={{ color: '#334155' }}>No medication schedules created yet</h4>
          <p style={{ color: '#64748b', fontSize: '0.88rem', margin: '0.25rem 0 1rem 0' }}>
            Set up adherence reminders for your prescribed medicines to track dose intakes.
          </p>
          <button className="btn btn-primary btn-sm" onClick={() => setShowAddModal(true)}>
            <Plus size={14} /> Add First Schedule
          </button>
        </div>
      ) : (
        <div className="grid-2">
          {reminders.map((rem) => (
            <div key={rem.id} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                <div>
                  <h4 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                    {rem.medicine_name}
                  </h4>
                  <p style={{ fontSize: '0.82rem', color: '#0d9488', fontWeight: 600 }}>
                    {rem.dosage} • {rem.meal_relation.replace('_', ' ')}
                  </p>
                </div>
                <span className="badge badge-brand">Active</span>
              </div>

              {/* Schedule timings pills */}
              <div style={{ display: 'flex', gap: '0.4rem', margin: '0.75rem 0', flexWrap: 'wrap' }}>
                {rem.schedule_times.map((time, idx) => (
                  <span
                    key={idx}
                    style={{
                      background: '#f1f5f9',
                      color: '#334155',
                      padding: '0.25rem 0.65rem',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    <Clock size={12} color="#0d9488" /> {time}
                  </span>
                ))}
              </div>

              {rem.next_scheduled_at && (
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1.25rem' }}>
                  Next Dose: <strong>{new Date(rem.next_scheduled_at).toLocaleString()}</strong>
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9' }}>
                <button
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1, background: '#10b981' }}
                  onClick={() => handleLogDose(rem.id, 'TAKEN')}
                >
                  <CheckCircle size={14} /> Log Taken
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  style={{ color: '#dc2626' }}
                  onClick={() => handleLogDose(rem.id, 'SKIPPED')}
                >
                  <XCircle size={14} /> Skip Dose
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Schedule Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                Add Medication Adherence Schedule
              </h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowAddModal(false)} style={{ padding: '0.3rem' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateReminder}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Medicine Name:</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Augmentin 625 Duo, Lipitor 20mg"
                    value={newMedName}
                    onChange={(e) => setNewMedName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Dosage Quantity:</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 1 Tablet, 1 Capsule, 5ml"
                    value={newDosage}
                    onChange={(e) => setNewDosage(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Scheduled Times (comma separated 24hr):</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 09:00, 21:00"
                    value={newTimes}
                    onChange={(e) => setNewTimes(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Meal Association:</label>
                  <select
                    className="form-input"
                    value={newMeal}
                    onChange={(e) => setNewMeal(e.target.value)}
                  >
                    <option value="AFTER_FOOD">After Meals (Postprandial)</option>
                    <option value="BEFORE_FOOD">Before Meals (Empty Stomach)</option>
                    <option value="WITH_FOOD">With Meals</option>
                    <option value="NO_RESTRICTION">No Specific Food Restriction</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
