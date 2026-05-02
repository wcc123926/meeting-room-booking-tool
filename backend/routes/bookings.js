const express = require('express')
const router = express.Router()
const { v4: uuidv4 } = require('uuid')
const dayjs = require('dayjs')
const dataStore = require('../utils/dataStore')
const validation = require('../utils/validation')

router.get('/', (req, res) => {
  try {
    let bookings = dataStore.bookings.getAll()
    
    const { roomId, date, status } = req.query
    
    if (roomId) {
      bookings = bookings.filter(b => b.roomId === roomId)
    }
    
    if (date) {
      const targetDate = dayjs(date)
      bookings = bookings.filter(b => {
        const bookingDate = dayjs(b.startTime).format('YYYY-MM-DD')
        return bookingDate === targetDate.format('YYYY-MM-DD')
      })
    }
    
    if (status) {
      bookings = bookings.filter(b => b.status === status)
    }
    
    bookings = bookings.sort((a, b) => 
      dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf()
    )
    
    const rooms = dataStore.rooms.getAll()
    const roomMap = {}
    rooms.forEach(r => { roomMap[r.id] = r })
    
    const bookingsWithRoom = bookings.map(b => ({
      ...b,
      room: roomMap[b.roomId]
    }))
    
    res.json({
      success: true,
      data: bookingsWithRoom
    })
  } catch (error) {
    console.error('[GET /api/bookings] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

router.get('/:id', (req, res) => {
  try {
    const booking = dataStore.bookings.getById(req.params.id)
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        error: '预约不存在',
        errorCode: 'BOOKING_NOT_FOUND'
      })
    }
    
    const room = dataStore.rooms.getById(booking.roomId)
    
    res.json({
      success: true,
      data: {
        ...booking,
        room
      }
    })
  } catch (error) {
    console.error('[GET /api/bookings/:id] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

router.post('/', (req, res) => {
  console.log('[POST /api/bookings] 收到请求:', JSON.stringify(req.body, null, 2))
  
  const { title, organizer, roomId, startTime, endTime, attendees, description } = req.body
  
  if (!title || !organizer || !roomId || !startTime || !endTime) {
    console.log('[POST /api/bookings] 缺少必填字段')
    return res.status(400).json({
      success: false,
      error: '请填写必要信息（会议主题、预约人、会议室、开始时间、结束时间）',
      errorCode: 'MISSING_REQUIRED_FIELDS'
    })
  }
  
  try {
    const validationResult = validation.validateBooking({
      roomId,
      startTime,
      endTime,
      attendees
    })
    
    console.log('[POST /api/bookings] 验证结果:', validationResult)
    
    if (!validationResult.valid) {
      return res.status(400).json({
        success: false,
        error: validationResult.error,
        errorCode: validationResult.errorCode,
        conflicts: validationResult.conflicts
      })
    }
    
    const booking = {
      id: `booking-${uuidv4()}`,
      title,
      organizer,
      roomId,
      startTime: dayjs(startTime).toISOString(),
      endTime: dayjs(endTime).toISOString(),
      attendees: attendees || 1,
      description: description || '',
      status: 'active',
      createdAt: new Date().toISOString()
    }
    
    console.log('[POST /api/bookings] 创建预约:', JSON.stringify(booking, null, 2))
    
    const success = dataStore.bookings.create(booking)
    
    if (success) {
      dataStore.stats.incrementBooking()
      console.log('[POST /api/bookings] 预约创建成功')
      res.status(201).json({
        success: true,
        data: booking,
        message: '预约创建成功'
      })
    } else {
      console.log('[POST /api/bookings] 预约创建失败，写入文件失败')
      res.status(500).json({
        success: false,
        error: '创建预约失败，请稍后重试',
        errorCode: 'CREATE_FAILED'
      })
    }
  } catch (error) {
    console.error('[POST /api/bookings] 异常错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

router.delete('/:id', (req, res) => {
  try {
    console.log('[DELETE /api/bookings/:id] 取消预约:', req.params.id)
    
    const booking = dataStore.bookings.getById(req.params.id)
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        error: '预约不存在',
        errorCode: 'BOOKING_NOT_FOUND'
      })
    }
    
    if (booking.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        error: '该预约已取消',
        errorCode: 'ALREADY_CANCELLED'
      })
    }
    
    const success = dataStore.bookings.cancel(req.params.id)
    
    if (success) {
      dataStore.stats.incrementCancellation()
      console.log('[DELETE /api/bookings/:id] 预约已取消')
      res.json({
        success: true,
        message: '预约已取消'
      })
    } else {
      res.status(500).json({
        success: false,
        error: '取消预约失败，请稍后重试',
        errorCode: 'CANCEL_FAILED'
      })
    }
  } catch (error) {
    console.error('[DELETE /api/bookings/:id] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

module.exports = router
