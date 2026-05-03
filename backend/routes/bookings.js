const express = require('express')
const router = express.Router()
const { v4: uuidv4 } = require('uuid')
const dayjs = require('dayjs')
const dataStore = require('../utils/dataStore')
const validation = require('../utils/validation')

router.get('/', (req, res) => {
  try {
    let bookings = dataStore.bookings.getAll()
    
    const { roomId, date, status, equipmentNeed, weekStart } = req.query
    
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
    
    if (weekStart) {
      const start = dayjs(weekStart)
      const end = start.add(6, 'day').endOf('day')
      bookings = bookings.filter(b => {
        const bookingStart = dayjs(b.startTime)
        return bookingStart.isBefore(end) && dayjs(b.endTime).isAfter(start.startOf('day'))
      })
    }
    
    if (status) {
      bookings = bookings.filter(b => b.status === status)
    }
    
    if (equipmentNeed) {
      const needs = equipmentNeed.split(',')
      bookings = bookings.filter(b => {
        if (!b.equipmentNeeds || b.equipmentNeeds.length === 0) return false
        return needs.some(need => b.equipmentNeeds.includes(need))
      })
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
  
  const { title, organizer, roomId, startTime, endTime, attendees, description, equipmentNeeds } = req.body
  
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
      attendees,
      equipmentNeeds
    })
    
    console.log('[POST /api/bookings] 验证结果:', validationResult)
    
    if (!validationResult.valid) {
      return res.status(400).json({
        success: false,
        error: validationResult.error,
        errorCode: validationResult.errorCode,
        conflicts: validationResult.conflicts,
        missingEquipment: validationResult.missingEquipment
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
      equipmentNeeds: equipmentNeeds || [],
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
    
    console.log('[POST /api/bookings] 创建预约:', JSON.stringify(booking, null, 2))
    
    const success = dataStore.bookings.create(booking)
    
    if (success) {
      dataStore.stats.incrementBooking()
      if (booking.equipmentNeeds && booking.equipmentNeeds.length > 0) {
        dataStore.stats.addEquipmentUsage(booking.equipmentNeeds)
      }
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
    
    const now = dayjs()
    const endTime = dayjs(booking.endTime)
    
    if (now.isAfter(endTime)) {
      return res.status(400).json({
        success: false,
        error: '会议已结束，无法取消',
        errorCode: 'MEETING_ENDED'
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

router.put('/:id', (req, res) => {
  try {
    console.log('[PUT /api/bookings/:id] 修改预约:', req.params.id, JSON.stringify(req.body, null, 2))
    
    const bookingId = req.params.id
    const originalBooking = dataStore.bookings.getById(bookingId)
    
    if (!originalBooking) {
      return res.status(404).json({
        success: false,
        error: '预约不存在',
        errorCode: 'BOOKING_NOT_FOUND'
      })
    }
    
    if (originalBooking.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        error: '已取消的预约无法修改',
        errorCode: 'ALREADY_CANCELLED'
      })
    }
    
    const now = dayjs()
    const originalEndTime = dayjs(originalBooking.endTime)
    
    if (now.isAfter(originalEndTime)) {
      return res.status(400).json({
        success: false,
        error: '会议已结束，无法修改',
        errorCode: 'MEETING_ENDED'
      })
    }
    
    const { 
      title, 
      organizer, 
      roomId, 
      startTime, 
      endTime, 
      attendees, 
      description, 
      equipmentNeeds 
    } = req.body
    
    const updatedFields = {}
    
    if (title !== undefined) updatedFields.title = title
    if (organizer !== undefined) updatedFields.organizer = organizer
    if (roomId !== undefined) updatedFields.roomId = roomId
    if (startTime !== undefined) updatedFields.startTime = dayjs(startTime).toISOString()
    if (endTime !== undefined) updatedFields.endTime = dayjs(endTime).toISOString()
    if (attendees !== undefined) updatedFields.attendees = attendees
    if (description !== undefined) updatedFields.description = description
    if (equipmentNeeds !== undefined) updatedFields.equipmentNeeds = equipmentNeeds
    
    const finalBooking = { ...originalBooking, ...updatedFields }
    
    const hasTimeOrRoomChanged = 
      updatedFields.startTime !== undefined || 
      updatedFields.endTime !== undefined || 
      updatedFields.roomId !== undefined ||
      updatedFields.attendees !== undefined ||
      updatedFields.equipmentNeeds !== undefined
    
    if (hasTimeOrRoomChanged) {
      const validationResult = validation.validateBooking({
        roomId: finalBooking.roomId,
        startTime: finalBooking.startTime,
        endTime: finalBooking.endTime,
        attendees: finalBooking.attendees,
        equipmentNeeds: finalBooking.equipmentNeeds
      }, bookingId, true)
      
      console.log('[PUT /api/bookings/:id] 验证结果:', validationResult)
      
      if (!validationResult.valid) {
        const responseData = {
          success: false,
          error: validationResult.error,
          errorCode: validationResult.errorCode
        }
        
        if (validationResult.errorCode === 'TIME_CONFLICT' || validationResult.errorCode === 'CAPACITY_EXCEEDED' || validationResult.errorCode === 'EQUIPMENT_INCOMPATIBLE') {
          const suggestedRooms = validation.findAvailableRooms(
            finalBooking.startTime,
            finalBooking.endTime,
            finalBooking.attendees || 1,
            finalBooking.equipmentNeeds || [],
            finalBooking.roomId
          )
          responseData.suggestedRooms = suggestedRooms
          responseData.conflicts = validationResult.conflicts
          responseData.missingEquipment = validationResult.missingEquipment
        }
        
        return res.status(400).json(responseData)
      }
      
      if (updatedFields.equipmentNeeds !== undefined) {
        const originalEquipment = originalBooking.equipmentNeeds || []
        const newEquipment = updatedFields.equipmentNeeds || []
        
        const removedEquipment = originalEquipment.filter(e => !newEquipment.includes(e))
        const addedEquipment = newEquipment.filter(e => !originalEquipment.includes(e))
        
        if (removedEquipment.length > 0) {
          dataStore.stats.removeEquipmentUsage(removedEquipment)
        }
        if (addedEquipment.length > 0) {
          dataStore.stats.addEquipmentUsage(addedEquipment)
        }
      }
    }
    
    const success = dataStore.bookings.update(bookingId, updatedFields)
    
    if (success) {
      if (hasTimeOrRoomChanged) {
        dataStore.stats.incrementReschedule()
      }
      
      const updatedBooking = dataStore.bookings.getById(bookingId)
      const room = dataStore.rooms.getById(updatedBooking.roomId)
      
      console.log('[PUT /api/bookings/:id] 预约修改成功')
      res.json({
        success: true,
        data: {
          ...updatedBooking,
          room
        },
        message: '预约修改成功'
      })
    } else {
      res.status(500).json({
        success: false,
        error: '修改预约失败，请稍后重试',
        errorCode: 'UPDATE_FAILED'
      })
    }
  } catch (error) {
    console.error('[PUT /api/bookings/:id] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

router.post('/available-rooms', (req, res) => {
  try {
    console.log('[POST /api/bookings/available-rooms] 查找可用会议室:', JSON.stringify(req.body, null, 2))
    
    const { startTime, endTime, attendees, equipmentNeeds, excludeRoomId } = req.body
    
    if (!startTime || !endTime) {
      return res.status(400).json({
        success: false,
        error: '请提供开始时间和结束时间',
        errorCode: 'MISSING_TIME'
      })
    }
    
    const availableRooms = validation.findAvailableRooms(
      startTime,
      endTime,
      attendees || 1,
      equipmentNeeds || [],
      excludeRoomId
    )
    
    res.json({
      success: true,
      data: availableRooms,
      message: `找到 ${availableRooms.length} 个可用会议室`
    })
  } catch (error) {
    console.error('[POST /api/bookings/available-rooms] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

router.get('/week/timeline', (req, res) => {
  try {
    console.log('[GET /api/bookings/week/timeline] 获取周时间轴数据')
    
    const { weekStart } = req.query
    let startDate = dayjs(weekStart)
    
    if (!startDate.isValid() || !weekStart) {
      startDate = dayjs().startOf('week')
    }
    
    startDate = startDate.startOf('day')
    const endDate = startDate.add(6, 'day').endOf('day')
    
    const rooms = dataStore.rooms.getAll()
    const bookings = dataStore.bookings.getAll().filter(b => {
      if (b.status === 'cancelled') return false
      const bookingStart = dayjs(b.startTime)
      const bookingEnd = dayjs(b.endTime)
      return bookingStart.isBefore(endDate) && bookingEnd.isAfter(startDate)
    })
    
    const timelineData = rooms.map(room => {
      const roomBookings = bookings.filter(b => b.roomId === room.id)
      return {
        room: {
          id: room.id,
          name: room.name,
          capacity: room.capacity,
          location: room.location,
          equipment: room.equipment
        },
        bookings: roomBookings.map(b => ({
          id: b.id,
          title: b.title,
          organizer: b.organizer,
          startTime: b.startTime,
          endTime: b.endTime,
          attendees: b.attendees,
          equipmentNeeds: b.equipmentNeeds || [],
          status: b.status
        }))
      }
    })
    
    const weekDays = []
    for (let i = 0; i < 7; i++) {
      const day = startDate.add(i, 'day')
      weekDays.push({
        date: day.format('YYYY-MM-DD'),
        dayOfWeek: day.day(),
        dayName: day.format('dddd'),
        isToday: day.isSame(dayjs(), 'day')
      })
    }
    
    res.json({
      success: true,
      data: {
        weekStart: startDate.format('YYYY-MM-DD'),
        weekEnd: endDate.format('YYYY-MM-DD'),
        weekDays,
        rooms: timelineData,
        workHours: {
          start: 9,
          end: 18
        }
      }
    })
  } catch (error) {
    console.error('[GET /api/bookings/week/timeline] 错误:', error)
    res.status(500).json({
      success: false,
      error: `服务器内部错误: ${error.message}`,
      errorCode: 'INTERNAL_ERROR'
    })
  }
})

router.get('/export/csv', (req, res) => {
  try {
    console.log('[GET /api/bookings/export/csv] 导出预约数据到CSV')
    
    let bookings = dataStore.bookings.getAll()
    
    const { roomId, startDate, endDate, status, equipmentNeed, weekStart } = req.query
    
    if (weekStart) {
      const start = dayjs(weekStart).startOf('day')
      const end = start.add(6, 'day').endOf('day')
      bookings = bookings.filter(b => {
        const bookingStart = dayjs(b.startTime)
        const bookingEnd = dayjs(b.endTime)
        return bookingStart.isBefore(end) && bookingEnd.isAfter(start)
      })
    }
    
    if (startDate) {
      const start = dayjs(startDate).startOf('day')
      bookings = bookings.filter(b => {
        const bookingStart = dayjs(b.startTime)
        return bookingStart.isSameOrAfter(start)
      })
    }
    
    if (endDate) {
      const end = dayjs(endDate).endOf('day')
      bookings = bookings.filter(b => {
        const bookingEnd = dayjs(b.endTime)
        return bookingEnd.isSameOrBefore(end)
      })
    }
    
    if (roomId) {
      bookings = bookings.filter(b => b.roomId === roomId)
    }
    
    if (status) {
      bookings = bookings.filter(b => b.status === status)
    }
    
    if (equipmentNeed) {
      const needs = equipmentNeed.split(',')
      bookings = bookings.filter(b => {
        if (!b.equipmentNeeds || b.equipmentNeeds.length === 0) return false
        return needs.some(need => b.equipmentNeeds.includes(need))
      })
    }
    
    bookings = bookings.sort((a, b) => 
      dayjs(a.startTime).valueOf() - dayjs(b.startTime).valueOf()
    )
    
    const rooms = dataStore.rooms.getAll()
    const roomMap = {}
    rooms.forEach(r => { roomMap[r.id] = r })
    
    const statusMap = {
      'active': '有效',
      'cancelled': '已取消'
    }
    
    const escapeCSV = (value) => {
      if (value === null || value === undefined) return ''
      const str = String(value)
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return '"' + str.replace(/"/g, '""') + '"'
      }
      return str
    }
    
    const getStatusText = (booking) => {
      if (booking.status === 'cancelled') return '已取消'
      
      const now = dayjs()
      const startTime = dayjs(booking.startTime)
      const endTime = dayjs(booking.endTime)
      
      if (now.isBefore(startTime)) return '待开始'
      if (now.isAfter(endTime)) return '已完成'
      return '进行中'
    }
    
    const headers = [
      '会议主题',
      '预约人',
      '会议室',
      '开始时间',
      '结束时间',
      '人数',
      '设备需求',
      '预约状态',
      '会议描述'
    ]
    
    const rows = bookings.map(booking => {
      const room = roomMap[booking.roomId]
      return [
        escapeCSV(booking.title),
        escapeCSV(booking.organizer),
        escapeCSV(room?.name || '未知'),
        escapeCSV(dayjs(booking.startTime).format('YYYY-MM-DD HH:mm')),
        escapeCSV(dayjs(booking.endTime).format('YYYY-MM-DD HH:mm')),
        escapeCSV(booking.attendees),
        escapeCSV((booking.equipmentNeeds || []).join('、')),
        escapeCSV(getStatusText(booking)),
        escapeCSV(booking.description || '')
      ]
    })
    
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n')
    
    const exportDate = dayjs().format('YYYYMMDD')
    const fileName = `会议室预约安排_${exportDate}.csv`
    
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename=${encodeURIComponent(fileName)}`)
    res.setHeader('Pragma', 'no-cache')
    res.setHeader('Expires', '0')
    
    res.write('\uFEFF')
    res.send(csvContent)
    
  } catch (error) {
    console.error('[GET /api/bookings/export/csv] 错误:', error)
    res.status(500).json({
      success: false,
      error: `导出失败: ${error.message}`,
      errorCode: 'EXPORT_FAILED'
    })
  }
})

module.exports = router
