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

router.get('/week', (req, res) => {
  try {
    console.log('[GET /api/stats/week] 获取本周统计数据')
    
    const { weekStart } = req.query
    let startDate = dayjs(weekStart)
    
    if (!startDate.isValid() || !weekStart) {
      startDate = dayjs().startOf('week')
    }
    
    startDate = startDate.startOf('day')
    const endDate = startDate.add(6, 'day').endOf('day')
    
    const rooms = dataStore.rooms.getAll()
    const bookings = dataStore.bookings.getAll()
    const stats = dataStore.stats.get()
    
    const weekBookings = bookings.filter(b => {
      if (b.status === 'cancelled') return false
      const bookingStart = dayjs(b.startTime)
      const bookingEnd = dayjs(b.endTime)
      return bookingStart.isBefore(endDate) && bookingEnd.isAfter(startDate)
    })
    
    let totalDurationMinutes = 0
    weekBookings.forEach(b => {
      const bookingStart = dayjs(b.startTime)
      const bookingEnd = dayjs(b.endTime)
      totalDurationMinutes += bookingEnd.diff(bookingStart, 'minute')
    })
    
    const roomUsage = {}
    rooms.forEach(r => { roomUsage[r.id] = { room: r, minutes: 0, count: 0 } })
    
    weekBookings.forEach(b => {
      if (roomUsage[b.roomId]) {
        const bookingStart = dayjs(b.startTime)
        const bookingEnd = dayjs(b.endTime)
        roomUsage[b.roomId].minutes += bookingEnd.diff(bookingStart, 'minute')
        roomUsage[b.roomId].count++
      }
    })
    
    const roomUsageList = Object.values(roomUsage)
    roomUsageList.sort((a, b) => b.minutes - a.minutes)
    
    const mostUsedRoom = roomUsageList.find(r => r.minutes > 0) || null
    
    const equipmentCounts = {}
    weekBookings.forEach(b => {
      if (b.equipmentNeeds && b.equipmentNeeds.length > 0) {
        b.equipmentNeeds.forEach(equip => {
          if (!equipmentCounts[equip]) {
            equipmentCounts[equip] = 0
          }
          equipmentCounts[equip]++
        })
      }
    })
    
    const equipmentUsage = Object.entries(equipmentCounts).map(([name, count]) => ({
      name,
      count
    })).sort((a, b) => b.count - a.count)
    
    const rescheduleCount = stats.totalReschedules || 0
    
    const dailyBreakdown = []
    for (let i = 0; i < 7; i++) {
      const day = startDate.add(i, 'day')
      const dayStart = day.startOf('day')
      const dayEnd = day.endOf('day')
      
      const dayBookings = weekBookings.filter(b => {
        const bookingStart = dayjs(b.startTime)
        const bookingEnd = dayjs(b.endTime)
        return bookingStart.isBefore(dayEnd) && bookingEnd.isAfter(dayStart)
      })
      
      let dayMinutes = 0
      dayBookings.forEach(b => {
        const bookingStart = dayjs(b.startTime)
        const bookingEnd = dayjs(b.endTime)
        dayMinutes += bookingEnd.diff(bookingStart, 'minute')
      })
      
      dailyBreakdown.push({
        date: day.format('YYYY-MM-DD'),
        dayOfWeek: day.day(),
        dayName: day.format('dddd'),
        bookings: dayBookings.length,
        minutes: dayMinutes,
        isToday: day.isSame(dayjs(), 'day')
      })
    }
    
    res.json({
      success: true,
      data: {
        weekStart: startDate.format('YYYY-MM-DD'),
        weekEnd: endDate.format('YYYY-MM-DD'),
        weekTotalBookings: weekBookings.length,
        weekTotalDurationMinutes: totalDurationMinutes,
        weekTotalDurationHours: Math.round(totalDurationMinutes / 60 * 10) / 10,
        mostUsedRoom: mostUsedRoom ? {
          ...mostUsedRoom.room,
          totalMinutes: mostUsedRoom.minutes,
          totalHours: Math.round(mostUsedRoom.minutes / 60 * 10) / 10,
          bookingCount: mostUsedRoom.count
        } : null,
        roomUsage: roomUsageList.map(r => ({
          ...r.room,
          totalMinutes: r.minutes,
          totalHours: Math.round(r.minutes / 60 * 10) / 10,
          bookingCount: r.count
        })),
        equipmentUsage,
        rescheduleCount,
        dailyBreakdown,
        globalStats: {
          conflictCount: stats.conflictCount,
          totalBookings: stats.totalBookings,
          totalCancellations: stats.totalCancellations,
          totalReschedules: stats.totalReschedules,
          equipmentUsage: stats.equipmentUsage
        }
      }
    })
  } catch (error) {
    console.error('[GET /api/stats/week] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

module.exports = router
