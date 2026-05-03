<template>
  <div>
    <div class="page-header flex-between">
      <div>
        <h1>预约列表</h1>
        <p>查看和管理所有会议室预约记录</p>
      </div>
      <el-button type="primary" size="large" @click="goToCreateBooking">
        <el-icon><Plus /></el-icon>
        新建预约
      </el-button>
    </div>

    <el-card class="mb-24">
      <template #header>
        <span class="filter-header-title">筛选条件</span>
      </template>
      
      <el-form :inline="true" :model="filterForm" class="filter-form">
        <el-form-item label="会议室" class="filter-item">
          <el-select
            v-model="filterForm.roomId"
            placeholder="全部会议室"
            clearable
            style="width: 200px"
            size="large"
            @change="loadBookings"
          >
            <el-option
              v-for="room in rooms"
              :key="room.id"
              :label="room.name"
              :value="room.id"
            />
          </el-select>
        </el-form-item>
        
        <el-form-item label="日期" class="filter-item">
          <el-date-picker
            v-model="filterForm.date"
            type="date"
            placeholder="选择日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            clearable
            style="width: 200px"
            size="large"
            @change="loadBookings"
          />
        </el-form-item>
        
        <el-form-item label="状态" class="filter-item">
          <el-select
            v-model="filterForm.status"
            placeholder="全部状态"
            clearable
            style="width: 180px"
            size="large"
            @change="loadBookings"
          >
            <el-option label="有效预约" value="active" />
            <el-option label="已取消" value="cancelled" />
          </el-select>
        </el-form-item>
        
        <el-form-item label="设备需求" class="filter-item">
          <el-select
            v-model="filterForm.equipmentNeed"
            placeholder="全部设备"
            clearable
            style="width: 200px"
            size="large"
            @change="loadBookings"
          >
            <el-option
              v-for="equip in allEquipmentOptions"
              :key="equip"
              :label="equip"
              :value="equip"
            />
          </el-select>
        </el-form-item>
        
        <el-form-item class="filter-item">
          <el-button type="primary" size="large" @click="loadBookings">
            <el-icon><Search /></el-icon>
            查询
          </el-button>
          <el-button size="large" @click="resetFilters">
            <el-icon><Refresh /></el-icon>
            重置
          </el-button>
          <el-divider direction="vertical" />
          <el-button 
            type="primary" 
            size="large" 
            :icon="Download"
            :loading="exporting"
            @click="handleExportBookings"
            plain
          >
            导出
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card>
      <template #header>
        <div class="flex-between">
          <span class="table-header-title">预约记录</span>
          <el-button type="primary" size="default" @click="loadBookings">
            <el-icon><Refresh /></el-icon>
            刷新
          </el-button>
        </div>
      </template>

      <el-table
        :data="bookings"
        v-loading="loading"
        style="width: 100%"
        :empty-text="'暂无预约记录'"
        :row-class-name="getRowClassName"
        stripe
        border
      >
        <el-table-column prop="title" label="会议主题" min-width="220">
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
                class="ml-12"
              >
                已取消
              </el-tag>
            </div>
          </template>
        </el-table-column>
        
        <el-table-column prop="organizer" label="预约人" width="120">
          <template #default="scope">
            <div class="booking-organizer-cell">
              <el-avatar :size="32" class="mr-12 organizer-avatar">
                {{ scope.row.organizer?.charAt(0) || '?' }}
              </el-avatar>
              <span class="organizer-name">{{ scope.row.organizer }}</span>
            </div>
          </template>
        </el-table-column>
        
        <el-table-column prop="room.name" label="会议室" width="140">
          <template #default="scope">
            <el-tag size="default" type="primary" effect="plain">
              {{ scope.row.room?.name || '未知' }}
            </el-tag>
          </template>
        </el-table-column>
        
        <el-table-column label="预约时间" min-width="240">
          <template #default="scope">
            <div class="booking-time-cell">
              <div class="time-date">{{ formatDate(scope.row.startTime) }}</div>
              <div class="time-range">
                <el-icon class="time-icon"><Clock /></el-icon>
                <span>{{ formatTime(scope.row.startTime) }} - {{ formatTime(scope.row.endTime) }}</span>
              </div>
              <div class="time-duration">
                ({{ getDuration(scope.row.startTime, scope.row.endTime) }})
              </div>
            </div>
          </template>
        </el-table-column>
        
        <el-table-column prop="attendees" label="人数" width="90" align="center">
          <template #default="scope">
            <span class="attendees-count">{{ scope.row.attendees }} 人</span>
          </template>
        </el-table-column>
        
        <el-table-column label="设备需求" min-width="180">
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
            <span v-else class="no-equipment">无</span>
          </template>
        </el-table-column>
        
        <el-table-column label="状态" width="110" align="center">
          <template #default="scope">
            <el-tag :type="getStatusType(scope.row)" size="default" effect="light">
              {{ getStatusText(scope.row) }}
            </el-tag>
          </template>
        </el-table-column>
        
        <el-table-column label="操作" width="220" align="center">
          <template #default="scope">
            <div class="action-buttons">
              <el-tooltip content="查看详情" placement="top">
                <el-button 
                  type="primary" 
                  size="small" 
                  :icon="View"
                  @click="viewBooking(scope.row)"
                  text
                >
                  详情
                </el-button>
              </el-tooltip>
              
              <el-tooltip 
                :content="canEdit(scope.row) ? '修改预约' : getCancelTooltipText(scope.row)"
                placement="top"
                :disabled="canEdit(scope.row)"
                v-if="scope.row.status === 'active'"
              >
                <el-button
                  :type="canEdit(scope.row) ? 'warning' : 'info'"
                  size="small"
                  :icon="Edit"
                  :disabled="!canEdit(scope.row)"
                  @click="editBooking(scope.row)"
                  text
                >
                  修改
                </el-button>
              </el-tooltip>
              
              <el-tooltip 
                :content="canCancel(scope.row) ? '取消预约' : getCancelTooltipText(scope.row)"
                placement="top"
                :disabled="canCancel(scope.row)"
                v-if="scope.row.status === 'active'"
              >
                <el-button
                  :type="canCancel(scope.row) ? 'danger' : 'info'"
                  size="small"
                  :icon="Delete"
                  :disabled="!canCancel(scope.row)"
                  @click="cancelBooking(scope.row)"
                  text
                >
                  取消
                </el-button>
              </el-tooltip>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-container" v-if="bookings.length > 0">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="bookings.length"
          :page-size="100"
        />
      </div>
    </el-card>

    <el-dialog
      v-model="detailDialogVisible"
      title="预约详情"
      width="600px"
    >
      <div v-if="currentBooking" class="booking-detail">
        <el-descriptions :column="1" border size="large">
          <el-descriptions-item label="会议主题">
            <span :class="{ 'cancelled-text': currentBooking.status === 'cancelled' }">
              {{ currentBooking.title }}
            </span>
            <el-tag 
              v-if="currentBooking.status === 'cancelled'"
              type="info"
              effect="plain"
              class="ml-12"
            >
              已取消
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="预约人">
            <div class="detail-organizer">
              <el-avatar :size="32" class="mr-12">
                {{ currentBooking.organizer?.charAt(0) || '?' }}
              </el-avatar>
              <span class="detail-organizer-name">{{ currentBooking.organizer }}</span>
            </div>
          </el-descriptions-item>
          <el-descriptions-item label="会议室">
            <el-tag size="default" type="primary" effect="plain">
              {{ currentBooking.room?.name || '未知' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="参会人数">
            <span class="detail-attendees">{{ currentBooking.attendees }} 人</span>
            <span v-if="currentBooking.room" class="detail-capacity-hint ml-12">
              (会议室容量: {{ currentBooking.room.capacity }}人)
            </span>
          </el-descriptions-item>
          <el-descriptions-item label="开始时间">
            <span class="detail-time">{{ formatDateTime(currentBooking.startTime) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="结束时间">
            <span class="detail-time">{{ formatDateTime(currentBooking.endTime) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="会议时长">
            <el-tag size="default" type="success" effect="plain">
              {{ getDuration(currentBooking.startTime, currentBooking.endTime) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="预约时间">
            <span class="detail-time">{{ formatDateTime(currentBooking.createdAt) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="getStatusType(currentBooking)" size="default" effect="light">
              {{ getStatusText(currentBooking) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="设备需求" v-if="currentBooking.equipmentNeeds?.length">
            <div class="equipment-list-detail">
              <el-tag 
                v-for="(equip, idx) in currentBooking.equipmentNeeds" 
                :key="idx"
                size="small"
                type="success"
                effect="plain"
                class="mr-8"
              >
                {{ equip }}
              </el-tag>
            </div>
          </el-descriptions-item>
          <el-descriptions-item label="会议描述" v-if="currentBooking.description">
            <span class="detail-description">{{ currentBooking.description || '无' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="取消时间" v-if="currentBooking.cancelledAt">
            <span class="detail-cancelled-time">{{ formatDateTime(currentBooking.cancelledAt) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="修改时间" v-if="currentBooking.updatedAt && currentBooking.updatedAt !== currentBooking.createdAt">
            <span class="detail-time">{{ formatDateTime(currentBooking.updatedAt) }}</span>
          </el-descriptions-item>
        </el-descriptions>
      </div>
      <template #footer>
        <el-button size="large" @click="detailDialogVisible = false">关闭</el-button>
        <el-button
          v-if="currentBooking?.status === 'active' && canEdit(currentBooking)"
          type="warning"
          size="large"
          @click="editBooking(currentBooking); detailDialogVisible = false"
        >
          修改预约
        </el-button>
        <el-button
          v-if="currentBooking?.status === 'active' && canCancel(currentBooking)"
          type="danger"
          size="large"
          @click="cancelBooking(currentBooking); detailDialogVisible = false"
        >
          取消预约
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { bookingApi, roomApi } from '../api'
import { 
  Plus, 
  Search, 
  Refresh, 
  Clock, 
  View, 
  Delete,
  Edit,
  Download
} from '@element-plus/icons-vue'
import dayjs from 'dayjs'

const emit = defineEmits(['edit-booking'])

const router = useRouter()
const loading = ref(false)
const bookings = ref([])
const rooms = ref([])
const detailDialogVisible = ref(false)
const currentBooking = ref(null)

const filterForm = ref({
  roomId: '',
  date: '',
  status: '',
  equipmentNeed: ''
})

const exporting = ref(false)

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
  loading.value = true
  try {
    const params = {}
    if (filterForm.value.roomId) params.roomId = filterForm.value.roomId
    if (filterForm.value.date) params.date = filterForm.value.date
    if (filterForm.value.status) params.status = filterForm.value.status
    if (filterForm.value.equipmentNeed) params.equipmentNeed = filterForm.value.equipmentNeed

    const response = await bookingApi.getAll(params)
    if (response.data.success) {
      bookings.value = response.data.data
    }
  } catch (error) {
    console.error('加载预约列表失败:', error)
    ElMessage.error('加载预约列表失败')
  } finally {
    loading.value = false
  }
}

const resetFilters = () => {
  filterForm.value = {
    roomId: '',
    date: '',
    status: '',
    equipmentNeed: ''
  }
  loadBookings()
}

const handleExportBookings = async () => {
  exporting.value = true
  
  try {
    const params = {}
    
    if (filterForm.value.roomId) {
      params.roomId = filterForm.value.roomId
    }
    
    if (filterForm.value.date) {
      params.startDate = filterForm.value.date
      params.endDate = filterForm.value.date
    }
    
    if (filterForm.value.status) {
      params.status = filterForm.value.status
    }
    
    if (filterForm.value.equipmentNeed) {
      params.equipmentNeed = filterForm.value.equipmentNeed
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

const goToCreateBooking = () => {
  router.push('/rooms')
}

const viewBooking = (booking) => {
  currentBooking.value = booking
  detailDialogVisible.value = true
}

const canEdit = (booking) => {
  if (!booking || booking.status === 'cancelled') return false
  const now = dayjs()
  const endTime = dayjs(booking.endTime)
  return !now.isAfter(endTime)
}

const editBooking = (booking) => {
  emit('edit-booking', booking)
}

const cancelBooking = async (booking) => {
  try {
    await ElMessageBox.confirm(
      '确定要取消这个预约吗？取消后时间段将被释放。',
      '取消预约',
      {
        confirmButtonText: '确定取消',
        cancelButtonText: '再想想',
        type: 'warning'
      }
    )
    
    const response = await bookingApi.cancel(booking.id)
    if (response.data.success) {
      ElMessage.success('预约已取消，时间段已释放')
      loadBookings()
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('取消预约失败:', error)
      const errMsg = error.response?.data?.error || '取消预约失败'
      ElMessage.error(errMsg)
    }
  }
}

const canCancel = (booking) => {
  return canEdit(booking)
}

const getCancelTooltipText = (booking) => {
  const now = dayjs()
  const endTime = dayjs(booking.endTime)
  
  if (now.isAfter(endTime)) {
    return '会议已结束，无法操作'
  }
  return ''
}

const formatDate = (date) => {
  return dayjs(date).format('YYYY年MM月DD日')
}

const formatTime = (date) => {
  return dayjs(date).format('HH:mm')
}

const formatDateTime = (date) => {
  return dayjs(date).format('YYYY年MM月DD日 HH:mm')
}

const getDuration = (start, end) => {
  const startDate = dayjs(start)
  const endDate = dayjs(end)
  const minutes = endDate.diff(startDate, 'minute')
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  
  if (hours > 0) {
    return `${hours}小时${mins > 0 ? mins + '分钟' : ''}`
  }
  return `${mins}分钟`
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

onMounted(() => {
  loadRooms()
  loadBookings()
})
</script>

<style scoped>
.page-header {
  margin-bottom: 24px;
}

.flex-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.filter-header-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.table-header-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.filter-form {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: center;
}

.filter-item {
  margin-bottom: 0;
}

.booking-title-cell {
  display: flex;
  align-items: center;
}

.cancelled-text {
  text-decoration: line-through;
  color: #909399;
}

.booking-organizer-cell {
  display: flex;
  align-items: center;
}

.organizer-avatar {
  background-color: #409eff;
  color: #fff;
  font-weight: 600;
}

.organizer-name {
  font-weight: 500;
  color: #303133;
}

.booking-time-cell {
  line-height: 1.7;
}

.time-date {
  font-weight: 600;
  color: #303133;
  font-size: 14px;
}

.time-range {
  display: flex;
  align-items: center;
  font-size: 14px;
  color: #606266;
}

.time-icon {
  margin-right: 6px;
  font-size: 14px;
}

.time-duration {
  font-size: 13px;
  color: #909399;
}

.attendees-count {
  font-weight: 500;
  color: #303133;
  font-size: 14px;
}

.pagination-container {
  margin-top: 24px;
  display: flex;
  justify-content: flex-end;
}

.booking-detail {
  padding: 16px 0;
}

.detail-organizer {
  display: flex;
  align-items: center;
}

.detail-organizer-name {
  font-weight: 500;
  color: #303133;
  font-size: 15px;
}

.detail-attendees {
  font-weight: 600;
  color: #303133;
  font-size: 15px;
}

.detail-capacity-hint {
  font-size: 14px;
  color: #909399;
}

.detail-time {
  font-weight: 500;
  color: #303133;
  font-size: 14px;
}

.detail-description {
  font-size: 14px;
  color: #606266;
  line-height: 1.6;
}

.detail-cancelled-time {
  font-size: 14px;
  color: #909399;
}

.ml-12 {
  margin-left: 12px;
}

.mr-12 {
  margin-right: 12px;
}

:deep(.booking-row-cancelled) {
  background-color: #f5f7fa !important;
}

:deep(.booking-row-cancelled:hover > td) {
  background-color: #ebeef5 !important;
}

.equipment-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.mr-4 {
  margin-right: 4px;
}

.mr-8 {
  margin-right: 8px;
}

.no-equipment {
  font-size: 13px;
  color: #c0c4cc;
}

.equipment-list-detail {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.action-buttons {
  display: flex;
  flex-wrap: nowrap;
  justify-content: center;
  align-items: center;
  gap: 6px;
}

.action-buttons .el-button {
  padding: 4px 6px;
  min-height: 28px;
}
</style>
