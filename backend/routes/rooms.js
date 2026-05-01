const express = require('express')
const router = express.Router()
const dataStore = require('../utils/dataStore')
const validation = require('../utils/validation')

router.get('/', (req, res) => {
  const rooms = dataStore.rooms.getAll()
  res.json({
    success: true,
    data: rooms
  })
})

router.get('/:id', (req, res) => {
  const room = dataStore.rooms.getById(req.params.id)
  
  if (!room) {
    return res.status(404).json({
      success: false,
      error: '会议室不存在',
      errorCode: 'ROOM_NOT_FOUND'
    })
  }
  
  res.json({
    success: true,
    data: room
  })
})

router.get('/:id/slots', (req, res) => {
  const room = dataStore.rooms.getById(req.params.id)
  
  if (!room) {
    return res.status(404).json({
      success: false,
      error: '会议室不存在',
      errorCode: 'ROOM_NOT_FOUND'
    })
  }
  
  const date = req.query.date || new Date().toISOString().split('T')[0]
  const slots = validation.getRoomSlots(req.params.id, date)
  
  res.json({
    success: true,
    data: {
      room,
      date,
      slots
    }
  })
})

module.exports = router
