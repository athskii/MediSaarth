const API_BASE = '/api/v1';

// Helper to get JWT token
export function getAuthToken() {
  return localStorage.getItem('medisaarth_token') || localStorage.getItem('medisource_token') || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem('medisaarth_token', token);
    localStorage.setItem('medisource_token', token);
  } else {
    localStorage.removeItem('medisaarth_token');
    localStorage.removeItem('medisource_token');
  }
}

async function request(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    ...options.headers,
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = 'An unexpected error occurred.';
    try {
      const errorData = await response.json();
      errorDetail = errorData.detail || errorData.message || JSON.stringify(errorData);
    } catch {
      errorDetail = `HTTP ${response.status}: ${response.statusText}`;
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export const api = {
  // Authentication & Profile
  auth: {
    login: async (email, password) => {
      const data = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (data.access_token) {
        setAuthToken(data.access_token);
      }
      return data;
    },
    registerPatient: async (data) => {
      const res = await request('/auth/register/patient', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (res.access_token) {
        setAuthToken(res.access_token);
      }
      return res;
    },
    registerDoctor: async (data) => {
      const res = await request('/auth/register/doctor', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (res.access_token) {
        setAuthToken(res.access_token);
      }
      return res;
    },
    me: () => request('/auth/me'),
  },

  // Medicines Catalog, Bioequivalent Generics & Comparison
  medicines: {
    search: (query = '', type = 'all', limit = 20) =>
      request(`/medicines/search?q=${encodeURIComponent(query)}&type=${type}&limit=${limit}`),
    getById: (id) => request(`/medicines/${id}`),
    getAlternatives: (id) => request(`/medicines/${id}/alternatives`),
    compare: (medicineIds) =>
      request('/medicines/compare', {
        method: 'POST',
        body: JSON.stringify({ medicine_ids: medicineIds }),
      }),
  },

  // Pharmacy & PMBJP Jan Aushadhi Kendra Store Locator
  stores: {
    getAvailability: (medicineId, params = {}) => {
      const searchParams = new URLSearchParams();
      if (params.city) searchParams.set('city', params.city);
      if (params.store_type) searchParams.set('store_type', params.store_type);
      if (params.in_stock_only) searchParams.set('in_stock_only', 'true');
      const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';
      return request(`/stores/medicine/${medicineId}${qs}`);
    },
    searchStores: (params = {}) => {
      const searchParams = new URLSearchParams();
      if (params.q) searchParams.set('q', params.q);
      if (params.medicine_id) searchParams.set('medicine_id', params.medicine_id);
      if (params.city) searchParams.set('city', params.city);
      if (params.store_type) searchParams.set('store_type', params.store_type);
      if (params.in_stock_only) searchParams.set('in_stock_only', 'true');
      const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';
      return request(`/stores${qs}`);
    },
    getById: (storeId) => request(`/stores/${storeId}`),
    reserveStock: (storeId, payload) =>
      request(`/stores/${storeId}/reserve`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    // Store Admin & Credential Management
    getAdminStores: (params = {}) => {
      const q = new URLSearchParams();
      if (params.search) q.append('search', params.search);
      if (params.city) q.append('city', params.city);
      if (params.store_type) q.append('store_type', params.store_type);
      const queryStr = q.toString() ? `?${q.toString()}` : '';
      return request(`/stores/admin/all${queryStr}`);
    },
    createStore: (data) =>
      request('/stores/admin/create', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateStoreCredentials: (storeId, data) =>
      request(`/stores/admin/${storeId}/credentials`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    // Store Portal & Dispensary Orders
    getMyStore: () => request('/stores/my-store'),
    getStoreOrders: (storeId, params = {}) => {
      const q = new URLSearchParams();
      if (params.status_filter) q.append('status_filter', params.status_filter);
      if (params.source_filter) q.append('source_filter', params.source_filter);
      const queryStr = q.toString() ? `?${q.toString()}` : '';
      return request(`/stores/${storeId}/orders${queryStr}`);
    },
    updateStoreOrderStatus: (storeId, orderId, data) =>
      request(`/stores/${storeId}/orders/${orderId}/status`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    dispenseStoreReservation: (storeId, reservationId) =>
      request(`/stores/${storeId}/reservations/${reservationId}/dispense`, {
        method: 'PUT',
      }),
  },

  // RAG Conversational Health Assistant
  assistant: {
    chat: async (message, sessionId = null, language = 'en') => {
      let token = getAuthToken();
      if (!token) {
        try {
          const authRes = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: 'patient@medisaarth.com',
              password: 'Patient@123456',
            }),
          });
          if (authRes.ok) {
            const data = await authRes.json();
            if (data.token) {
              setAuthToken(data.token);
            }
          }
        } catch (e) {
          console.warn('Auto auth session fallback for assistant:', e);
        }
      }

      const geminiApiKey = localStorage.getItem('medisaarth_gemini_key') || localStorage.getItem('medisource_gemini_key') || '';

      return request('/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({
          content: message,
          message,
          session_id: sessionId,
          language,
          gemini_api_key: geminiApiKey || undefined,
        }),
      });
    },
    getSessions: () => request('/assistant/sessions'),
    getSession: (sessionId) => request(`/assistant/sessions/${sessionId}`),
  },

  // Prescriptions & OCR
  prescriptions: {
    upload: (file, patientNotes = '') => {
      const formData = new FormData();
      formData.append('file', file);
      if (patientNotes) {
        formData.append('patient_notes', patientNotes);
      }
      return request('/prescriptions/upload', {
        method: 'POST',
        body: formData,
      });
    },
    getMine: () => request('/prescriptions'),
    getById: (id) => request(`/prescriptions/${id}`),
    updateItem: (itemId, updateData) =>
      request(`/prescriptions/items/${itemId}`, {
        method: 'PUT',
        body: JSON.stringify(updateData),
      }),
    checkInteractions: (prescriptionId) =>
      request(`/interactions/prescription/${prescriptionId}`),
  },

  // Drug-Drug Interaction Matrix
  interactions: {
    check: (medicineIds = [], saltNames = []) =>
      request('/interactions/check', {
        method: 'POST',
        body: JSON.stringify({
          medicine_ids: medicineIds,
          salt_names: saltNames,
        }),
      }),
  },

  // Doctor Verification Portal
  doctor: {
    getQueue: (status = 'PENDING') => request(`/doctor/queue?status=${status}`),
    getReviewDetail: (id) => request(`/doctor/prescriptions/${id}/review`),
    reviewItem: (itemId, reviewData) =>
      request(`/doctor/items/${itemId}/review`, {
        method: 'POST',
        body: JSON.stringify(reviewData),
      }),
    verifyAndSign: (prescriptionId, signData) =>
      request(`/doctor/prescriptions/${prescriptionId}/verify-and-sign`, {
        method: 'POST',
        body: JSON.stringify(signData),
      }),
    rejectPrescription: (prescriptionId, reason) =>
      request(`/doctor/prescriptions/${prescriptionId}/reject`, {
        method: 'POST',
        body: JSON.stringify({ rejection_reason: reason }),
      }),
  },

  // GS1 Strip Scanner & Verification
  scanner: {
    lookupStrip: (payload) =>
      request('/scanner/lookup', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    verifyRxPublic: (digitalSignature) =>
      request('/scanner/verify-rx', {
        method: 'POST',
        body: JSON.stringify({ digital_signature: digitalSignature }),
      }),
  },

  // Medication Reminders & Compliance
  reminders: {
    list: (activeOnly = true) => request(`/reminders?active_only=${activeOnly}`),
    create: (reminderData) =>
      request('/reminders', {
        method: 'POST',
        body: JSON.stringify(reminderData),
      }),
    update: (id, updateData) =>
      request(`/reminders/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updateData),
      }),
    delete: (id) =>
      request(`/reminders/${id}`, {
        method: 'DELETE',
      }),
    logDose: (reminderId, logData) =>
      request(`/reminders/${reminderId}/logs`, {
        method: 'POST',
        body: JSON.stringify(logData),
      }),
    getAdherenceStats: (days = 30) => request(`/reminders/analytics/adherence?days=${days}`),
  },

  // Administration & Medicine Management Module
  admin: {
    getOverview: () => request('/admin/medicines/overview'),
    getMedicines: (params = {}) => {
      const q = new URLSearchParams();
      if (params.search) q.append('q', params.search);
      if (params.dosage_form && params.dosage_form !== 'all') q.append('dosage_form', params.dosage_form);
      if (params.status && params.status !== 'all') q.append('status', params.status);
      if (params.verification_status && params.verification_status !== 'all') q.append('verification_status', params.verification_status);
      if (params.stock_status && params.stock_status !== 'all') q.append('stock_status', params.stock_status);
      if (params.sort_by) q.append('sort_by', params.sort_by);
      if (params.sort_dir) q.append('sort_dir', params.sort_dir);
      if (params.page) q.append('page', params.page);
      if (params.page_size) q.append('page_size', params.page_size);
      const queryStr = q.toString() ? `?${q.toString()}` : '';
      return request(`/admin/medicines${queryStr}`);
    },
    getMedicineDetail: (id) => request(`/admin/medicines/${id}`),
    createMedicine: (data) =>
      request('/admin/medicines', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateMedicine: (id, data) =>
      request(`/admin/medicines/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    toggleArchive: (id) =>
      request(`/admin/medicines/${id}/archive`, {
        method: 'PATCH',
      }),
    updateVerification: (id, status) =>
      request(`/admin/medicines/${id}/verification?status=${encodeURIComponent(status)}`, {
        method: 'PATCH',
      }),
    deleteMedicine: (id, hard = false) =>
      request(`/admin/medicines/${id}?hard=${hard}`, {
        method: 'DELETE',
      }),
    getBatches: (params = {}) => {
      const q = new URLSearchParams();
      if (params.medicine_id) q.append('medicine_id', params.medicine_id);
      if (params.low_stock_only) q.append('low_stock_only', 'true');
      if (params.expired_only) q.append('expired_only', 'true');
      if (params.nearing_expiry_only) q.append('nearing_expiry_only', 'true');
      const queryStr = q.toString() ? `?${q.toString()}` : '';
      return request(`/admin/batches${queryStr}`);
    },
    createBatch: (medId, batchData) =>
      request(`/admin/medicines/${medId}/batches`, {
        method: 'POST',
        body: JSON.stringify(batchData),
      }),
    updateBatch: (medId, batchId, batchData) =>
      request(`/admin/medicines/${medId}/batches/${batchId}`, {
        method: 'PUT',
        body: JSON.stringify(batchData),
      }),
    deleteBatch: (medId, batchId) =>
      request(`/admin/medicines/${medId}/batches/${batchId}`, {
        method: 'DELETE',
      }),
    getAlternatives: (medId) => request(`/admin/medicines/${medId}/alternatives`),
    getAuditLogs: (params = {}) => {
      const q = new URLSearchParams();
      if (params.medicine_id) q.append('medicine_id', params.medicine_id);
      if (params.action) q.append('action', params.action);
      if (params.limit) q.append('limit', params.limit);
      const queryStr = q.toString() ? `?${q.toString()}` : '';
      return request(`/admin/medicines/audit-logs${queryStr}`);
    },
    downloadExportCsv: async () => {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE}/admin/medicines/export/csv`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to export medicine records CSV');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `medisaarth_medicines_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    },
    importCsv: (file) => {
      const formData = new FormData();
      formData.append('file', file);
      return request('/admin/medicines/import/csv', {
        method: 'POST',
        body: formData,
      });
    },
    getPendingDoctors: () => request('/admin/doctors/pending'),
    verifyDoctor: (doctorId, data) =>
      request(`/admin/doctors/${doctorId}/verify`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    // Orders & Fulfillment Management
    getOrders: (params = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.append('page', params.page);
      if (params.page_size) q.append('page_size', params.page_size);
      if (params.status && params.status !== 'all') q.append('status', params.status);
      if (params.store_id && params.store_id !== 'all') q.append('store_id', params.store_id);
      if (params.order_source && params.order_source !== 'all') q.append('order_source', params.order_source);
      if (params.search) q.append('search', params.search);
      const queryStr = q.toString() ? `?${q.toString()}` : '';
      return request(`/admin/orders${queryStr}`);
    },
    getOrderStats: () => request('/admin/orders/stats'),
    getOrderDetail: (orderId) => request(`/admin/orders/${orderId}`),
    updateOrderStatus: (orderId, data) =>
      request(`/admin/orders/${orderId}/status`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    createOrder: (data) =>
      request('/admin/orders', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    deleteOrder: (orderId) =>
      request(`/admin/orders/${orderId}`, {
        method: 'DELETE',
      }),
  },
};

