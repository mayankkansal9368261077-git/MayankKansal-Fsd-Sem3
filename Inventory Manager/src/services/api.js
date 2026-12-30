import axios from 'axios';

// Backend base URL (adjust via VITE_API_BASE_URL in .env if needed)
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api';

const TOKEN_KEY = 'stockflow_token';
const USER_KEY = 'stockflow_user';

/**
 * Retrieves the JWT token from localStorage ("Remember me") or sessionStorage.
 */
export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
}

/**
 * Retrieves the stored user/shop profile matching the active session.
 */
export function getStoredUser() {
  const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Stores auth credentials securely according to the user's "Remember me" choice.
 */
export function setStoredAuth(token, user, rememberMe = true) {
  clearStoredAuth();
  const storage = rememberMe ? localStorage : sessionStorage;
  if (token) storage.setItem(TOKEN_KEY, token);
  if (user) storage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

// Optional callback registered by AuthContext so 401 responses update React state cleanly
let onUnauthorizedCallback = null;
export function registerUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Request interceptor: attach JWT token.
// IMPORTANT: Never attach a manually selected shopId — the backend determines
// the shop strictly from the verified JWT token.
api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: handle expired or invalid JWT sessions
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthRequest =
      url.includes('/auth/login') || url.includes('/auth/register');

    if (status === 401 && !isAuthRequest) {
      clearStoredAuth();
      if (typeof onUnauthorizedCallback === 'function') {
        onUnauthorizedCallback();
      } else if (
        typeof window !== 'undefined' &&
        !window.location.pathname.startsWith('/login')
      ) {
        window.location.href = '/login?expired=1';
      }
    }
    return Promise.reject(error);
  }
);

// -------------------- API Endpoint Modules --------------------
// Adjust paths or payload keys below if your Express backend differs.

export const authAPI = {
  // Expected payload: { email, password }
  login: (credentials) => api.post('/auth/login', credentials),
  // Expected payload: { ownerName, shopName, email, password }
  register: (payload) => api.post('/auth/register', payload),
};

export const productsAPI = {
  getAll: (params) => api.get('/products', { params }),
  getById: (id) => api.get(`/products/${id}`),
  create: (payload) => api.post('/products', payload),
  update: (id, payload) => api.put(`/products/${id}`, payload),
  remove: (id) => api.delete(`/products/${id}`),
  getHistory: (id) => api.get(`/products/${id}/history`),
};

export const suppliersAPI = {
  getAll: (params) => api.get('/suppliers', { params }),
  create: (payload) => api.post('/suppliers', payload),
  update: (id, payload) => api.put(`/suppliers/${id}`, payload),
  remove: (id) => api.delete(`/suppliers/${id}`),
};

export const customersAPI = {
  getAll: (params) => api.get('/customers', { params }),
  create: (payload) => api.post('/customers', payload),
  update: (id, payload) => api.put(`/customers/${id}`, payload),
  remove: (id) => api.delete(`/customers/${id}`),
};

export const stockAPI = {
  // Expected payload: { productId, type, quantity, date, supplierId?, customerId?, reference?, notes? }
  adjust: (payload) => api.post('/stock/adjust', payload),
};

export const purchasesAPI = {
  getAll: (params) => api.get('/purchases', { params }),
  create: (payload) => api.post('/purchases', payload),
};

export const salesAPI = {
  getAll: (params) => api.get('/sales', { params }),
  create: (payload) => api.post('/sales', payload),
};

export const reportsAPI = {
  getSummary: (params) => api.get('/reports/summary', { params }),
  getMonthly: (params) => api.get('/reports/monthly', { params }),
};

export default api;
