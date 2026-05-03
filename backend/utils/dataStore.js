const fs = require('fs')
const path = require('path')

const dataDir = path.join(__dirname, '../data')

function readFile(filename) {
  const filePath = path.join(dataDir, filename)
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf-8')
      return JSON.parse(data)
    }
  } catch (error) {
    console.error(`读取文件 ${filename} 失败:`, error)
  }
  return null
}

function writeFile(filename, data) {
  const filePath = path.join(dataDir, filename)
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true })
    }
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
    return true
  } catch (error) {
    console.error(`写入文件 ${filename} 失败:`, error)
    return false
  }
}

const rooms = {
  getAll: () => readFile('rooms.json') || [],
  getById: (id) => {
    const rooms = readFile('rooms.json') || []
    return rooms.find(r => r.id === id)
  }
}

const bookings = {
  getAll: () => readFile('bookings.json') || [],
  getById: (id) => {
    const bookings = readFile('bookings.json') || []
    return bookings.find(b => b.id === id)
  },
  create: (booking) => {
    const bookings = readFile('bookings.json') || []
    bookings.push(booking)
    return writeFile('bookings.json', bookings)
  },
  update: (id, updates) => {
    const bookings = readFile('bookings.json') || []
    const index = bookings.findIndex(b => b.id === id)
    if (index !== -1) {
      bookings[index] = {
        ...bookings[index],
        ...updates,
        updatedAt: new Date().toISOString()
      }
      return writeFile('bookings.json', bookings)
    }
    return false
  },
  cancel: (id) => {
    const bookings = readFile('bookings.json') || []
    const index = bookings.findIndex(b => b.id === id)
    if (index !== -1) {
      bookings[index].status = 'cancelled'
      bookings[index].cancelledAt = new Date().toISOString()
      bookings[index].updatedAt = new Date().toISOString()
      return writeFile('bookings.json', bookings)
    }
    return false
  }
}

const stats = {
  get: () => readFile('stats.json') || { 
    conflictCount: 0, 
    totalBookings: 0, 
    totalCancellations: 0,
    totalReschedules: 0,
    equipmentUsage: {
      "投影仪": 0,
      "白板": 0,
      "视频会议系统": 0,
      "电话会议系统": 0
    }
  },
  incrementConflict: () => {
    const data = stats.get()
    data.conflictCount++
    writeFile('stats.json', data)
  },
  incrementBooking: () => {
    const data = stats.get()
    data.totalBookings++
    writeFile('stats.json', data)
  },
  incrementCancellation: () => {
    const data = stats.get()
    data.totalCancellations++
    writeFile('stats.json', data)
  },
  incrementReschedule: () => {
    const data = stats.get()
    data.totalReschedules++
    writeFile('stats.json', data)
  },
  addEquipmentUsage: (equipmentNeeds) => {
    if (!equipmentNeeds || equipmentNeeds.length === 0) return
    const data = stats.get()
    if (!data.equipmentUsage) {
      data.equipmentUsage = {
        "投影仪": 0,
        "白板": 0,
        "视频会议系统": 0,
        "电话会议系统": 0
      }
    }
    equipmentNeeds.forEach(equip => {
      if (typeof data.equipmentUsage[equip] === 'number') {
        data.equipmentUsage[equip]++
      }
    })
    writeFile('stats.json', data)
  },
  removeEquipmentUsage: (equipmentNeeds) => {
    if (!equipmentNeeds || equipmentNeeds.length === 0) return
    const data = stats.get()
    if (!data.equipmentUsage) return
    equipmentNeeds.forEach(equip => {
      if (typeof data.equipmentUsage[equip] === 'number' && data.equipmentUsage[equip] > 0) {
        data.equipmentUsage[equip]--
      }
    })
    writeFile('stats.json', data)
  }
}

module.exports = {
  rooms,
  bookings,
  stats
}
