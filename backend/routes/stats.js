const express = require('express')
const router = express.Router()
const dayjs = require('dayjs')
const dataStore = require('../utils/dataStore')

router.get('/today', (req, res) => {
  try {
    const today = dayjs()
    const todayStart = today.startOf('day')
    const todayEnd = today.endOf('day')
    
    const rooms = dataStore.rooms.getAll()
    const bookings = dataStore.bookings.getAll()
    const stats = dataStore.stats.get()
    
    const todayBookings = bookings.filter(b => {
      if (b.status === 'cancelled') return false
      const bookingStart = dayjs(b.startTime)
      const bookingEnd = dayjs(b.endTime)
      return bookingStart.isBefore(todayEnd) && bookingEnd.isAfter(todayStart)
    })
    
    const roomsWithBookings = new Set()
    todayBookings.forEach(b => roomsWithBookings.add(b.roomId))
    const freeRoomsCount = rooms.length - roomsWithBookings.size
    
    const roomOccupancy = rooms.map(room => {
      const roomBookings = bookings.filter(b => {
        if (b.status === 'cancelled') return false
        if (b.roomId !== room.id) return false
        
        const bookingStart = dayjs(b.startTime)
        const bookingEnd = dayjs(b.endTime)
        
        return bookingStart.isBefore(todayEnd) && bookingEnd.isAfter(todayStart)
      })
      
      let totalMinutes = 0
      const workStart = today.hour(9).minute(0)
      const workEnd = today.hour(18).minute(0)
      const totalWorkMinutes = workEnd.diff(workStart, 'minute')
      
      roomBookings.forEach(b => {
        const bookingStart = dayjs(b.startTime)
        const bookingEnd = dayjs(b.endTime)
        
        const actualStart = bookingStart.isAfter(workStart) ? bookingStart : workStart
        const actualEnd = bookingEnd.isBefore(workEnd) ? bookingEnd : workEnd
        
        if (actualStart.isBefore(actualEnd)) {
          totalMinutes += actualEnd.diff(actualStart, 'minute')
        }
      })
      
      const occupancyRate = totalWorkMinutes > 0 ? (totalMinutes / totalWorkMinutes) * 100 : 0
      
      return {
        id: room.id,
        name: room.name,
        capacity: room.capacity,
        totalMinutes,
        totalWorkMinutes,
        occupancyRate: Math.round(occupancyRate * 10) / 10,
        bookings: roomBookings.length
      }
    })
    
    res.json({
      success: true,
      data: {
        today: today.format('YYYY-MM-DD'),
        todayBookings: todayBookings.length,
        freeRooms: freeRoomsCount,
        totalRooms: rooms.length,
        conflictCount: stats.conflictCount,
        roomOccupancy
      }
    })
  } catch (error) {
    console.error('[GET /api/stats/today] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

module.exports = router
