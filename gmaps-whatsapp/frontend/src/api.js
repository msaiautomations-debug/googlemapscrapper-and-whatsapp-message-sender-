import axios from 'axios'

const BASE = import.meta.env.VITE_BACKEND_URL || ''

const api = axios.create({ baseURL: BASE })

export const scrapeAPI = {
  start: (data) => api.post('/api/scrape/start', data),
  getJob: (id) => api.get(`/api/scrape/job/${id}`),
  getJobs: () => api.get('/api/scrape/jobs'),
  getCategories: (query) => api.get(`/api/scrape/categories?query=${query}`),
}

export const leadsAPI = {
  getAll: (params) => api.get('/api/leads', { params }),
  getStats: () => api.get('/api/leads/stats'),
  markSent: (ids) => api.patch('/api/leads/mark-sent', { ids }),
  delete: (ids) => api.delete('/api/leads', { data: { ids } }),
  exportUrl: (ids) => `${BASE}/api/leads/export${ids ? `?ids=${ids.join(',')}` : ''}`,
}

export const whatsappAPI = {
  checkStatus: (config) => api.post('/api/whatsapp/status', config),
  sendBulk: (data) => api.post('/api/whatsapp/send-bulk', data),
}

export default api
