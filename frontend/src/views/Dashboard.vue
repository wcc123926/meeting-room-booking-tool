<template>
  <div class="dashboard-container">
    <div class="page-header">
      <div>
        <h1>会议调度台</h1>
        <p>管理会议室预约，查看周时间轴和统计数据</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" size="large" @click="goToCreateBooking">
          <el-icon><Plus /></el-icon>
          新建预约
        </el-button>
        <el-button size="large" @click="refreshAll">
          <el-icon><Refresh /></el-icon>
          刷新数据
        </el-button>
      </div>
    </div>

    <el-card class="stats-section mb-24">
      <template #header>
        <div class="section-header">
          <span class="section-title">
            <el-icon class="section-icon"><DataAnalysis /></el-icon>
            本周统计
          </span>
          <span class="week-range">{{ weekStatsLabel }}</span>
        </div>
      </template>
      
      <el-row :gutter="20">
        <el-col :xs="12" :sm="6">
          <div class="stat-item">
            <div class="stat-icon-wrap primary">
              <el-icon><Clock /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-main-value">
                {{ weekStats.weekTotalDurationHours || 0 }}
                <span class="stat-unit">小时</span>
              </div>
              <div class="stat-sub">总预约时长</div>
            </div>
          </div>
        </el-col>
        
        <el-col :xs="12" :sm="6">
          <div class="stat-item">
            <div class="stat-icon-wrap success">
              <el-icon><OfficeBuilding /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-main-value">
                {{ weekStats.mostUsedRoom?.name || '-' }}
              </div>
              <div class="stat-sub">使用最多的会议室</div>
              <div v-if="weekStats.mostUsedRoom" class="stat-mini">
                共 {{ weekStats.mostUsedRoom.bookingCount }} 次预约，{{ weekStats.mostUsedRoom.totalHours }} 小时
              </div>
            </div>
          </div>
        </el-col>
        
        <el-col :xs="12" :sm="6">
          <div class="stat-item">
            <div class="stat-icon-wrap warning">
              <el-icon><Tools /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-main-value">
                {{ topEquipment?.name || '-' }}
              </div>
              <div class="stat-sub">设备需求最多</div>
              <div v-if="topEquipment" class="stat-mini">
                共 {{ topEquipment.count }} 次需求
              </div>
            </div>
          </div>
        </el-col>
        
        <el-col :xs="12" :sm="6">
          <div class="stat-item">
            <div class="stat-icon-wrap info">
              <el-icon><Edit /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-main-value">
                {{ weekStats.globalStats?.totalReschedules || 0 }}
                <span class="stat-unit">次</span>
              </div>
              <div class="stat-sub">改约成功次数</div>
            </div>
          </div>
        </el-col>
      </el-row>

      <el-divider />

      <el-row :gutter="30">
        <el-col :span="14">
          <div class="equipment-usage-section">
            <div class="sub-section-title">
              <el-icon><TrendCharts /></el-icon>
              各会议室使用时长（小时）
            </div>
            <div class="room-usage-list">
              <div 
                v-for="room in weekStats.roomUsage" 
                :key="room.id"
                class="room-usage-item"
              >
                <div class="room-name">
                  {{ room.name }}
                  <el-tag size="small" type="info" class="ml-8">
                    {{ room.capacity }}人
                  </el-tag>
                </div>
                <div class="usage-bar">
                  <div 
                    class="usage-fill"
                    :style="{ 
                      width: getUsagePercentage(room.totalMinutes) + '%',
                      backgroundColor: getUsageColor(room.totalMinutes)
                    }"
                  />
                  <span class="usage-text">
                    {{ room.totalHours }} 小时 ({{ room.bookingCount }} 次)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </el-col>
        
        <el-col :span="10">
          <div class="equipment-usage-section">
            <div class="sub-section-title">
              <el-icon><Box /></el-icon>
              设备需求统计
            </div>
            <div class="equipment-stats-list">
              <div 
                v-for="(equip, idx) in weekStats.equipmentUsage" 
                :key="equip.name"
                class="equipment-stat-item"
              >
                <div class="equip-name">{{ equip.name }}</div>
                <div class="equip-count">
                  <el-progress 
                    :percentage="getEquipmentPercentage(equip.count)" 
                    :stroke-width="16"
                    :color="getEquipmentColor(idx)"
                  />
                  <span class="equip-num">{{ equip.count }} 次</span>
                </div>
              </div>
              <div v-if="weekStats.equipmentUsage?.length === 0" class="no-data">
                <el-empty description="暂无设备需求数据" :image-size="60" />
              </div>
            </div>
          </div>
        </el-col>
      </el-row>

      <el-divider v-if="weekStats.dailyBreakdown?.length" />

      <div class="daily-breakdown-section" v-if="weekStats.dailyBreakdown?.length">
        <div class="sub-section-title">
          <el-icon><Calendar /></el-icon>
          本周每日预约统计
        </div>
        <div class="daily-chart">
          <div 
            v-for="day in weekStats.dailyBreakdown" 
            :key="day.date"
            class="daily-item"
            :class="{ 'is-today': day.isToday }"
          >
            <div class="daily-bar">
              <div 
                class="daily-bar-fill"
                :style="{ 
                  height: getDailyPercentage(day.minutes) + '%',
                  backgroundColor: day.isToday ? '#409eff' : '#67c23a'
                }"
              />
            </div>
            <div class="daily-info">
              <div class="daily-bookings">
                <el-tag size="small" :type="day.isToday ? 'primary' : 'success'">
                  {{ day.bookings }} 次
                </el-tag>
              </div>
              <div class="day-name">{{ getShortDayName(day.dayOfWeek) }}</div>
              <div class="day-date">{{ getDayNumber(day.date) }}</div>
            </div>
          </div>
        </div>
      </div>
    </el-card>

    <el-card class="timeline-section mb-24">
      <template #header>
        <div class="section-header">
          <span class="section-title">
            <el-icon class="section-icon"><Menu /></el-icon>
            周时间轴
          </span>
        </div>
      </template>
      
      <WeekTimeline
        ref="timelineRef"
        @booking-updated="handleBookingUpdated"
        @edit-booking="handleEditBooking"
      />
    </el-card>

    <el-card class="bookings-section">
      <template #header>
        <div class="section-header">
          <span class="section-title">
            <el-icon class="section-icon"><Document /></el-icon>
            预约列表
          </span>
          <div class="filter-controls">
            <el-select
              v-model="listFilter.roomId"
              placeholder="全部会议室"
              clearable
              size="small"
              @change="loadBookings"
              style="width: 150px"
            >
              <el-option
                v-for="room in rooms"
                :key="room.id"
                :label="room.name"
                :value="room.id"
              />
            </el-select>
            
            <el-select
              v-model="listFilter.status"
              placeholder="全部状态"
              clearable
              size="small"
              @change="loadBookings"
              style="width: 120px"
            >
              <el-option label="有效预约" value="active" />
              <el-option label="已取消" value="cancelled" />
            </el-select>
            
            <el-select
              v-model="listFilter.equipmentNeed"
              placeholder="全部设备"
              clearable
              size="small"
              @change="loadBookings"
              style="width: 150px"
            >
              <el-option
                v-for="equip in allEquipmentOptions"
                :key="equip"
                :label="equip"
                :value="equip"
              />
            </el-select>
            
            <el-divider direction="vertical" />
            
            <el-button 
              type="primary" 
              size="small" 
              :icon="Download"
              :loading="exporting"
              @click="handleExportBookings"
              plain
            >
              导出
            </el-button>
          </div>
        </div>
      </template>

      <el-table
        :data="bookings"
        v-loading="bookingsLoading"
        style="width: 100%"
        :empty-text="'暂无预约记录'"
        :row-class-name="getRowClassName"
        stripe
        border
        :default-sort="{ prop: 'startTime', order: 'ascending' }"
      >
        <el-table-column prop="title" label="会议主题" min-width="160">
          <template #default="scope">
            <div class="booking-title-cell">
              <span :class="{ 'cancelled-text': scope.row.status === 'cancelled' }">
                {{ scope.row.title }}
              </span>
              <el-tag 
                v-if="scope.row.status === 'cancelled'"
                type="info"
                size="small"
                effect="plain"
                class="ml-8"
              >
                已取消
              </el-tag>
            </div>
          </template>
        </el-table-column>
        
        <el-table-column prop="organizer" label="预约人" width="90">
          <template #default="scope">
            <span class="organizer-name">{{ scope.row.organizer }}</span>
          </template>
        </el-table-column>
        
        <el-table-column prop="room.name" label="会议室" width="110">
          <template #default="scope">
            <el-tag size="small" type="primary" effect="plain">
              {{ scope.row.room?.name || '未知' }}
            </el-tag>
          </template>
        </el-table-column>
        
        <el-table-column label="时间" min-width="170">
          <template #default="scope">
            <div class="booking-time">
              <div class="time-date">{{ formatShortDate(scope.row.startTime) }}</div>
              <div class="time-range">
                {{ formatTime(scope.row.startTime) }} - {{ formatTime(scope.row.endTime) }}
              </div>
            </div>
          </template>
        </el-table-column>
        
        <el-table-column prop="attendees" label="人数" width="65" align="center">
          <template #default="scope">
            <span>{{ scope.row.attendees }}人</span>
          </template>
        </el-table-column>
        
        <el-table-column label="设备" min-width="150">
          <template #default="scope">
            <div v-if="scope.row.equipmentNeeds?.length" class="equipment-tags">
              <el-tag
                v-for="(equip, idx) in scope.row.equipmentNeeds.slice(0, 3)"
                :key="idx"
                size="small"
                type="success"
                effect="plain"
                class="mr-4"
              >
                {{ equip }}
              </el-tag>
              <el-tag
                v-if="scope.row.equipmentNeeds.length > 3"
                size="small"
                type="info"
                effect="plain"
              >
                +{{ scope.row.equipmentNeeds.length - 3 }}
              </el-tag>
            </div>
            <span v-else class="no-equipment">-</span>
          </template>
        </el-table-column>
        
        <el-table-column label="状态" width="100" align="center">
          <template #default="scope">
            <el-tag :type="getStatusType(scope.row)" size="small" effect="light">
              {{ getStatusText(scope.row) }}
            </el-tag>
          </template>
        </el-table-column>
        
        <el-table-column label="操作" width="160" align="center">
          <template #default="scope">
            <div class="action-buttons">
              <el-tooltip 
                :content="canEditBooking(scope.row) ? '修改预约' : getEditTooltipText(scope.row)"
                placement="top"
                :disabled="canEditBooking(scope.row)"
              >
                <el-button
                  :type="canEditBooking(scope.row) ? 'primary' : 'info'"
                  size="small"
                  :icon="Edit"
                  :disabled="!canEditBooking(scope.row)"
                  @click="handleEditBooking(scope.row)"
                  text
                >
                  修改
                </el-button>
              </el-tooltip>
              
              <el-tooltip 
                :content="canCancelBooking(scope.row) ? '取消预约' : getCancelTooltipText(scope.row)"
                placement="top"
                :disabled="canCancelBooking(scope.row)"
              >
                <el-button
                  :type="canCancelBooking(scope.row) ? 'danger' : 'info'"
                  size="small"
                  :icon="Delete"
                  :disabled="!canCancelBooking(scope.row)"
                  @click="handleCancelBooking(scope.row)"
                  text
                  v-if="scope.row.status === 'active'"
                >
                  取消
                </el-button>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <EditBookingDialog
      v-model="editDialogVisible"
      :booking="editingBooking"
      @success="handleEditSuccess"
      @close="handleEditClose"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { 
  Plus, 
  Refresh, 
  Clock, 
  OfficeBuilding, 
  Tools, 
  Edit,
  Delete,
  Calendar,
  DataAnalysis,
  TrendCharts,
  Menu,
  Document,
  Box,
  Download
} from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { statsApi, roomApi, bookingApi } from '../api'
import WeekTimeline from '../components/WeekTimeline.vue'
import EditBookingDialog from '../components/EditBookingDialog.vue'

const router = useRouter()

const timelineRef = ref(null)
const bookingsLoading = ref(false)
const bookings = ref([])
const rooms = ref([])

const weekStats = ref({
  weekTotalDurationHours: 0,
  mostUsedRoom: null,
  equipmentUsage: [],
  globalStats: {},
  roomUsage: [],
  dailyBreakdown: []
})

const weekStatsLabel = computed(() => {
  if (!weekStats.value.weekStart || !weekStats.value.weekEnd) {
    return '本周'
  }
  return `${weekStats.value.weekStart} 至 ${weekStats.value.weekEnd}`
})

const topEquipment = computed(() => {
  if (!weekStats.value.equipmentUsage || weekStats.value.equipmentUsage.length === 0) {
    return null
  }
  return weekStats.value.equipmentUsage[0]
})

const maxUsageMinutes = computed(() => {
  if (!weekStats.value.roomUsage || weekStats.value.roomUsage.length === 0) {
    return 1
  }
  return Math.max(...weekStats.value.roomUsage.map(r => r.totalMinutes))
})

const maxDailyMinutes = computed(() => {
  if (!weekStats.value.dailyBreakdown || weekStats.value.dailyBreakdown.length === 0) {
    return 1
  }
  return Math.max(...weekStats.value.dailyBreakdown.map(d => d.minutes), 1)
})

const maxEquipmentCount = computed(() => {
  if (!weekStats.value.equipmentUsage || weekStats.value.equipmentUsage.length === 0) {
    return 1
  }
  return Math.max(...weekStats.value.equipmentUsage.map(e => e.count), 1)
})

const listFilter = ref({
  roomId: '',
  status: '',
  equipmentNeed: ''
})

const exporting = ref(false)

const editDialogVisible = ref(false)
const editingBooking = ref(null)

const allEquipmentOptions = computed(() => {
  const equipment = new Set()
  rooms.value.forEach(room => {
    room.equipment?.forEach(e => equipment.add(e))
  })
  bookings.value.forEach(booking => {
    booking.equipmentNeeds?.forEach(e => equipment.add(e))
  })
  return Array.from(equipment).sort()
})

const goToCreateBooking = () => {
  router.push('/rooms')
}

const loadWeekStats = async () => {
  try {
    const response = await statsApi.getWeekStats()
    if (response.data.success) {
      weekStats.value = response.data.data
    }
  } catch (error) {
    console.error('加载周统计失败:', error)
    ElMessage.error('加载统计数据失败')
  }
}

const loadRooms = async () => {
  try {
    const response = await roomApi.getAll()
    if (response.data.success) {
      rooms.value = response.data.data
    }
  } catch (error) {
    console.error('加载会议室列表失败:', error)
  }
}

const loadBookings = async () => {
  bookingsLoading.value = true
  try {
    const params = {}
    if (listFilter.value.roomId) params.roomId = listFilter.value.roomId
    if (listFilter.value.status) params.status = listFilter.value.status
    if (listFilter.value.equipmentNeed) params.equipmentNeed = listFilter.value.equipmentNeed

    const response = await bookingApi.getAll(params)
    if (response.data.success) {
      bookings.value = response.data.data
    }
  } catch (error) {
    console.error('加载预约列表失败:', error)
    ElMessage.error('加载预约列表失败')
  } finally {
    bookingsLoading.value = false
  }
}

const refreshAll = async () => {
  ElMessage.info('正在刷新数据...')
  await Promise.all([
    loadWeekStats(),
    loadBookings()
  ])
  if (timelineRef.value) {
    timelineRef.value.refresh()
  }
  ElMessage.success('数据已刷新')
}

const handleExportBookings = async () => {
  exporting.value = true
  
  try {
    const params = {}
    
    if (listFilter.value.roomId) {
      params.roomId = listFilter.value.roomId
    }
    
    if (listFilter.value.status) {
      params.status = listFilter.value.status
    }
    
    if (listFilter.value.equipmentNeed) {
      params.equipmentNeed = listFilter.value.equipmentNeed
    }
    
    if (weekStats.value.weekStart) {
      params.weekStart = weekStats.value.weekStart
    }
    
    if (bookings.value.length === 0) {
      ElMessage.warning('当前筛选条件下没有预约数据，无需导出')
      return
    }
    
    const result = await bookingApi.exportCSV(params)
    
    if (result.success) {
      ElMessage.success(`导出成功，共 ${bookings.value.length} 条记录`)
    }
  } catch (error) {
    console.error('导出失败:', error)
    const errMsg = error?.error || '导出失败，请稍后重试'
    ElMessage.error(errMsg)
  } finally {
    exporting.value = false
  }
}

const handleBookingUpdated = () => {
  loadWeekStats()
  loadBookings()
}

const handleEditBooking = (booking) => {
  editingBooking.value = booking
  editDialogVisible.value = true
}

const handleEditSuccess = () => {
  ElMessage.success('预约修改成功')
  loadWeekStats()
  loadBookings()
  if (timelineRef.value) {
    timelineRef.value.refresh()
  }
}

const handleEditClose = () => {
  editingBooking.value = null
}

const handleCancelBooking = async (booking) => {
  try {
    await ElMessageBox.confirm(
      '确定要取消这个预约吗？取消后时间段将被释放。',
      '取消预约',
      { type: 'warning' }
    )
    
    const response = await bookingApi.cancel(booking.id)
    if (response.data.success) {
      ElMessage.success('预约已取消，时间段已释放')
      loadWeekStats()
      loadBookings()
      if (timelineRef.value) {
        timelineRef.value.refresh()
      }
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('取消预约失败:', error)
      const errMsg = error.response?.data?.error || '取消预约失败'
      ElMessage.error(errMsg)
    }
  }
}

const canEditBooking = (booking) => {
  if (!booking || booking.status === 'cancelled') return false
  const now = dayjs()
  const endTime = dayjs(booking.endTime)
  return !now.isAfter(endTime)
}

const canCancelBooking = (booking) => {
  return canEditBooking(booking)
}

const getEditTooltipText = (booking) => {
  const now = dayjs()
  const endTime = dayjs(booking.endTime)
  
  if (now.isAfter(endTime)) {
    return '会议已结束，无法修改'
  }
  return ''
}

const getCancelTooltipText = (booking) => {
  const now = dayjs()
  const endTime = dayjs(booking.endTime)
  
  if (now.isAfter(endTime)) {
    return '会议已结束，无法取消'
  }
  return ''
}

const getRowClassName = ({ row }) => {
  if (row.status === 'cancelled') {
    return 'booking-row-cancelled'
  }
  return ''
}

const getStatusType = (booking) => {
  if (booking.status === 'cancelled') return 'info'
  
  const now = dayjs()
  const startTime = dayjs(booking.startTime)
  const endTime = dayjs(booking.endTime)
  
  if (now.isBefore(startTime)) return 'warning'
  if (now.isAfter(endTime)) return 'success'
  return 'primary'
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

const getUsagePercentage = (minutes) => {
  if (maxUsageMinutes.value === 0) return 0
  return (minutes / maxUsageMinutes.value) * 100
}

const getUsageColor = (minutes) => {
  const percent = getUsagePercentage(minutes)
  if (percent >= 80) return '#f56c6c'
  if (percent >= 50) return '#e6a23c'
  return '#67c23a'
}

const getDailyPercentage = (minutes) => {
  if (maxDailyMinutes.value === 0) return 0
  return Math.min((minutes / maxDailyMinutes.value) * 100, 100)
}

const getEquipmentPercentage = (count) => {
  if (maxEquipmentCount.value === 0) return 0
  return (count / maxEquipmentCount.value) * 100
}

const getEquipmentColor = (index) => {
  const colors = ['#409eff', '#67c23a', '#e6a23c', '#f56c6c', '#909399']
  return colors[index % colors.length]
}

const getShortDayName = (dayOfWeek) => {
  const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return dayNames[dayOfWeek]
}

const getDayNumber = (date) => {
  return dayjs(date).format('D日')
}

const formatShortDate = (date) => {
  return dayjs(date).format('MM-DD')
}

const formatTime = (date) => {
  return dayjs(date).format('HH:mm')
}

onMounted(() => {
  loadRooms()
  loadWeekStats()
  loadBookings()
})
</script>

<style scoped>
.dashboard-container {
  min-height: 100vh;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.page-header h1 {
  font-size: 28px;
  font-weight: 700;
  color: #303133;
  margin-bottom: 4px;
}

.page-header p {
  font-size: 14px;
  color: #909399;
  margin: 0;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.mb-24 {
  margin-bottom: 24px;
}

.mr-8 {
  margin-right: 8px;
}

.mr-4 {
  margin-right: 4px;
}

.ml-8 {
  margin-left: 8px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  display: flex;
  align-items: center;
}

.section-icon {
  margin-right: 8px;
  font-size: 18px;
}

.week-range {
  font-size: 13px;
  color: #909399;
}

.stats-section :deep(.el-card__body) {
  padding: 24px;
}

.timeline-section :deep(.el-card__body) {
  padding: 0;
}

.timeline-section :deep(.el-card__header) {
  border-bottom: none;
  margin-bottom: 0;
  padding-bottom: 0;
}

.bookings-section :deep(.el-card__body) {
  padding: 0;
}

.bookings-section :deep(.el-card__header) {
  margin-bottom: 0;
}

.filter-controls {
  display: flex;
  gap: 12px;
  align-items: center;
}

.stat-item {
  display: flex;
  align-items: center;
  padding: 16px;
  background: linear-gradient(135deg, #fafbfc 0%, #f5f7fa 100%);
  border-radius: 12px;
  border: 1px solid #ebeef5;
}

.stat-icon-wrap {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 16px;
}

.stat-icon-wrap.primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.stat-icon-wrap.success {
  background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
}

.stat-icon-wrap.warning {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.stat-icon-wrap.info {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
}

.stat-icon-wrap .el-icon {
  font-size: 28px;
  color: #fff;
}

.stat-content {
  flex: 1;
}

.stat-main-value {
  font-size: 26px;
  font-weight: 700;
  color: #303133;
  line-height: 1.2;
}

.stat-unit {
  font-size: 14px;
  font-weight: 500;
  color: #606266;
  margin-left: 4px;
}

.stat-sub {
  font-size: 13px;
  color: #909399;
  margin-top: 6px;
}

.stat-mini {
  font-size: 11px;
  color: #c0c4cc;
  margin-top: 2px;
}

.sub-section-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.equipment-usage-section {
  padding: 8px;
}

.room-usage-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.room-usage-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.room-name {
  font-size: 14px;
  font-weight: 500;
  color: #303133;
  min-width: 120px;
  flex-shrink: 0;
}

.usage-bar {
  flex: 1;
  height: 24px;
  background-color: #f5f7fa;
  border-radius: 12px;
  position: relative;
  overflow: hidden;
}

.usage-fill {
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
  border-radius: 12px;
  transition: width 0.3s;
}

.usage-text {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 12px;
  color: #606266;
  font-weight: 500;
}

.equipment-stats-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.equipment-stat-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.equip-name {
  font-size: 13px;
  font-weight: 500;
  color: #303133;
}

.equip-count {
  display: flex;
  align-items: center;
  gap: 12px;
}

.equip-num {
  font-size: 13px;
  font-weight: 600;
  color: #606266;
  min-width: 40px;
}

.no-data {
  padding: 24px;
  text-align: center;
}

.daily-breakdown-section {
  padding: 8px;
}

.daily-chart {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 16px;
  height: 180px;
}

.daily-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.daily-item.is-today .day-name,
.daily-item.is-today .day-date {
  color: #409eff;
  font-weight: 600;
}

.daily-bar {
  flex: 1;
  width: 40px;
  background-color: #f5f7fa;
  border-radius: 4px;
  position: relative;
  display: flex;
  align-items: flex-end;
}

.daily-bar-fill {
  width: 100%;
  border-radius: 4px;
  transition: height 0.3s;
  min-height: 4px;
}

.daily-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.daily-bookings {
  margin-bottom: 4px;
}

.day-name {
  font-size: 12px;
  color: #909399;
}

.day-date {
  font-size: 13px;
  color: #606266;
  font-weight: 500;
}

.booking-title-cell {
  display: flex;
  align-items: center;
}

.cancelled-text {
  text-decoration: line-through;
  color: #909399;
}

.organizer-name {
  font-size: 13px;
  font-weight: 500;
  color: #303133;
}

.booking-time {
  line-height: 1.5;
}

.time-date {
  font-size: 12px;
  color: #909399;
}

.time-range {
  font-size: 13px;
  font-weight: 500;
  color: #303133;
}

.equipment-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.no-equipment {
  color: #c0c4cc;
  font-size: 13px;
}

:deep(.booking-row-cancelled) {
  background-color: #f5f7fa !important;
}

:deep(.booking-row-cancelled:hover > td) {
  background-color: #ebeef5 !important;
}

.action-buttons {
  display: flex;
  flex-wrap: nowrap;
  justify-content: center;
  align-items: center;
  gap: 8px;
}

.action-buttons .el-button {
  padding: 4px 8px;
  min-height: 28px;
}
</style>
