import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const msg = err.response?.data?.detail || err.message || 'Unknown error'
    return Promise.reject(new Error(msg))
  }
)

export const analyzeBug = (payload) => api.post('/bugs/analyze', payload).then(r => r.data)
export const listBugs = (params) => api.get('/bugs', { params }).then(r => r.data)
export const getBug = (id) => api.get(`/bugs/${id}`).then(r => r.data)
export const createBug = (data) => api.post('/bugs', data).then(r => r.data)
export const updateBug = (id, data) => api.patch(`/bugs/${id}`, data).then(r => r.data)
export const deleteBug = (id) => api.delete(`/bugs/${id}`).then(r => r.data)
export const getBugStats = () => api.get('/bugs/stats').then(r => r.data)
export const getOllamaStatus = () => api.get('/ollama/status').then(r => r.data)
export const getIndexStats = () => api.get('/index/stats').then(r => r.data)
export const rebuildIndex = () => api.post('/index/rebuild').then(r => r.data)
export const getHealth = () => api.get('/health').then(r => r.data)

export default api
