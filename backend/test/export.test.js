const http = require('http')
const assert = require('assert')
const dayjs = require('dayjs')

const BASE_URL = 'http://localhost:3000/api'

const makeRequest = (options, body = null) => {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = ''
      res.on('data', (chunk) => {
        data += chunk
      })
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data
        })
      })
    })
    
    req.on('error', (error) => {
      reject(error)
    })
    
    if (body) {
      req.write(JSON.stringify(body))
    }
    
    req.end()
  })
}

const getRequest = (path) => {
  const url = new URL(BASE_URL + path)
  return makeRequest({
    method: 'GET',
    hostname: url.hostname,
    port: url.port || 80,
    path: url.pathname + url.search,
    headers: {
      'Content-Type': 'application/json'
    }
  })
}

const postRequest = (path, body) => {
  const url = new URL(BASE_URL + path)
  return makeRequest({
    method: 'POST',
    hostname: url.hostname,
    port: url.port || 80,
    path: url.pathname + url.search,
    headers: {
      'Content-Type': 'application/json'
    }
  }, body)
}

const parseCSV = (csvContent) => {
  const lines = csvContent.trim().split('\n')
  if (lines.length === 0) return { headers: [], rows: [] }
  
  const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, ''))
  const rows = []
  
  for (let i = 1; i < lines.length; i++) {
    const values = []
    let currentValue = ''
    let inQuotes = false
    
    for (let j = 0; j < lines[i].length; j++) {
      const char = lines[i][j]
      
      if (char === '"') {
        inQuotes = !inQuotes
      } else if (char === ',' && !inQuotes) {
        values.push(currentValue)
        currentValue = ''
      } else {
        currentValue += char
      }
    }
    values.push(currentValue)
    
    const row = {}
    headers.forEach((header, index) => {
      row[header] = values[index] || ''
    })
    rows.push(row)
  }
  
  return { headers, rows }
}

const runTests = async () => {
  console.log('🚀 开始运行导出功能测试...\n')
  
  try {
    console.log('📋 测试1: 正常导出 - 导出所有预约数据')
    
    const allBookingsResponse = await getRequest('/bookings')
    const allBookingsData = JSON.parse(allBookingsResponse.body)
    
    const exportResponse = await getRequest('/bookings/export/csv')
    
    assert.strictEqual(exportResponse.statusCode, 200, '导出API应该返回200状态码')
    assert.ok(
      exportResponse.headers['content-type'].includes('text/csv'),
      '响应应该是CSV格式'
    )
    
    const csvContent = exportResponse.body.replace(/^\uFEFF/, '')
    const { headers, rows } = parseCSV(csvContent)
    
    const expectedHeaders = [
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
    
    assert.deepStrictEqual(headers, expectedHeaders, 'CSV头部应该包含所有必需字段')
    
    if (allBookingsData.data.length > 0) {
      assert.strictEqual(
        rows.length, 
        allBookingsData.data.length, 
        '导出的记录数应该与预约总数一致'
      )
    }
    
    console.log('✅ 测试1通过: 正常导出功能正常\n')
    
    console.log('📋 测试2: 会议室筛选导出')
    
    const roomsResponse = await getRequest('/rooms')
    const roomsData = JSON.parse(roomsResponse.body)
    
    if (roomsData.data.length > 0) {
      const testRoom = roomsData.data[0]
      
      const filteredBookingsResponse = await getRequest(`/bookings?roomId=${testRoom.id}`)
      const filteredBookingsData = JSON.parse(filteredBookingsResponse.body)
      
      const filteredExportResponse = await getRequest(`/bookings/export/csv?roomId=${testRoom.id}`)
      
      assert.strictEqual(filteredExportResponse.statusCode, 200, '筛选导出API应该返回200状态码')
      
      const filteredCsvContent = filteredExportResponse.body.replace(/^\uFEFF/, '')
      const { rows: filteredRows } = parseCSV(filteredCsvContent)
      
      filteredRows.forEach(row => {
        assert.strictEqual(
          row['会议室'], 
          testRoom.name, 
          `导出的会议室应该是 ${testRoom.name}`
        )
      })
      
      console.log(`✅ 测试2通过: 按会议室"${testRoom.name}"筛选导出正常\n`)
    } else {
      console.log('⚠️ 测试2跳过: 没有会议室数据\n')
    }
    
    console.log('📋 测试3: 设备需求筛选导出')
    
    const exportWithEquipResponse = await getRequest('/bookings/export/csv?equipmentNeed=投影仪')
    
    assert.strictEqual(exportWithEquipResponse.statusCode, 200, '设备筛选导出API应该返回200状态码')
    
    const equipCsvContent = exportWithEquipResponse.body.replace(/^\uFEFF/, '')
    const { rows: equipRows } = parseCSV(equipCsvContent)
    
    equipRows.forEach(row => {
      const equipment = row['设备需求']
      if (equipment) {
        assert.ok(
          equipment.includes('投影仪'),
          `设备需求"${equipment}"应该包含"投影仪"`
        )
      }
    })
    
    console.log('✅ 测试3通过: 按设备需求筛选导出正常\n')
    
    console.log('📋 测试4: 取消预约状态筛选导出')
    
    const cancelledExportResponse = await getRequest('/bookings/export/csv?status=cancelled')
    
    assert.strictEqual(cancelledExportResponse.statusCode, 200, '状态筛选导出API应该返回200状态码')
    
    const cancelledCsvContent = cancelledExportResponse.body.replace(/^\uFEFF/, '')
    const { rows: cancelledRows } = parseCSV(cancelledCsvContent)
    
    cancelledRows.forEach(row => {
      assert.strictEqual(
        row['预约状态'],
        '已取消',
        `预约状态应该是"已取消"，实际是"${row['预约状态']}"`
      )
    })
    
    console.log('✅ 测试4通过: 按取消状态筛选导出正常\n')
    
    console.log('📋 测试5: 按日期范围筛选导出')
    
    const today = dayjs().format('YYYY-MM-DD')
    const dateRangeResponse = await getRequest(`/bookings/export/csv?startDate=${today}&endDate=${dayjs(today).add(7, 'day').format('YYYY-MM-DD')}`)
    
    assert.strictEqual(dateRangeResponse.statusCode, 200, '日期范围筛选导出API应该返回200状态码')
    
    const dateCsvContent = dateRangeResponse.body.replace(/^\uFEFF/, '')
    const { rows: dateRows } = parseCSV(dateCsvContent)
    
    const startDate = dayjs(today)
    const endDate = dayjs(today).add(7, 'day')
    
    dateRows.forEach(row => {
      const startTime = dayjs(row['开始时间'], 'YYYY-MM-DD HH:mm')
      assert.ok(
        startTime.isBetween(startDate.subtract(1, 'second'), endDate.add(1, 'second')),
        `预约时间 ${row['开始时间']} 应该在日期范围内`
      )
    })
    
    console.log('✅ 测试5通过: 按日期范围筛选导出正常\n')
    
    console.log('📋 测试6: 验证导出文件名格式')
    
    const contentDisposition = exportResponse.headers['content-disposition']
    assert.ok(
      contentDisposition && contentDisposition.includes('filename='),
      '响应应该包含Content-Disposition头'
    )
    
    const todayStr = dayjs().format('YYYYMMDD')
    assert.ok(
      contentDisposition.includes(todayStr),
      `文件名应该包含今天的日期 ${todayStr}`
    )
    
    console.log('✅ 测试6通过: 导出文件名格式正确\n')
    
    console.log('🎉 所有导出功能测试通过!\n')
    
  } catch (error) {
    console.error('❌ 测试失败:', error.message)
    console.error('堆栈:', error.stack)
    process.exit(1)
  }
}

runTests()
