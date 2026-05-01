const express = require('express')
const cors = require('cors')
const path = require('path')

const roomsRouter = require('./routes/rooms')
const bookingsRouter = require('./routes/bookings')
const statsRouter = require('./routes/stats')

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use('/api/rooms', roomsRouter)
app.use('/api/bookings', bookingsRouter)
app.use('/api/stats', statsRouter)

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '会议室预约系统服务运行正常',
    timestamp: new Date().toISOString()
  })
})

app.use(express.static(path.join(__dirname, '../frontend/dist')))

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({
      success: false,
      error: 'API 接口不存在',
      errorCode: 'API_NOT_FOUND'
    })
  }
  res.sendFile(path.join(__dirname, '../frontend/dist/index.html'))
})

app.use((err, req, res, next) => {
  console.error('服务器错误:', err)
  res.status(500).json({
    success: false,
    error: '服务器内部错误',
    errorCode: 'INTERNAL_ERROR'
  })
})

app.listen(PORT, () => {
  console.log(`🚀 会议室预约系统后端服务已启动`)
  console.log(`📍 服务地址: http://localhost:${PORT}`)
  console.log(`📅 API 地址: http://localhost:${PORT}/api`)
  console.log(`💡 健康检查: http://localhost:${PORT}/api/health`)
})
