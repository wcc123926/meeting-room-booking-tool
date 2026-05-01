<template>
  <div>
    <div class="page-header">
      <h1>仪表盘</h1>
      <p>会议室预约系统概览</p>
    </div>

    <el-row :gutter="20" class="mb-24">
      <el-col :xs="12" :sm="6">
        <el-card class="stat-card" shadow="hover">
          <div class="stat-icon primary">
            <el-icon><Calendar /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-number">{{ stats.todayBookings }}</div>
            <div class="stat-label">今日预约数</div>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="6">
        <el-card class="stat-card" shadow="hover">
          <div class="stat-icon success">
            <el-icon><OfficeBuilding /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-number">{{ stats.freeRooms }}/{{ stats.totalRooms }}</div>
            <div class="stat-label">空闲会议室</div>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="6">
        <el-card class="stat-card" shadow="hover">
          <div class="stat-icon warning">
            <el-icon><Warning /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-number">{{ stats.conflictCount }}</div>
            <div class="stat-label">冲突拦截次数</div>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="6">
        <el-card class="stat-card" shadow="hover">
          <div class="stat-icon info">
            <el-icon><Clock /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-number">{{ currentTime }}</div>
            <div class="stat-label">当前时间</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20">
      <el-col :span="24">
        <el-card>
          <template #header>
            <div class="flex-between">
              <span>各会议室今日占用率</span>
              <el-button type="primary" size="small" @click="refreshStats">
                <el-icon><Refresh /></el-icon>
                刷新数据
              </el-button>
            </div>
          </template>
          
          <el-table :data="stats.roomOccupancy" style="width: 100%">
            <el-table-column prop="name" label="会议室名称" min-width="150" />
            <el-table-column prop="capacity" label="容量(人)" width="100" align="center" />
            <el-table-column prop="bookings" label="今日预约数" width="120" align="center">
              <template #default="scope">
                <el-tag :type="scope.row.bookings > 0 ? 'primary' : 'info'">
                  {{ scope.row.bookings }} 次
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="占用率" min-width="250">
              <template #default="scope">
                <div class="progress-container">
                  <el-progress 
                    :percentage="scope.row.occupancyRate" 
                    :color="getProgressColor(scope.row.occupancyRate)"
                    :stroke-width="12"
                  />
                  <span class="progress-label">{{ formatDuration(scope.row.totalMinutes) }} / {{ formatDuration(scope.row.totalWorkMinutes) }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="100" align="center">
              <template #default="scope">
                <el-tag :type="getRoomStatusType(scope.row.occupancyRate)">
                  {{ getRoomStatusText(scope.row.occupancyRate) }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import { statsApi } from '../api'
import { 
  Calendar, 
  OfficeBuilding, 
  Warning, 
  Clock, 
  Refresh 
} from '@element-plus/icons-vue'
import dayjs from 'dayjs'

const stats = ref({
  todayBookings: 0,
  freeRooms: 0,
  totalRooms: 0,
  conflictCount: 0,
  roomOccupancy: []
})

const currentTime = ref('')
let timer = null

const loadStats = async () => {
  try {
    const response = await statsApi.getTodayStats()
    if (response.data.success) {
      stats.value = response.data.data
    }
  } catch (error) {
    console.error('加载统计数据失败:', error)
    ElMessage.error('加载统计数据失败，请稍后重试')
  }
}

const refreshStats = async () => {
  ElMessage.info('正在刷新数据...')
  await loadStats()
  ElMessage.success('数据已刷新')
}

const formatDuration = (minutes) => {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours > 0) {
    return `${hours}小时${mins > 0 ? mins + '分钟' : ''}`
  }
  return `${mins}分钟`
}

const getProgressColor = (percentage) => {
  if (percentage >= 80) return '#f56c6c'
  if (percentage >= 50) return '#e6a23c'
  return '#67c23a'
}

const getRoomStatusType = (percentage) => {
  if (percentage >= 80) return 'danger'
  if (percentage >= 50) return 'warning'
  return 'success'
}

const getRoomStatusText = (percentage) => {
  if (percentage >= 80) return '繁忙'
  if (percentage >= 50) return '较忙'
  return '空闲'
}

const updateTime = () => {
  currentTime.value = dayjs().format('HH:mm:ss')
}

onMounted(() => {
  loadStats()
  updateTime()
  timer = setInterval(updateTime, 1000)
})

onUnmounted(() => {
  if (timer) {
    clearInterval(timer)
  }
})
</script>

<style scoped>
.stat-card {
  cursor: default;
  transition: transform 0.3s;
}

.stat-card:hover {
  transform: translateY(-4px);
}

.stat-card :deep(.el-card__body) {
  display: flex;
  align-items: center;
  padding: 20px;
}

.stat-icon {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 16px;
}

.stat-icon.primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.stat-icon.success {
  background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
}

.stat-icon.warning {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.stat-icon.info {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
}

.stat-icon .el-icon {
  font-size: 28px;
  color: #fff;
}

.stat-info {
  flex: 1;
}

.stat-number {
  font-size: 28px;
  font-weight: 700;
  color: #303133;
  line-height: 1.2;
}

.stat-label {
  font-size: 14px;
  color: #909399;
  margin-top: 4px;
}

.progress-container {
  padding: 0 10px;
}

.progress-label {
  display: block;
  text-align: center;
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
}
</style>
