const express = require('express')
const router = express.Router()
const dataStore = require('../utils/dataStore')
const validation = require('../utils/validation')

router.get('/', (req, res) => {
  try {
    const rooms = dataStore.rooms.getAll()
    res.json({
      success: true,
      data: rooms
    })
  } catch (error) {
    console.error('[GET /api/rooms] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

router.get('/:id', (req, res) => {
  try {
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
  } catch (error) {
    console.error('[GET /api/rooms/:id] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

router.get('/:id/slots', (req, res) => {
  try {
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
  } catch (error) {
    console.error('[GET /api/rooms/:id/slots] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

module.exports = router
