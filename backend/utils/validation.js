const dayjs = require('dayjs')
const dataStore = require('./dataStore')

function validateBooking(bookingData, excludeBookingId = null, isUpdate = false) {
  const { roomId, startTime, endTime, attendees, equipmentNeeds } = bookingData
  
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

  const now = dayjs()
  const start = dayjs(startTime)
  const end = dayjs(endTime)

  if (!start.isValid() || !end.isValid()) {
    return {
      valid: false,
      error: '时间格式无效',
      errorCode: 'INVALID_TIME'
    }
  }

  if (!isUpdate) {
    if (start.isBefore(now)) {
      return {
        valid: false,
        error: '不能预约过去的时间，请选择未来的时间段',
        errorCode: 'PAST_TIME'
      }
    }
  } else {
    if (end.isBefore(now) || end.isSame(now)) {
      return {
        valid: false,
        error: '不能改成完全过去的时间段，结束时间必须晚于当前时间',
        errorCode: 'PAST_TIME'
      }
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

  const equipmentCheck = checkEquipmentCompatibility(room, equipmentNeeds)
  if (!equipmentCheck.compatible) {
    return {
      valid: false,
      error: `会议室 \"${room.name}\" 缺少以下设备：${equipmentCheck.missingEquipment.join('、')}`,
      errorCode: 'EQUIPMENT_INCOMPATIBLE',
      missingEquipment: equipmentCheck.missingEquipment
    }
  }

  const conflicts = checkTimeConflict(roomId, start, end, excludeBookingId)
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

function checkEquipmentCompatibility(room, equipmentNeeds) {
  if (!equipmentNeeds || equipmentNeeds.length === 0) {
    return { compatible: true, missingEquipment: [] }
  }
  
  const roomEquipment = room.equipment || []
  const missingEquipment = equipmentNeeds.filter(need => !roomEquipment.includes(need))
  
  return {
    compatible: missingEquipment.length === 0,
    missingEquipment
  }
}

function checkTimeConflict(roomId, start, end, excludeBookingId = null) {
  const bookings = dataStore.bookings.getAll()
  
  return bookings.filter(booking => {
    if (booking.status === 'cancelled') return false
    if (booking.roomId !== roomId) return false
    if (excludeBookingId && booking.id === excludeBookingId) return false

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

function findAvailableRooms(startTime, endTime, attendees = 1, equipmentNeeds = [], currentRoomId = null) {
  const start = dayjs(startTime)
  const end = dayjs(endTime)
  const rooms = dataStore.rooms.getAll()
  
  const availableRooms = rooms.filter(room => {
    if (currentRoomId && room.id === currentRoomId) return false
    
    if (attendees > room.capacity) return false
    
    const equipmentCheck = checkEquipmentCompatibility(room, equipmentNeeds)
    if (!equipmentCheck.compatible) return false
    
    const conflicts = checkTimeConflict(room.id, start, end)
    return conflicts.length === 0
  })
  
  return availableRooms.sort((a, b) => {
    const scoreA = getRoomMatchScore(a, attendees, equipmentNeeds)
    const scoreB = getRoomMatchScore(b, attendees, equipmentNeeds)
    return scoreB - scoreA
  })
}

function getRoomMatchScore(room, attendees, equipmentNeeds) {
  let score = 0
  
  const capacityGap = room.capacity - attendees
  if (capacityGap >= 0 && capacityGap <= 5) score += 20
  else if (capacityGap >= 0) score += 10
  
  const equipmentMatch = equipmentNeeds ? equipmentNeeds.filter(e => room.equipment.includes(e)).length : 0
  score += equipmentMatch * 10
  
  return score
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
  checkEquipmentCompatibility,
  findAvailableRooms,
  getRoomSlots
}
