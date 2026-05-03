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

    <el-row :gutter="24" class="mb-24">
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
                    <el-tag :type="getRoomCapacityTagType(room.capacity)" class="capacity-tag">
                      {{ room.capacity }}人
                    </el-tag>
                  </div>
                  
                  <div class="room-location-row">
                    <el-icon class="location-icon"><Location /></el-icon>
                    <span class="room-location">{{ room.location }}</span>
                  </div>
                  
                  <div class="room-description">{{ room.description }}</div>
                  
                  <div class="room-equipment">
                    <el-tag 
                      v-for="(equip, idx) in room.equipment" 
                      :key="idx"
                      size="small"
                      type="info"
                      effect="plain"
                      class="equipment-tag"
                    >
                      {{ equip }}
                    </el-tag>
                  </div>
                  
                  <div class="room-slots-preview" v-if="roomSlots[room.id]?.slots?.length">
                    <div class="slots-title">
                      <el-icon><Clock /></el-icon>
                      今日时间段 ({{ selectedDate }})
                    </div>
                    <div class="slots-container">
                      <div 
                        v-for="(slot, idx) in roomSlots[room.id].slots.slice(0, 3)" 
                        :key="idx"
                        class="slot-item"
                        :class="slot.type"
                      >
                        <span class="slot-time">{{ slot.startTime }} - {{ slot.endTime }}</span>
                        <el-tag :type="slot.type === 'available' ? 'success' : 'danger'" size="small" effect="plain">
                          {{ slot.type === 'available' ? '空闲' : '占用' }}
                        </el-tag>
                      </div>
                      <div v-if="roomSlots[room.id].slots.length > 3" class="more-slots">
                        还有 {{ roomSlots[room.id].slots.length - 3 }} 个时间段...
                      </div>
                    </div>
                  </div>

                  <div class="room-actions">
                    <el-button type="primary" size="default" @click.stop="quickBooking(room)">
                      <el-icon><Calendar /></el-icon>
                      立即预约
                    </el-button>
                    <el-button size="default" @click.stop="viewRoomDetails(room)">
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
        <el-card v-if="selectedRoom" class="side-card">
          <template #header>
            <div class="side-header">
              <span class="side-title">{{ selectedRoom.name }}</span>
              <el-tag :type="getRoomCapacityTagType(selectedRoom.capacity)">
                {{ selectedRoom.capacity }}人
              </el-tag>
            </div>
          </template>
          
          <div class="room-detail-info mb-24">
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
              <span class="slots-header-title">时间段详情</span>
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
                  <el-tag :type="slot.type === 'available' ? 'success' : 'danger'" size="small" effect="plain">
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
                <el-empty description="该日期暂无时间段数据" :image-size="60" />
              </div>
            </div>
          </div>
        </el-card>

        <el-card v-else class="side-card no-room-selected">
          <el-empty description="点击左侧会议室查看时间段详情" :image-size="80" />
        </el-card>
      </el-col>
    </el-row>

    <el-dialog
      v-model="createDialogVisible"
      title="新建预约"
      width="680px"
      :close-on-click-modal="false"
      class="booking-dialog"
    >
      <el-form
        ref="bookingFormRef"
        :model="bookingForm"
        :rules="bookingRules"
        label-width="110px"
        label-position="left"
        class="booking-form"
      >
        <el-row :gutter="24">
          <el-col :span="12">
            <el-form-item label="会议主题" prop="title" class="form-item">
              <el-input 
                v-model="bookingForm.title" 
                placeholder="请输入会议主题" 
                size="large"
              />
            </el-form-item>
          </el-col>
          
          <el-col :span="12">
            <el-form-item label="预约人" prop="organizer" class="form-item">
              <el-input 
                v-model="bookingForm.organizer" 
                placeholder="请输入预约人姓名" 
                size="large"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="24">
          <el-col :span="12">
            <el-form-item label="会议室" prop="roomId" class="form-item">
              <el-select 
                v-model="bookingForm.roomId" 
                placeholder="请选择会议室" 
                size="large"
                style="width: 100%"
              >
                <el-option
                  v-for="room in rooms"
                  :key="room.id"
                  :label="`${room.name} (${room.capacity}人)`"
                  :value="room.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
          
          <el-col :span="12">
            <el-form-item label="参会人数" prop="attendees" class="form-item">
              <el-input 
                v-model.number="bookingForm.attendees" 
                type="number"
                placeholder="请输入参会人数" 
                size="large"
                :min="1"
              />
              <div v-if="selectedRoomForForm" class="room-capacity-hint">
                <el-tag size="small" type="info" effect="plain">
                  该会议室容量: {{ selectedRoomForForm.capacity }}人
                </el-tag>
              </div>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="24">
          <el-col :span="12">
            <el-form-item label="开始时间" prop="startTime" class="form-item">
              <el-date-picker
                v-model="bookingForm.startTime"
                type="datetime"
                placeholder="选择开始时间"
                format="YYYY-MM-DD HH:mm"
                value-format="YYYY-MM-DD HH:mm"
                :disabled-date="disabledDate"
                :disabled-hours="disabledHours"
                :disabled-minutes="disabledMinutes"
                size="large"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          
          <el-col :span="12">
            <el-form-item label="结束时间" prop="endTime" class="form-item">
              <el-date-picker
                v-model="bookingForm.endTime"
                type="datetime"
                placeholder="选择结束时间"
                format="YYYY-MM-DD HH:mm"
                value-format="YYYY-MM-DD HH:mm"
                :disabled-date="disabledDate"
                :disabled-hours="disabledHours"
                :disabled-minutes="disabledMinutes"
                size="large"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="设备需求" class="form-item">
          <div class="equipment-selection">
            <el-checkbox-group v-model="bookingForm.equipmentNeeds">
              <el-checkbox 
                v-for="equip in availableEquipmentForRoom" 
                :key="equip"
                :label="equip"
                :disabled="!selectedRoomForForm?.equipment?.includes(equip)"
              >
                <div class="checkbox-content">
                  <span>{{ equip }}</span>
                  <el-tag 
                    v-if="!selectedRoomForForm?.equipment?.includes(equip)" 
                    size="small" 
                    type="info"
                    effect="plain"
                    style="margin-left: 8px"
                  >
                    该会议室无此设备
                  </el-tag>
                </div>
              </el-checkbox>
            </el-checkbox-group>
            <div v-if="!bookingForm.roomId" class="equipment-hint">
              <el-text type="info">请先选择会议室以查看可用设备</el-text>
            </div>
          </div>
        </el-form-item>

        <el-form-item label="会议描述" class="form-item">
          <el-input
            v-model="bookingForm.description"
            type="textarea"
            :rows="3"
            placeholder="请输入会议描述（可选）"
            size="large"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button size="large" @click="createDialogVisible = false">取消</el-button>
        <el-button type="primary" size="large" :loading="submitting" @click="submitBooking">
          提交预约
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="detailDialogVisible"
      title="会议室详情"
      width="560px"
    >
      <div v-if="detailRoom" class="room-detail-dialog">
        <el-descriptions :column="1" border size="large">
          <el-descriptions-item label="会议室名称">
            <span class="detail-room-name">{{ detailRoom.name }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="位置">{{ detailRoom.location }}</el-descriptions-item>
          <el-descriptions-item label="容量">
            <el-tag :type="getRoomCapacityTagType(detailRoom.capacity)" size="large">
              {{ detailRoom.capacity }} 人
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="描述">{{ detailRoom.description }}</el-descriptions-item>
          <el-descriptions-item label="设备">
            <div class="equipment-list">
              <el-tag 
                v-for="(equip, idx) in detailRoom.equipment" 
                :key="idx" 
                size="large"
                class="mr-12 mb-12"
              >
                {{ equip }}
              </el-tag>
            </div>
          </el-descriptions-item>
        </el-descriptions>
      </div>
      <template #footer>
        <el-button size="large" @click="detailDialogVisible = false">关闭</el-button>
        <el-button type="primary" size="large" @click="quickBooking(detailRoom); detailDialogVisible = false">
          立即预约
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { roomApi, bookingApi } from '../api'
import { 
  Plus, 
  Location, 
  Calendar, 
  View, 
  Clock 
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
  description: '',
  equipmentNeeds: []
})

const allEquipmentOptions = computed(() => {
  const equipment = new Set([
    '投影仪',
    '白板',
    '视频会议系统',
    '电话会议系统',
    '音响系统',
    '麦克风',
    '电视',
    '电子白板',
    '翻译设备'
  ])
  rooms.value.forEach(room => {
    room.equipment?.forEach(e => equipment.add(e))
  })
  return Array.from(equipment)
})

const availableEquipmentForRoom = computed(() => {
  return allEquipmentOptions.value
})

const validateAttendees = (rule, value, callback) => {
  if (!value || value < 1) {
    callback(new Error('参会人数至少为1人'))
  } else if (selectedRoomForForm.value && value > selectedRoomForForm.value.capacity) {
    callback(new Error(`参会人数超过会议室容量（最大 ${selectedRoomForForm.value.capacity} 人）`))
  } else {
    callback()
  }
}

const validateEndTime = (rule, value, callback) => {
  if (!value) {
    callback(new Error('请选择结束时间'))
  } else if (bookingForm.value.startTime) {
    const start = dayjs(bookingForm.value.startTime)
    const end = dayjs(value)
    if (end.isBefore(start)) {
      callback(new Error('结束时间不能早于开始时间'))
    } else if (end.diff(start, 'minute') < 30) {
      callback(new Error('会议时长至少需要30分钟'))
    } else {
      callback()
    }
  } else {
    callback()
  }
}

const bookingRules = {
  title: [{ required: true, message: '请输入会议主题', trigger: 'blur' }],
  organizer: [{ required: true, message: '请输入预约人姓名', trigger: 'blur' }],
  roomId: [{ required: true, message: '请选择会议室', trigger: 'change' }],
  attendees: [
    { required: true, message: '请输入参会人数', trigger: 'blur' },
    { validator: validateAttendees, trigger: 'blur' }
  ],
  startTime: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  endTime: [
    { required: true, message: '请选择结束时间', trigger: 'change' },
    { validator: validateEndTime, trigger: 'change' }
  ]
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
    description: '',
    equipmentNeeds: []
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
.page-header {
  margin-bottom: 24px;
}

.flex-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.room-list {
  padding: 8px 0;
}

.room-card {
  margin-bottom: 24px;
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
  margin-bottom: 12px;
}

.room-name {
  font-size: 18px;
  font-weight: 700;
  color: #303133;
}

.capacity-tag {
  font-size: 14px;
  padding: 4px 12px;
}

.room-location-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.location-icon {
  font-size: 16px;
  color: #909399;
  margin-right: 6px;
}

.room-location {
  font-size: 14px;
  color: #606266;
}

.room-description {
  font-size: 14px;
  color: #606266;
  margin-bottom: 16px;
  line-height: 1.6;
}

.room-equipment {
  margin-bottom: 16px;
  min-height: 28px;
}

.equipment-tag {
  margin-right: 6px;
  margin-bottom: 6px;
}

.room-slots-preview {
  border-top: 1px solid #ebeef5;
  padding-top: 16px;
  margin-bottom: 16px;
}

.slots-title {
  font-size: 14px;
  font-weight: 600;
  color: #606266;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
}

.slots-title .el-icon {
  margin-right: 6px;
}

.slots-container {
  max-height: 150px;
  overflow: hidden;
}

.slot-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  border-radius: 6px;
  margin-bottom: 8px;
  font-size: 13px;
}

.slot-item.available {
  background-color: #f0f9eb;
  border: 1px solid #e1f3d8;
}

.slot-item.occupied {
  background-color: #fef0f0;
  border: 1px solid #fde2e2;
}

.slot-time {
  color: #303133;
  font-weight: 500;
}

.more-slots {
  font-size: 13px;
  color: #909399;
  text-align: center;
  padding: 8px;
}

.room-actions {
  display: flex;
  gap: 12px;
}

.side-card {
  position: sticky;
  top: 24px;
}

.side-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.side-title {
  font-size: 16px;
  font-weight: 600;
}

.room-detail-info {
  background-color: #f5f7fa;
  padding: 16px;
  border-radius: 8px;
}

.detail-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 12px;
}

.detail-item:last-child {
  margin-bottom: 0;
}

.detail-label {
  color: #909399;
  font-size: 14px;
}

.detail-value {
  color: #303133;
  font-weight: 500;
  font-size: 14px;
}

.slots-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.slots-header-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
}

.slots-list {
  max-height: 500px;
  overflow-y: auto;
}

.slot-detail-item {
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 12px;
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
  margin-bottom: 12px;
}

.slot-booking-info {
  padding: 12px;
  background-color: rgba(255, 255, 255, 0.8);
  border-radius: 6px;
  font-size: 14px;
}

.booking-title {
  font-weight: 600;
  color: #303133;
  margin-bottom: 6px;
}

.booking-organizer {
  color: #909399;
  font-size: 13px;
}

.slot-action {
  margin-top: 12px;
  text-align: right;
}

.no-room-selected {
  margin-top: 0;
}

.no-slots-detail {
  padding: 24px;
}

.booking-form {
  padding: 16px 8px;
}

.form-item {
  margin-bottom: 22px;
}

.form-item :deep(.el-form-item__label) {
  font-size: 15px;
  font-weight: 500;
  color: #303133;
}

.room-capacity-hint {
  margin-top: 8px;
}

.room-detail-dialog {
  padding: 16px 0;
}

.detail-room-name {
  font-size: 18px;
  font-weight: 700;
  color: #303133;
}

.equipment-list {
  display: flex;
  flex-wrap: wrap;
}

.mb-24 {
  margin-bottom: 24px;
}

.mr-12 {
  margin-right: 12px;
}

.mb-12 {
  margin-bottom: 12px;
}

.filter-group {
  display: flex;
  gap: 16px;
}

.equipment-selection {
  width: 100%;
}

.equipment-selection :deep(.el-checkbox-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.equipment-selection :deep(.el-checkbox) {
  margin-right: 0;
  margin-bottom: 8px;
}

.checkbox-content {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  border-radius: 4px;
  border: 1px solid #dcdfe6;
  min-width: 120px;
  justify-content: center;
}

:deep(.el-checkbox.is-checked) .checkbox-content {
  border-color: #409eff;
  background-color: #ecf5ff;
}

:deep(.el-checkbox.is-disabled) .checkbox-content {
  background-color: #f5f7fa;
  opacity: 0.6;
}

.equipment-hint {
  margin-top: 8px;
}
</style>
