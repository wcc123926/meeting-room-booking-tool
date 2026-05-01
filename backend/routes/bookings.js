const express = require('express')
const router = express.Router()
const { v4: uuidv4 } = require('uuid')
const dayjs = require('dayjs')
const dataStore = require('../utils/dataStore')
const validation = require('../utils/validation')

router.get('/', (req, res) => {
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
})

router.get('/:id', (req, res) => {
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
})

router.post('/', (req, res) => {
  const { title, organizer, roomId, startTime, endTime, attendees, description } = req.body
  
  if (!title || !organizer || !roomId || !startTime || !endTime) {
    return res.status(400).json({
      success: false,
      error: '请填写必要信息（会议主题、预约人、会议室、开始时间、结束时间）',
      errorCode: 'MISSING_REQUIRED_FIELDS'
    })
  }
  
  const validationResult = validation.validateBooking({
    roomId,
    startTime,
    endTime,
    attendees
  })
  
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
  
  const success = dataStore.bookings.create(booking)
  
  if (success) {
    dataStore.stats.incrementBooking()
    res.status(201).json({
      success: true,
      data: booking,
      message: '预约创建成功'
    })
  } else {
    res.status(500).json({
      success: false,
      error: '创建预约失败，请稍后重试',
      errorCode: 'CREATE_FAILED'
    })
  }
})

router.delete('/:id', (req, res) => {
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
})

module.exports = router
