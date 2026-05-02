const dayjs = require('dayjs')
const dataStore = require('./dataStore')

function validateBooking(bookingData) {
  const { roomId, startTime, endTime, attendees } = bookingData
  
  const room = dataStore.rooms.getById(roomId)
  if (!room) {
    return {
      valid: false,
      error: '会议室不存在',
      errorCode: 'ROOM_NOT_FOUND'
    }
  }

  if (!startTime || !endTime) {
    return {
      valid: false,
      error: '请选择开始时间和结束时间',
      errorCode: 'MISSING_TIME'
    }
  }

  const start = dayjs(startTime)
  const end = dayjs(endTime)

  if (!start.isValid() || !end.isValid()) {
    return {
      valid: false,
      error: '时间格式无效',
      errorCode: 'INVALID_TIME'
    }
  }

  if (end.isBefore(start)) {
    return {
      valid: false,
      error: '结束时间不能早于开始时间',
      errorCode: 'END_BEFORE_START'
    }
  }

  if (start.isSame(end)) {
    return {
      valid: false,
      error: '开始时间和结束时间不能相同',
      errorCode: 'SAME_TIME'
    }
  }

  if (end.diff(start, 'minute') < 30) {
    return {
      valid: false,
      error: '会议时长至少需要30分钟',
      errorCode: 'DURATION_TOO_SHORT'
    }
  }

  if (attendees && attendees > room.capacity) {
    return {
      valid: false,
      error: `参会人数超过会议室容量（最大 ${room.capacity} 人）`,
      errorCode: 'CAPACITY_EXCEEDED'
    }
  }

  const conflicts = checkTimeConflict(roomId, start, end)
  if (conflicts.length > 0) {
    dataStore.stats.incrementConflict()
    return {
      valid: false,
      error: '时间冲突，该会议室在所选时间段已被预约',
      errorCode: 'TIME_CONFLICT',
      conflicts: conflicts
    }
  }

  return { valid: true }
}

function checkTimeConflict(roomId, start, end) {
  const bookings = dataStore.bookings.getAll()
  
  return bookings.filter(booking => {
    if (booking.status === 'cancelled') return false
    if (booking.roomId !== roomId) return false

    const bookingStart = dayjs(booking.startTime)
    const bookingEnd = dayjs(booking.endTime)

    return start.isBefore(bookingEnd) && end.isAfter(bookingStart)
  }).map(booking => ({
    id: booking.id,
    title: booking.title,
    organizer: booking.organizer,
    startTime: booking.startTime,
    endTime: booking.endTime
  }))
}

function getRoomSlots(roomId, date) {
  const day = dayjs(date)
  const dayStart = day.startOf('day')
  const dayEnd = day.endOf('day')

  const bookings = dataStore.bookings.getAll().filter(booking => {
    if (booking.status === 'cancelled') return false
    if (booking.roomId !== roomId) return false
    
    const bookingStart = dayjs(booking.startTime)
    const bookingEnd = dayjs(booking.endTime)
    
    return bookingStart.isBefore(dayEnd) && bookingEnd.isAfter(dayStart)
  })

  const workStartTime = day.hour(9).minute(0)
  const workEndTime = day.hour(18).minute(0)

  const slots = []
  let currentTime = workStartTime

  const sortedBookings = bookings.sort((a, b) => 
    dayjs(a.startTime).valueOf() - dayjs(b.startTime).valueOf()
  )

  for (const booking of sortedBookings) {
    const bookingStart = dayjs(booking.startTime)
    const bookingEnd = dayjs(booking.endTime)

    if (currentTime.isBefore(bookingStart)) {
      slots.push({
        type: 'available',
        startTime: currentTime.format('HH:mm'),
        endTime: bookingStart.format('HH:mm')
      })
    }

    const actualStart = currentTime.isAfter(bookingStart) ? currentTime : bookingStart
    const actualEnd = workEndTime.isBefore(bookingEnd) ? workEndTime : bookingEnd
    
    if (actualStart.isBefore(actualEnd)) {
      slots.push({
        type: 'occupied',
        startTime: actualStart.format('HH:mm'),
        endTime: actualEnd.format('HH:mm'),
        booking: {
          id: booking.id,
          title: booking.title,
          organizer: booking.organizer
        }
      })
    }

    currentTime = actualEnd
  }

  if (currentTime.isBefore(workEndTime)) {
    slots.push({
      type: 'available',
      startTime: currentTime.format('HH:mm'),
      endTime: workEndTime.format('HH:mm')
    })
  }

  return slots
}

module.exports = {
  validateBooking,
  checkTimeConflict,
  getRoomSlots
}
