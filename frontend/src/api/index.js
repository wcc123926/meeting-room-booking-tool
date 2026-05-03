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
  findAvailableRooms: (data) => api.post('/bookings/available-rooms', data),
  exportCSV: async (params) => {
    try {
      const response = await api.get('/bookings/export/csv', {
        params,
        responseType: 'blob'
      })
      
      const contentType = response.headers['content-type']
      
      if (contentType && contentType.includes('application/json')) {
        const text = await new Response(response.data).text()
        try {
          const result = JSON.parse(text)
          throw result
        } catch (e) {
          throw { success: false, error: '解析响应失败', errorCode: 'PARSE_ERROR' }
        }
      }
      
      const contentDisposition = response.headers['content-disposition']
      let fileName = '会议室预约安排.csv'
      
      if (contentDisposition) {
        const matches = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/)
        if (matches != null && matches[1]) {
          fileName = decodeURIComponent(matches[1].replace(/['"]/g, ''))
        }
      }
      
      const link = document.createElement('a')
      link.href = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8' }))
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(link.href)
      
      return { success: true, message: '导出成功' }
      
    } catch (error) {
      if (error.response) {
        if (error.response.data instanceof Blob) {
          const text = await new Response(error.response.data).text()
          try {
            const result = JSON.parse(text)
            throw result
          } catch (e) {
            if (error.response.status === 404) {
              throw { success: false, error: '导出接口不存在，请检查后端服务是否已启动并包含最新代码', errorCode: 'API_NOT_FOUND' }
            }
            throw { success: false, error: `导出失败，服务器返回错误 (${error.response.status})`, errorCode: 'EXPORT_ERROR' }
          }
        }
        if (error.response.status === 404) {
          throw { success: false, error: '导出接口不存在，请检查后端服务是否已启动并包含最新代码', errorCode: 'API_NOT_FOUND' }
        }
        throw { success: false, error: `导出失败，服务器返回错误 (${error.response.status})`, errorCode: 'EXPORT_ERROR' }
      }
      if (error.request) {
        throw { success: false, error: '网络错误，请检查网络连接或后端服务是否已启动', errorCode: 'NETWORK_ERROR' }
      }
      throw error
    }
  }
}

export const statsApi = {
  getTodayStats: () => api.get('/stats/today'),
  getWeekStats: (weekStart) => {
    const params = weekStart ? { weekStart } : {}
    return api.get('/stats/week', { params })
  }
}

export default api
