import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:3000/api',
  timeout: 10000
})

export const roomApi = {
  getAll: () => api.get('/rooms'),
  getById: (id) => api.get(`/rooms/${id}`),
  getAvailableSlots: (roomId, date) => api.get(`/rooms/${roomId}/slots?date=${date}`)
}

export const bookingApi = {
  getAll: (params) => api.get('/bookings', { params }),
  getById: (id) => api.get(`/bookings/${id}`),
  create: (data) => api.post('/bookings', data),
  update: (id, data) => api.put(`/bookings/${id}`, data),
  cancel: (id) => api.delete(`/bookings/${id}`),
  getWeekTimeline: (weekStart) => {
    const params = weekStart ? { weekStart } : {}
    return api.get('/bookings/week/timeline', { params })
  },
  findAvailableRooms: (data) => api.post('/bookings/available-rooms', data)
}

export const statsApi = {
  getTodayStats: () => api.get('/stats/today'),
  getWeekStats: (weekStart) => {
    const params = weekStart ? { weekStart } : {}
    return api.get('/stats/week', { params })
  }
}

export default api
