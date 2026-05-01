<template>
  <div>
    <div class="page-header flex-between">
      <div>
        <h1>预约列表</h1>
        <p>查看和管理所有会议室预约记录</p>
      </div>
      <el-button type="primary" @click="goToCreateBooking">
        <el-icon><Plus /></el-icon>
        新建预约
      </el-button>
    </div>

    <el-card class="mb-24">
      <template #header>
        <span>筛选条件</span>
      </template>
      
      <el-form :inline="true" :model="filterForm" class="filter-form">
        <el-form-item label="会议室">
          <el-select
            v-model="filterForm.roomId"
            placeholder="全部会议室"
            clearable
            style="width: 180px"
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
        
        <el-form-item label="日期">
          <el-date-picker
            v-model="filterForm.date"
            type="date"
            placeholder="选择日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            clearable
            style="width: 180px"
            @change="loadBookings"
          />
        </el-form-item>
        
        <el-form-item label="状态">
          <el-select
            v-model="filterForm.status"
            placeholder="全部状态"
            clearable
            style="width: 150px"
            @change="loadBookings"
          >
            <el-option label="有效预约" value="active" />
            <el-option label="已取消" value="cancelled" />
          </el-select>
        </el-form-item>
        
        <el-form-item>
          <el-button type="primary" @click="loadBookings">
            <el-icon><Search /></el-icon>
            查询
          </el-button>
          <el-button @click="resetFilters">
            <el-icon><Refresh /></el-icon>
            重置
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card>
      <template #header>
        <div class="flex-between">
          <span>预约记录</span>
          <el-button type="primary" size="small" @click="loadBookings">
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
      >
        <el-table-column prop="title" label="会议主题" min-width="180">
          <template #default="scope">
            <div class="booking-title">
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
        
        <el-table-column prop="organizer" label="预约人" width="100">
          <template #default="scope">
            <div class="booking-organizer">
              <el-avatar :size="24" class="mr-8">
                {{ scope.row.organizer?.charAt(0) || '?' }}
              </el-avatar>
              <span>{{ scope.row.organizer }}</span>
            </div>
          </template>
        </el-table-column>
        
        <el-table-column prop="room.name" label="会议室" width="120">
          <template #default="scope">
            <el-tag size="small" type="primary" effect="plain">
              {{ scope.row.room?.name || '未知' }}
            </el-tag>
          </template>
        </el-table-column>
        
        <el-table-column label="预约时间" min-width="220">
          <template #default="scope">
            <div class="booking-time">
              <div class="time-date">{{ formatDate(scope.row.startTime) }}</div>
              <div class="time-range">
                <el-icon><Clock /></el-icon>
                {{ formatTime(scope.row.startTime) }} - {{ formatTime(scope.row.endTime) }}
              </div>
              <div class="time-duration">
                ({{ getDuration(scope.row.startTime, scope.row.endTime) }})
              </div>
            </div>
          </template>
        </el-table-column>
        
        <el-table-column prop="attendees" label="人数" width="80" align="center">
          <template #default="scope">
            <span>{{ scope.row.attendees }} 人</span>
          </template>
        </el-table-column>
        
        <el-table-column label="状态" width="100" align="center">
          <template #default="scope">
            <el-tag :type="getStatusType(scope.row)" size="small">
              {{ getStatusText(scope.row) }}
            </el-tag>
          </template>
        </el-table-column>
        
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="scope">
            <el-button 
              type="primary" 
              size="small" 
              :icon="View"
              @click="viewBooking(scope.row)"
            >
              详情
            </el-button>
            
            <el-button
              v-if="scope.row.status === 'active' && canCancel(scope.row)"
              type="danger"
              size="small"
              :icon="Delete"
              @click="cancelBooking(scope.row)"
            >
              取消
            </el-button>
            
            <el-tooltip 
              v-else-if="scope.row.status === 'active' && !canCancel(scope.row)"
              content="会议已开始，无法取消"
              placement="top"
            >
              <el-button type="info" size="small" disabled>
                取消
              </el-button>
            </el-tooltip>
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
      width="500px"
    >
      <div v-if="currentBooking" class="booking-detail">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="会议主题">
            <span :class="{ 'cancelled-text': currentBooking.status === 'cancelled' }">
              {{ currentBooking.title }}
            </span>
            <el-tag 
              v-if="currentBooking.status === 'cancelled'"
              type="info"
              effect="plain"
              class="ml-8"
            >
              已取消
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="预约人">{{ currentBooking.organizer }}</el-descriptions-item>
          <el-descriptions-item label="会议室">{{ currentBooking.room?.name || '未知' }}</el-descriptions-item>
          <el-descriptions-item label="参会人数">{{ currentBooking.attendees }} 人</el-descriptions-item>
          <el-descriptions-item label="开始时间">{{ formatDateTime(currentBooking.startTime) }}</el-descriptions-item>
          <el-descriptions-item label="结束时间">{{ formatDateTime(currentBooking.endTime) }}</el-descriptions-item>
          <el-descriptions-item label="会议时长">{{ getDuration(currentBooking.startTime, currentBooking.endTime) }}</el-descriptions-item>
          <el-descriptions-item label="预约时间">{{ formatDateTime(currentBooking.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="getStatusType(currentBooking)" size="small">
              {{ getStatusText(currentBooking) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="会议描述" v-if="currentBooking.description">
            {{ currentBooking.description || '无' }}
          </el-descriptions-item>
          <el-descriptions-item label="取消时间" v-if="currentBooking.cancelledAt">
            {{ formatDateTime(currentBooking.cancelledAt) }}
          </el-descriptions-item>
        </el-descriptions>
      </div>
      <template #footer>
        <el-button @click="detailDialogVisible = false">关闭</el-button>
        <el-button
          v-if="currentBooking?.status === 'active' && canCancel(currentBooking)"
          type="danger"
          @click="cancelBooking(currentBooking); detailDialogVisible = false"
        >
          取消预约
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { bookingApi, roomApi } from '../api'
import { 
  Plus, 
  Search, 
  Refresh, 
  Clock, 
  View, 
  Delete 
} from '@element-plus/icons-vue'
import dayjs from 'dayjs'

const router = useRouter()
const loading = ref(false)
const bookings = ref([])
const rooms = ref([])
const detailDialogVisible = ref(false)
const currentBooking = ref(null)

const filterForm = ref({
  roomId: '',
  date: '',
  status: ''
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
    status: ''
  }
  loadBookings()
}

const goToCreateBooking = () => {
  router.push('/rooms')
}

const viewBooking = (booking) => {
  currentBooking.value = booking
  detailDialogVisible.value = true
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
  const now = dayjs()
  const startTime = dayjs(booking.startTime)
  return now.isBefore(startTime)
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
.filter-form {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.booking-title {
  display: flex;
  align-items: center;
}

.cancelled-text {
  text-decoration: line-through;
  color: #909399;
}

.booking-organizer {
  display: flex;
  align-items: center;
}

.booking-time {
  line-height: 1.6;
}

.time-date {
  font-weight: 500;
  color: #303133;
}

.time-range {
  display: flex;
  align-items: center;
  font-size: 13px;
  color: #606266;
}

.time-range .el-icon {
  margin-right: 4px;
}

.time-duration {
  font-size: 12px;
  color: #909399;
}

.ml-8 {
  margin-left: 8px;
}

.mr-8 {
  margin-right: 8px;
}

.pagination-container {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
</style>
