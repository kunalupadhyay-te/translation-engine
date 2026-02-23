import axios from 'axios'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({ baseURL: API_BASE })

// Attach token to every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('te_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// On 401, clear session and redirect to login
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('te_token')
      localStorage.removeItem('te_user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (email, password) => {
    const form = new URLSearchParams()
    form.append('username', email)
    form.append('password', password)
    return api.post('/auth/login', form, { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
  },
  me: () => api.get('/auth/me'),
  updateMe: (data) => api.patch('/auth/me', data),
  changeCity: (city) => api.post(`/auth/me/change-city?city=${encodeURIComponent(city)}`),
}

// ── Resources ─────────────────────────────────────────────────────────────────
export const resourcesAPI = {
  list: (params) => api.get('/resources', { params }),
  get: (id) => api.get(`/resources/${id}`),
  create: (data) => api.post('/resources', data),
  update: (id, data) => api.patch(`/resources/${id}`, data),
  delete: (id) => api.delete(`/resources/${id}`),
  cities: () => api.get('/resources/meta/cities'),
}

// ── Bookings ──────────────────────────────────────────────────────────────────
export const bookingsAPI = {
  create: (data) => api.post('/bookings', data),
  myBookings: () => api.get('/bookings/my'),
  cancel: (id) => api.patch(`/bookings/${id}/cancel`),
  orgIncoming: () => api.get('/bookings/org/incoming'),
  updateStatus: (id, data) => api.patch(`/bookings/${id}/status`, data),
}

// ── Messages ──────────────────────────────────────────────────────────────────
export const messagesAPI = {
  send: (data) => api.post('/messages', data),
  conversations: () => api.get('/messages/conversations'),
  thread: (partnerId) => api.get(`/messages/thread/${partnerId}`),
}

// ── Network ───────────────────────────────────────────────────────────────────
export const networkAPI = {
  people: (params) => api.get('/network/people', { params }),
  connect: (targetId) => api.post('/network/connect', { target_id: targetId }),
}

// ── Organizations ─────────────────────────────────────────────────────────────
export const orgsAPI = {
  register: (data) => api.post('/organizations', data),
  get: (id) => api.get(`/organizations/${id}`),
}

// ── Admin ─────────────────────────────────────────────────────────────────────
export const adminAPI = {
  pendingOrgs: () => api.get('/admin/orgs/pending'),
  verifyOrg: (id) => api.post(`/admin/orgs/${id}/verify`),
  stats: () => api.get('/admin/stats'),
}

export default api
