<template>
  <div>
    <div class="page-header flex-between">
      <div>
        <h1>会议室管理</h1>
        <p>查看会议室列表和预约时间段，快速预约会议室</p>
      </div>
      <el-button type="primary" size="large" @click="showCreateDialog">
        <el-icon><Plus /></el-icon>
        新建预约
      </el-button>
    </div>

    <el-row :gutter="20" class="mb-24">
      <el-col :span="18">
        <el-card>
          <template #header>
            <div class="flex-between">
              <span>会议室列表</span>
              <div class="filter-group">
                <el-date-picker
                  v-model="selectedDate"
                  type="date"
                  placeholder="选择日期"
                  format="YYYY-MM-DD"
                  value-format="YYYY-MM-DD"
                  :clearable="false"
                  @change="loadRoomSlots"
                />
              </div>
            </div>
          </template>

          <div v-loading="loading" class="room-list">
            <el-row :gutter="20">
              <el-col 
                v-for="room in rooms" 
                :key="room.id"
                :xs="24" 
                :sm="12" 
                :md="8"
              >
                <el-card 
                  class="room-card" 
                  shadow="hover"
                  @click="selectRoom(room)"
                  :class="{ 'room-card--selected': selectedRoom?.id === room.id }"
                >
                  <div class="room-header">
                    <div class="room-name">{{ room.name }}</div>
                    <el-tag :type="getRoomCapacityTagType(room.capacity)">
                      {{ room.capacity }}人
                    </el-tag>
                  </div>
                  <div class="room-location">
                    <el-icon><Location /></el-icon>
                    {{ room.location }}
                  </div>
                  <div class="room-description">{{ room.description }}</div>
                  <div class="room-equipment">
                    <el-tag 
                      v-for="(equip, idx) in room.equipment.slice(0, 3)" 
                      :key="idx"
                      size="small"
                      type="info"
                      effect="plain"
                    >
                      {{ equip }}
                    </el-tag>
                    <el-tag 
                      v-if="room.equipment.length > 3"
                      size="small"
                      type="info"
                      effect="plain"
                    >
                      +{{ room.equipment.length - 3 }}
                    </el-tag>
                  </div>
                  
                  <div class="room-slots-preview" v-if="roomSlots[room.id]">
                    <div class="slots-title">今日时间段 ({{ selectedDate }})</div>
                    <div class="slots-container">
                      <template v-if="roomSlots[room.id]?.slots?.length">
                        <div 
                          v-for="(slot, idx) in roomSlots[room.id].slots.slice(0, 3)" 
                          :key="idx"
                          class="slot-item"
                          :class="slot.type"
                        >
                          <span class="slot-time">{{ slot.startTime }} - {{ slot.endTime }}</span>
                          <el-tag :type="slot.type === 'available' ? 'success' : 'danger'" size="small">
                            {{ slot.type === 'available' ? '空闲' : '占用' }}
                          </el-tag>
                        </div>
                        <div v-if="roomSlots[room.id].slots.length > 3" class="more-slots">
                          还有 {{ roomSlots[room.id].slots.length - 3 }} 个时间段...
                        </div>
                      </template>
                      <div v-else class="no-slots">
                        暂无时间段数据
                      </div>
                    </div>
                  </div>

                  <div class="room-actions">
                    <el-button type="primary" size="small" @click.stop="quickBooking(room)">
                      <el-icon><Calendar /></el-icon>
                      立即预约
                    </el-button>
                    <el-button size="small" @click.stop="viewRoomDetails(room)">
                      <el-icon><View /></el-icon>
                      查看详情
                    </el-button>
                  </div>
                </el-card>
              </el-col>
            </el-row>
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card v-if="selectedRoom">
          <template #header>
            <div class="flex-between">
              <span>{{ selectedRoom.name }} - 时间段详情</span>
            </div>
          </template>
          
          <div class="room-detail-info mb-16">
            <div class="detail-item">
              <span class="detail-label">位置</span>
              <span class="detail-value">{{ selectedRoom.location }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">容量</span>
              <span class="detail-value">{{ selectedRoom.capacity }} 人</span>
            </div>
          </div>

          <div class="slots-detail">
            <div class="slots-header">
              <el-date-picker
                v-model="selectedDate"
                type="date"
                placeholder="选择日期"
                format="YYYY-MM-DD"
                value-format="YYYY-MM-DD"
                :clearable="false"
                size="small"
                @change="loadRoomSlots"
              />
            </div>
            
            <div class="slots-list" v-loading="loadingSlots">
              <div 
                v-for="(slot, idx) in currentRoomSlots" 
                :key="idx"
                class="slot-detail-item"
                :class="slot.type"
              >
                <div class="slot-detail-header">
                  <span class="slot-time">{{ slot.startTime }} - {{ slot.endTime }}</span>
                  <el-tag :type="slot.type === 'available' ? 'success' : 'danger'" size="small">
                    {{ slot.type === 'available' ? '空闲' : '占用' }}
                  </el-tag>
                </div>
                <div v-if="slot.type === 'occupied' && slot.booking" class="slot-booking-info">
                  <div class="booking-title">{{ slot.booking.title }}</div>
                  <div class="booking-organizer">预约人：{{ slot.booking.organizer }}</div>
                </div>
                <div v-if="slot.type === 'available'" class="slot-action">
                  <el-button type="primary" size="small" @click="bookSlot(slot)">
                    预约此时间段
                  </el-button>
                </div>
              </div>
              
              <div v-if="currentRoomSlots.length === 0" class="no-slots-detail">
                <el-empty description="该日期暂无时间段数据" />
              </div>
            </div>
          </div>
        </el-card>

        <el-card v-else class="no-room-selected">
          <el-empty description="点击左侧会议室查看时间段详情" />
        </el-card>
      </el-col>
    </el-row>

    <el-dialog
      v-model="createDialogVisible"
      title="新建预约"
      width="600px"
      :close-on-click-modal="false"
    >
      <el-form
        ref="bookingFormRef"
        :model="bookingForm"
        :rules="bookingRules"
        label-width="100px"
      >
        <el-form-item label="会议主题" prop="title">
          <el-input v-model="bookingForm.title" placeholder="请输入会议主题" />
        </el-form-item>

        <el-form-item label="预约人" prop="organizer">
          <el-input v-model="bookingForm.organizer" placeholder="请输入预约人姓名" />
        </el-form-item>

        <el-form-item label="会议室" prop="roomId">
          <el-select v-model="bookingForm.roomId" placeholder="请选择会议室" style="width: 100%">
            <el-option
              v-for="room in rooms"
              :key="room.id"
              :label="`${room.name} (${room.capacity}人)`"
              :value="room.id"
            />
          </el-select>
          <div v-if="selectedRoomForForm" class="room-info-tip">
            <el-tag size="small" type="info">容量: {{ selectedRoomForForm.capacity }}人</el-tag>
            <el-tag size="small" type="info" class="ml-8">位置: {{ selectedRoomForForm.location }}</el-tag>
          </div>
        </el-form-item>

        <el-form-item label="参会人数" prop="attendees">
          <el-input-number 
            v-model="bookingForm.attendees" 
            :min="1" 
            :max="selectedRoomForForm?.capacity || 100"
            style="width: 100%"
          />
          <div v-if="selectedRoomForForm && bookingForm.attendees > selectedRoomForForm.capacity" class="capacity-warning">
            <el-icon><Warning /></el-icon>
            参会人数超过会议室容量
          </div>
        </el-form-item>

        <el-form-item label="开始时间" prop="startTime">
          <el-date-picker
            v-model="bookingForm.startTime"
            type="datetime"
            placeholder="选择开始时间"
            format="YYYY-MM-DD HH:mm"
            value-format="YYYY-MM-DD HH:mm"
            :disabled-date="disabledDate"
            :disabled-hours="disabledHours"
            :disabled-minutes="disabledMinutes"
            style="width: 100%"
          />
        </el-form-item>

        <el-form-item label="结束时间" prop="endTime">
          <el-date-picker
            v-model="bookingForm.endTime"
            type="datetime"
            placeholder="选择结束时间"
            format="YYYY-MM-DD HH:mm"
            value-format="YYYY-MM-DD HH:mm"
            :disabled-date="disabledDate"
            :disabled-hours="disabledHours"
            :disabled-minutes="disabledMinutes"
            style="width: 100%"
          />
        </el-form-item>

        <el-form-item label="会议描述">
          <el-input
            v-model="bookingForm.description"
            type="textarea"
            :rows="3"
            placeholder="请输入会议描述（可选）"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="createDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitBooking">
          提交预约
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="detailDialogVisible"
      title="会议室详情"
      width="500px"
    >
      <div v-if="detailRoom" class="room-detail-dialog">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="会议室名称">{{ detailRoom.name }}</el-descriptions-item>
          <el-descriptions-item label="位置">{{ detailRoom.location }}</el-descriptions-item>
          <el-descriptions-item label="容量">{{ detailRoom.capacity }} 人</el-descriptions-item>
          <el-descriptions-item label="描述">{{ detailRoom.description }}</el-descriptions-item>
          <el-descriptions-item label="设备">
            <el-tag v-for="(equip, idx) in detailRoom.equipment" :key="idx" class="mr-8 mb-8">
              {{ equip }}
            </el-tag>
          </el-descriptions-item>
        </el-descriptions>
      </div>
      <template #footer>
        <el-button @click="detailDialogVisible = false">关闭</el-button>
        <el-button type="primary" @click="quickBooking(detailRoom); detailDialogVisible = false">
          立即预约
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { roomApi, bookingApi } from '../api'
import { 
  Plus, 
  Location, 
  Calendar, 
  View, 
  Warning 
} from '@element-plus/icons-vue'
import dayjs from 'dayjs'

const loading = ref(false)
const loadingSlots = ref(false)
const createDialogVisible = ref(false)
const detailDialogVisible = ref(false)
const submitting = ref(false)

const rooms = ref([])
const selectedRoom = ref(null)
const detailRoom = ref(null)
const selectedDate = ref(dayjs().format('YYYY-MM-DD'))
const roomSlots = ref({})
const currentRoomSlots = ref([])

const bookingFormRef = ref(null)
const bookingForm = ref({
  title: '',
  organizer: '',
  roomId: '',
  attendees: 1,
  startTime: null,
  endTime: null,
  description: ''
})

const bookingRules = {
  title: [{ required: true, message: '请输入会议主题', trigger: 'blur' }],
  organizer: [{ required: true, message: '请输入预约人姓名', trigger: 'blur' }],
  roomId: [{ required: true, message: '请选择会议室', trigger: 'change' }],
  attendees: [{ required: true, message: '请输入参会人数', trigger: 'blur' }],
  startTime: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  endTime: [{ required: true, message: '请选择结束时间', trigger: 'change' }]
}

const selectedRoomForForm = computed(() => {
  return rooms.value.find(r => r.id === bookingForm.value.roomId)
})

const loadRooms = async () => {
  loading.value = true
  try {
    const response = await roomApi.getAll()
    if (response.data.success) {
      rooms.value = response.data.data
      if (rooms.value.length > 0 && !selectedRoom.value) {
        selectRoom(rooms.value[0])
      }
    }
  } catch (error) {
    console.error('加载会议室列表失败:', error)
    ElMessage.error('加载会议室列表失败')
  } finally {
    loading.value = false
  }
}

const loadRoomSlots = async () => {
  if (!rooms.value.length) return
  
  loadingSlots.value = true
  try {
    for (const room of rooms.value) {
      const response = await roomApi.getAvailableSlots(room.id, selectedDate.value)
      if (response.data.success) {
        roomSlots.value[room.id] = response.data.data
      }
    }
    
    if (selectedRoom.value) {
      currentRoomSlots.value = roomSlots.value[selectedRoom.value.id]?.slots || []
    }
  } catch (error) {
    console.error('加载时间段失败:', error)
  } finally {
    loadingSlots.value = false
  }
}

const selectRoom = (room) => {
  selectedRoom.value = room
  currentRoomSlots.value = roomSlots.value[room.id]?.slots || []
}

const viewRoomDetails = (room) => {
  detailRoom.value = room
  detailDialogVisible.value = true
}

const quickBooking = (room) => {
  resetBookingForm()
  bookingForm.value.roomId = room.id
  createDialogVisible.value = true
}

const bookSlot = (slot) => {
  resetBookingForm()
  bookingForm.value.roomId = selectedRoom.value.id
  
  const [startHour, startMin] = slot.startTime.split(':').map(Number)
  const [endHour, endMin] = slot.endTime.split(':').map(Number)
  
  const date = dayjs(selectedDate.value)
  bookingForm.value.startTime = date.hour(startHour).minute(startMin).format('YYYY-MM-DD HH:mm')
  bookingForm.value.endTime = date.hour(endHour).minute(endMin).format('YYYY-MM-DD HH:mm')
  
  createDialogVisible.value = true
}

const showCreateDialog = () => {
  resetBookingForm()
  createDialogVisible.value = true
}

const resetBookingForm = () => {
  bookingForm.value = {
    title: '',
    organizer: '',
    roomId: '',
    attendees: 1,
    startTime: null,
    endTime: null,
    description: ''
  }
  bookingFormRef.value?.resetFields()
}

const disabledDate = (time) => {
  return time.getTime() < Date.now() - 8.64e7
}

const disabledHours = () => {
  const hours = []
  for (let i = 0; i < 24; i++) {
    if (i < 9 || i >= 18) {
      hours.push(i)
    }
  }
  return hours
}

const disabledMinutes = (hour) => {
  return hour === 18 ? [0, 30].filter(m => m > 0) : []
}

const getRoomCapacityTagType = (capacity) => {
  if (capacity >= 30) return 'danger'
  if (capacity >= 15) return 'warning'
  return 'success'
}

const submitBooking = async () => {
  const valid = await bookingFormRef.value?.validate().catch(() => false)
  if (!valid) return
  
  const start = dayjs(bookingForm.value.startTime)
  const end = dayjs(bookingForm.value.endTime)
  
  if (end.isBefore(start)) {
    ElMessage.error('结束时间不能早于开始时间')
    return
  }
  
  if (end.diff(start, 'minute') < 30) {
    ElMessage.error('会议时长至少需要30分钟')
    return
  }
  
  const room = rooms.value.find(r => r.id === bookingForm.value.roomId)
  if (room && bookingForm.value.attendees > room.capacity) {
    ElMessage.error(`参会人数超过会议室容量（最大 ${room.capacity} 人）`)
    return
  }
  
  submitting.value = true
  try {
    const response = await bookingApi.create(bookingForm.value)
    if (response.data.success) {
      ElMessage.success('预约创建成功')
      createDialogVisible.value = false
      resetBookingForm()
      loadRoomSlots()
    }
  } catch (error) {
    console.error('创建预约失败:', error)
    const errMsg = error.response?.data?.error || '创建预约失败，请稍后重试'
    ElMessage.error(errMsg)
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadRooms().then(() => {
    loadRoomSlots()
  })
})
</script>

<style scoped>
.room-card {
  margin-bottom: 20px;
  cursor: pointer;
  transition: all 0.3s;
}

.room-card:hover {
  transform: translateY(-4px);
}

.room-card--selected {
  border: 2px solid #409eff;
}

.room-card--selected :deep(.el-card__body) {
  background-color: #ecf5ff;
}

.room-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.room-name {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.room-location {
  display: flex;
  align-items: center;
  font-size: 13px;
  color: #909399;
  margin-bottom: 8px;
}

.room-location .el-icon {
  margin-right: 4px;
}

.room-description {
  font-size: 13px;
  color: #606266;
  margin-bottom: 12px;
  line-height: 1.5;
}

.room-equipment {
  margin-bottom: 12px;
  min-height: 24px;
}

.room-equipment .el-tag {
  margin-right: 4px;
  margin-bottom: 4px;
}

.room-slots-preview {
  border-top: 1px solid #ebeef5;
  padding-top: 12px;
  margin-bottom: 12px;
}

.slots-title {
  font-size: 12px;
  color: #909399;
  margin-bottom: 8px;
}

.slots-container {
  max-height: 120px;
  overflow: hidden;
}

.slot-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 8px;
  border-radius: 4px;
  margin-bottom: 4px;
  font-size: 12px;
}

.slot-item.available {
  background-color: #f0f9eb;
}

.slot-item.occupied {
  background-color: #fef0f0;
}

.slot-time {
  color: #606266;
}

.more-slots {
  font-size: 12px;
  color: #909399;
  text-align: center;
  padding: 4px;
}

.room-actions {
  display: flex;
  gap: 8px;
}

.room-detail-info {
  background-color: #f5f7fa;
  padding: 12px;
  border-radius: 8px;
}

.detail-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.detail-item:last-child {
  margin-bottom: 0;
}

.detail-label {
  color: #909399;
  font-size: 13px;
}

.detail-value {
  color: #303133;
  font-weight: 500;
}

.slots-header {
  margin-bottom: 12px;
}

.slot-detail-item {
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 8px;
  border: 1px solid #ebeef5;
}

.slot-detail-item.available {
  background-color: #f0f9eb;
  border-color: #e1f3d8;
}

.slot-detail-item.occupied {
  background-color: #fef0f0;
  border-color: #fde2e2;
}

.slot-detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.slot-booking-info {
  padding: 8px;
  background-color: rgba(0, 0, 0, 0.03);
  border-radius: 4px;
  font-size: 13px;
}

.booking-title {
  font-weight: 500;
  color: #303133;
  margin-bottom: 4px;
}

.booking-organizer {
  color: #909399;
}

.slot-action {
  margin-top: 8px;
  text-align: right;
}

.no-room-selected {
  margin-top: 0;
}

.no-slots-detail {
  padding: 20px;
}

.room-info-tip {
  margin-top: 8px;
}

.room-info-tip .ml-8 {
  margin-left: 8px;
}

.capacity-warning {
  color: #f56c6c;
  font-size: 12px;
  margin-top: 4px;
  display: flex;
  align-items: center;
}

.capacity-warning .el-icon {
  margin-right: 4px;
}

.filter-group {
  display: flex;
  gap: 12px;
}

.mb-8 {
  margin-bottom: 8px;
}
</style>
