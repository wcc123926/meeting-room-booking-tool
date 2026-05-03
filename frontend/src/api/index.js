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
  exportCSV: (params) => {
    const queryString = new URLSearchParams(params).toString()
    const url = `http://localhost:3000/api/bookings/export/csv${queryString ? '?' + queryString : ''}`
    
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('GET', url, true)
      xhr.responseType = 'blob'
      
      xhr.onload = function() {
        if (this.status === 200) {
          const blob = this.response
          
          if (blob.type === 'application/json') {
            const reader = new FileReader()
            reader.onload = function() {
              try {
                const result = JSON.parse(reader.result)
                reject(result)
              } catch (e) {
                reject({ success: false, error: '解析响应失败', errorCode: 'PARSE_ERROR' })
              }
            }
            reader.readAsText(blob)
            return
          }
          
          const contentDisposition = xhr.getResponseHeader('Content-Disposition')
          let fileName = '会议室预约安排.csv'
          if (contentDisposition) {
            const matches = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/)
            if (matches != null && matches[1]) {
              fileName = decodeURIComponent(matches[1].replace(/['"]/g, ''))
            }
          }
          
          const link = document.createElement('a')
          link.href = window.URL.createObjectURL(blob)
          link.download = fileName
          document.body.appendChild(link)
          link.click()
          document.body.removeChild(link)
          window.URL.revokeObjectURL(link.href)
          
          resolve({ success: true, message: '导出成功' })
        } else {
          const blob = this.response
          const reader = new FileReader()
          reader.onload = function() {
            try {
              const result = JSON.parse(reader.result)
              reject(result)
            } catch (e) {
              reject({ success: false, error: '导出失败，服务器返回错误', errorCode: 'EXPORT_ERROR' })
            }
          }
          reader.readAsText(blob)
        }
      }
      
      xhr.onerror = function() {
        reject({ success: false, error: '网络错误，请检查网络连接', errorCode: 'NETWORK_ERROR' })
      }
      
      xhr.send()
    })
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
