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
  cancel: (id) => {
    const bookings = readFile('bookings.json') || []
    const index = bookings.findIndex(b => b.id === id)
    if (index !== -1) {
      bookings[index].status = 'cancelled'
      bookings[index].cancelledAt = new Date().toISOString()
      return writeFile('bookings.json', bookings)
    }
    return false
  }
}

const stats = {
  get: () => readFile('stats.json') || { conflictCount: 0, totalBookings: 0, totalCancellations: 0 },
  incrementConflict: () => {
    const stats = stats.get()
    stats.conflictCount++
    writeFile('stats.json', stats)
  },
  incrementBooking: () => {
    const stats = stats.get()
    stats.totalBookings++
    writeFile('stats.json', stats)
  },
  incrementCancellation: () => {
    const stats = stats.get()
    stats.totalCancellations++
    writeFile('stats.json', stats)
  }
}

module.exports = {
  rooms,
  bookings,
  stats
}
