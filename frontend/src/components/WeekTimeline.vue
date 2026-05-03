<template>
  <div class="week-timeline">
    <div class="timeline-header">
      <div class="timeline-navigation">
        <el-button 
          type="primary" 
          :icon="ArrowLeft" 
          circle 
          size="small"
          @click="prevWeek"
        />
        <span class="week-label">{{ weekLabel }}</span>
        <el-button 
          type="primary" 
          :icon="ArrowRight" 
          circle 
          size="small"
          @click="nextWeek"
        />
        <el-button 
          size="small" 
          style="margin-left: 12px"
          @click="goToToday"
        >
          回到本周
        </el-button>
      </div>
      <div class="timeline-legend">
        <div class="legend-item">
          <span class="legend-color available"></span>
          <span class="legend-text">空闲</span>
        </div>
        <div class="legend-item">
          <span class="legend-color occupied"></span>
          <span class="legend-text">已占用</span>
        </div>
        <div class="legend-item">
          <span class="legend-color today"></span>
          <span class="legend-text">今天</span>
        </div>
      </div>
    </div>

    <div class="timeline-container" v-loading="loading">
      <div class="timeline-grid">
        <div class="timeline-row timeline-header-row">
          <div class="timeline-cell room-header">
            <span class="header-text">会议室</span>
          </div>
          <div 
            v-for="day in weekDays" 
            :key="day.date"
            class="timeline-cell day-header"
            :class="{ 'is-today': day.isToday }"
          >
            <div class="day-name">{{ getShortDayName(day.dayOfWeek) }}</div>
            <div class="day-date">{{ getDayNumber(day.date) }}</div>
            <div class="day-full">{{ day.date }}</div>
          </div>
        </div>

        <div 
          v-for="roomData in timelineData" 
          :key="roomData.room.id"
          class="timeline-row"
        >
          <div class="timeline-cell room-info">
            <div class="room-name">{{ roomData.room.name }}</div>
            <div class="room-meta">
              <el-tag size="small" type="info">
                {{ roomData.room.capacity }}人
              </el-tag>
              <span class="room-location">{{ roomData.room.location }}</span>
            </div>
            <div class="room-equipment" v-if="roomData.room.equipment?.length">
              <el-tag 
                v-for="(equip, idx) in roomData.room.equipment.slice(0, 3)" 
                :key="idx"
                size="small"
                effect="plain"
              >
                {{ equip }}
              </el-tag>
              <span v-if="roomData.room.equipment.length > 3" class="more-equip">
                +{{ roomData.room.equipment.length - 3 }}
              </span>
            </div>
          </div>

          <div 
            v-for="day in weekDays" 
            :key="`${roomData.room.id}-${day.date}`"
            class="timeline-cell day-cells"
            :class="{ 'is-today': day.isToday }"
          >
            <div 
              v-for="slot in getDaySlots(roomData, day.date)" 
              :key="slot.id || slot.startTime"
              class="time-slot"
              :class="slot.type"
              :style="getSlotStyle(slot)"
              @click="handleSlotClick(roomData.room, day.date, slot)"
            >
              <template v-if="slot.type === 'occupied'">
                <div class="booking-title" :title="slot.booking?.title">
                  {{ slot.booking?.title?.length > 10 ? slot.booking.title.substring(0, 10) + '...' : slot.booking?.title }}
                </div>
                <div class="booking-time">
                  {{ formatTime(slot.startTime) }} - {{ formatTime(slot.endTime) }}
                </div>
                <div class="booking-organizer" v-if="slot.height >= 50">
                  {{ slot.booking?.organizer }}
                </div>
              </template>
              <template v-else-if="slot.type === 'available' && slot.height >= 30">
                <el-icon class="add-icon"><Plus /></el-icon>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>

    <el-dialog
      v-model="bookingDetailVisible"
      title="预约详情"
      width="600px"
    >
      <div v-if="selectedBooking" class="booking-detail-content">
        <el-descriptions :column="2" border size="large">
          <el-descriptions-item label="会议主题">
            {{ selectedBooking.title }}
          </el-descriptions-item>
          <el-descriptions-item label="预约人">
            {{ selectedBooking.organizer }}
          </el-descriptions-item>
          <el-descriptions-item label="会议室">
            <el-tag type="primary">{{ selectedRoom?.name }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="参会人数">
            {{ selectedBooking.attendees }} 人
            <span v-if="selectedRoom" class="capacity-hint">
              (容量: {{ selectedRoom.capacity }}人)
            </span>
          </el-descriptions-item>
          <el-descriptions-item label="开始时间">
            {{ formatDateTime(selectedBooking.startTime) }}
          </el-descriptions-item>
          <el-descriptions-item label="结束时间">
            {{ formatDateTime(selectedBooking.endTime) }}
          </el-descriptions-item>
          <el-descriptions-item label="会议时长">
            {{ getDuration(selectedBooking.startTime, selectedBooking.endTime) }}
          </el-descriptions-item>
          <el-descriptions-item label="设备需求" v-if="selectedBooking.equipmentNeeds?.length">
            <div class="equipment-tags">
              <el-tag 
                v-for="(equip, idx) in selectedBooking.equipmentNeeds" 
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
        </el-descriptions>
      </div>
      <template #footer>
        <el-button @click="bookingDetailVisible = false">关闭</el-button>
        <el-button 
          v-if="canModifyBooking(selectedBooking)"
          type="primary" 
          @click="$emit('edit-booking', selectedBooking)"
        >
          修改预约
        </el-button>
        <el-button 
          v-if="canCancelBooking(selectedBooking)"
          type="danger" 
          @click="handleCancelBooking"
        >
          取消预约
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="quickBookingVisible"
      title="快速预约"
      width="580px"
    >
      <el-form
        ref="quickFormRef"
        :model="quickForm"
        :rules="quickRules"
        label-width="100px"
      >
        <el-form-item label="会议主题" prop="title">
          <el-input v-model="quickForm.title" placeholder="请输入会议主题" />
        </el-form-item>
        <el-form-item label="预约人" prop="organizer">
          <el-input v-model="quickForm.organizer" placeholder="请输入预约人姓名" />
        </el-form-item>
        <el-form-item label="会议室">
          <el-select v-model="quickForm.roomId" style="width: 100%" disabled>
            <el-option :label="selectedRoom?.name" :value="selectedRoom?.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="参会人数" prop="attendees">
          <el-input-number 
            v-model="quickForm.attendees" 
            :min="1" 
            :max="selectedRoom?.capacity || 100"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="开始时间">
          <el-date-picker
            v-model="quickForm.startTime"
            type="datetime"
            format="YYYY-MM-DD HH:mm"
            value-format="YYYY-MM-DD HH:mm"
            disabled
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="结束时间">
          <el-date-picker
            v-model="quickForm.endTime"
            type="datetime"
            format="YYYY-MM-DD HH:mm"
            value-format="YYYY-MM-DD HH:mm"
            disabled
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="设备需求">
          <el-checkbox-group v-model="quickForm.equipmentNeeds">
            <el-checkbox 
              v-for="equip in availableEquipment" 
              :key="equip"
              :label="equip"
              :disabled="!selectedRoom?.equipment?.includes(equip)"
            >
              {{ equip }}
              <el-tag 
                v-if="!selectedRoom?.equipment?.includes(equip)" 
                size="small" 
                type="info"
                effect="plain"
                style="margin-left: 4px"
              >
                该会议室无此设备
              </el-tag>
            </el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="quickBookingVisible = false">取消</el-button>
        <el-button 
          type="primary" 
          :loading="submitting"
          @click="submitQuickBooking"
        >
          确认预约
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { 
  ArrowLeft, 
  ArrowRight, 
  Plus 
} from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore'
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter'
import weekday from 'dayjs/plugin/weekday'
import localeData from 'dayjs/plugin/localeData'
import 'dayjs/locale/zh-cn'
import { bookingApi } from '../api'

dayjs.extend(isSameOrBefore)
dayjs.extend(isSameOrAfter)
dayjs.extend(weekday)
dayjs.extend(localeData)
dayjs.locale('zh-cn')

const emit = defineEmits(['booking-updated', 'edit-booking'])

const props = defineProps({
  weekStart: {
    type: String,
    default: null
  }
})

const loading = ref(false)
const currentWeekStart = ref(props.weekStart ? dayjs(props.weekStart) : dayjs().startOf('week'))
const weekDays = ref([])
const timelineData = ref([])

const bookingDetailVisible = ref(false)
const selectedBooking = ref(null)
const selectedRoom = ref(null)

const quickBookingVisible = ref(false)
const quickFormRef = ref(null)
const submitting = ref(false)
const quickForm = ref({
  title: '',
  organizer: '',
  roomId: '',
  attendees: 1,
  startTime: null,
  endTime: null,
  equipmentNeeds: []
})

const availableEquipment = computed(() => {
  const equipment = new Set()
  timelineData.value.forEach(r => {
    r.room.equipment?.forEach(e => equipment.add(e))
  })
  return Array.from(equipment)
})

const weekLabel = computed(() => {
  if (!weekDays.value || weekDays.value.length === 0) return ''
  const first = weekDays.value[0]
  const last = weekDays.value[weekDays.value.length - 1]
  return `${first.date} 至 ${last.date}`
})

const quickRules = {
  title: [{ required: true, message: '请输入会议主题', trigger: 'blur' }],
  organizer: [{ required: true, message: '请输入预约人姓名', trigger: 'blur' }],
  attendees: [
    { required: true, message: '请输入参会人数', trigger: 'blur' },
    { 
      validator: (rule, value, callback) => {
        if (value > (selectedRoom.value?.capacity || 100)) {
          callback(new Error(`参会人数不能超过会议室容量(${selectedRoom.value?.capacity}人)`))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ]
}

const loadTimelineData = async () => {
  loading.value = true
  try {
    const response = await bookingApi.getWeekTimeline(currentWeekStart.value.format('YYYY-MM-DD'))
    if (response.data.success) {
      const data = response.data.data
      weekDays.value = data.weekDays
      timelineData.value = data.rooms
    }
  } catch (error) {
    console.error('加载周时间轴失败:', error)
    ElMessage.error('加载时间轴数据失败')
  } finally {
    loading.value = false
  }
}

const prevWeek = () => {
  currentWeekStart.value = currentWeekStart.value.subtract(1, 'week')
  loadTimelineData()
}

const nextWeek = () => {
  currentWeekStart.value = currentWeekStart.value.add(1, 'week')
  loadTimelineData()
}

const goToToday = () => {
  currentWeekStart.value = dayjs().startOf('week')
  loadTimelineData()
}

const getShortDayName = (dayOfWeek) => {
  const dayNames = ['日', '一', '二', '三', '四', '五', '六']
  return dayNames[dayOfWeek]
}

const getDayNumber = (date) => {
  return dayjs(date).format('D')
}

const getDaySlots = (roomData, date) => {
  const dayStart = dayjs(date).hour(9).minute(0).second(0)
  const dayEnd = dayjs(date).hour(18).minute(0).second(0)
  const totalMinutes = dayEnd.diff(dayStart, 'minute')
  
  const dayBookings = roomData.bookings.filter(b => {
    const bookingStart = dayjs(b.startTime)
    const bookingEnd = dayjs(b.endTime)
    const bookingDate = bookingStart.format('YYYY-MM-DD')
    return bookingDate === date
  })
  
  const slots = []
  
  const sortedBookings = dayBookings.sort((a, b) => 
    dayjs(a.startTime).valueOf() - dayjs(b.startTime).valueOf()
  )
  
  let currentTime = dayStart.clone()
  
  for (const booking of sortedBookings) {
    const bookingStart = dayjs(booking.startTime)
    const bookingEnd = dayjs(booking.endTime)
    
    if (bookingStart.isAfter(dayEnd)) break
    if (bookingEnd.isBefore(dayStart)) continue
    
    const actualStart = bookingStart.isBefore(dayStart) ? dayStart : bookingStart
    const actualEnd = bookingEnd.isAfter(dayEnd) ? dayEnd : bookingEnd
    
    if (currentTime.isBefore(actualStart)) {
      slots.push({
        type: 'available',
        startTime: currentTime.format('HH:mm'),
        endTime: actualStart.format('HH:mm'),
        startDateTime: currentTime.toISOString(),
        endDateTime: actualStart.toISOString(),
        startMinutesFrom9: currentTime.diff(dayStart, 'minute'),
        durationMinutes: actualStart.diff(currentTime, 'minute')
      })
    }
    
    slots.push({
      type: 'occupied',
      id: booking.id,
      startTime: actualStart.format('HH:mm'),
      endTime: actualEnd.format('HH:mm'),
      startDateTime: actualStart.toISOString(),
      endDateTime: actualEnd.toISOString(),
      startMinutesFrom9: actualStart.diff(dayStart, 'minute'),
      durationMinutes: actualEnd.diff(actualStart, 'minute'),
      booking: booking
    })
    
    currentTime = actualEnd.clone()
  }
  
  if (currentTime.isBefore(dayEnd)) {
    slots.push({
      type: 'available',
      startTime: currentTime.format('HH:mm'),
      endTime: dayEnd.format('HH:mm'),
      startDateTime: currentTime.toISOString(),
      endDateTime: dayEnd.toISOString(),
      startMinutesFrom9: currentTime.diff(dayStart, 'minute'),
      durationMinutes: dayEnd.diff(currentTime, 'minute')
    })
  }
  
  slots.forEach(slot => {
    const topPercent = (slot.startMinutesFrom9 / totalMinutes) * 100
    const heightPercent = (slot.durationMinutes / totalMinutes) * 100
    slot.top = topPercent
    slot.height = heightPercent
  })
  
  return slots
}

const getSlotStyle = (slot) => {
  return {
    top: `${slot.top}%`,
    height: `${slot.height}%`
  }
}

const handleSlotClick = (room, date, slot) => {
  const now = dayjs()
  const slotEndTime = dayjs(slot.endDateTime)
  
  if (slot.type === 'occupied' && slot.booking) {
    selectedRoom.value = room
    selectedBooking.value = slot.booking
    bookingDetailVisible.value = true
  } else if (slot.type === 'available') {
    if (slotEndTime.isBefore(now)) {
      ElMessage.warning('该时间段已过去，无法预约')
      return
    }
    if (slot.durationMinutes < 30) {
      ElMessage.warning('该时间段不足30分钟，无法预约')
      return
    }
    openQuickBooking(room, slot)
  }
}

const openQuickBooking = (room, slot) => {
  selectedRoom.value = room
  quickForm.value = {
    title: '',
    organizer: '',
    roomId: room.id,
    attendees: 1,
    startTime: dayjs(slot.startDateTime).format('YYYY-MM-DD HH:mm'),
    endTime: dayjs(slot.endDateTime).format('YYYY-MM-DD HH:mm'),
    equipmentNeeds: []
  }
  quickBookingVisible.value = true
}

const formatTime = (time) => {
  return dayjs(time, 'HH:mm').format('HH:mm')
}

const formatDateTime = (time) => {
  return dayjs(time).format('YYYY年MM月DD日 HH:mm')
}

const getDuration = (start, end) => {
  const minutes = dayjs(end).diff(dayjs(start), 'minute')
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours > 0) {
    return `${hours}小时${mins > 0 ? mins + '分钟' : ''}`
  }
  return `${mins}分钟`
}

const canModifyBooking = (booking) => {
  if (!booking || booking.status === 'cancelled') return false
  const now = dayjs()
  const endTime = dayjs(booking.endTime)
  return !now.isAfter(endTime)
}

const canCancelBooking = (booking) => {
  return canModifyBooking(booking)
}

const handleCancelBooking = async () => {
  try {
    await ElMessageBox.confirm(
      '确定要取消这个预约吗？取消后时间段将被释放。',
      '取消预约',
      { type: 'warning' }
    )
    
    const response = await bookingApi.cancel(selectedBooking.value.id)
    if (response.data.success) {
      ElMessage.success('预约已取消')
      bookingDetailVisible.value = false
      loadTimelineData()
      emit('booking-updated')
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('取消预约失败:', error)
      const errMsg = error.response?.data?.error || '取消预约失败'
      ElMessage.error(errMsg)
    }
  }
}

const submitQuickBooking = async () => {
  const valid = await quickFormRef.value?.validate().catch(() => false)
  if (!valid) return
  
  submitting.value = true
  try {
    const response = await bookingApi.create(quickForm.value)
    if (response.data.success) {
      ElMessage.success('预约创建成功')
      quickBookingVisible.value = false
      loadTimelineData()
      emit('booking-updated')
    }
  } catch (error) {
    console.error('创建预约失败:', error)
    const errMsg = error.response?.data?.error || '创建预约失败'
    ElMessage.error(errMsg)
  } finally {
    submitting.value = false
  }
}

watch(() => props.weekStart, (newVal) => {
  if (newVal) {
    currentWeekStart.value = dayjs(newVal)
    loadTimelineData()
  }
})

onMounted(() => {
  loadTimelineData()
})

defineExpose({
  refresh: loadTimelineData
})
</script>

<style scoped>
.week-timeline {
  background-color: #fff;
  border-radius: 8px;
  padding: 20px;
}

.timeline-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid #ebeef5;
}

.timeline-navigation {
  display: flex;
  align-items: center;
  gap: 12px;
}

.week-label {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  min-width: 240px;
  text-align: center;
}

.timeline-legend {
  display: flex;
  gap: 24px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.legend-color {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  display: inline-block;
}

.legend-color.available {
  background-color: #f0f9eb;
  border: 1px solid #e1f3d8;
}

.legend-color.occupied {
  background-color: #409eff;
}

.legend-color.today {
  background-color: #ecf5ff;
  border: 2px solid #409eff;
}

.legend-text {
  font-size: 13px;
  color: #606266;
}

.timeline-container {
  overflow-x: auto;
  padding-bottom: 8px;
}

.timeline-grid {
  display: grid;
  grid-template-columns: 200px repeat(7, 1fr);
  min-width: 900px;
}

.timeline-row {
  display: contents;
}

.timeline-cell {
  border-bottom: 1px solid #ebeef5;
  border-right: 1px solid #ebeef5;
}

.timeline-cell:first-child {
  border-left: 1px solid #ebeef5;
}

.timeline-header-row .timeline-cell {
  border-top: 1px solid #ebeef5;
  background-color: #f5f7fa;
}

.room-header {
  padding: 12px;
  text-align: center;
  font-weight: 600;
  color: #303133;
}

.day-header {
  padding: 12px 8px;
  text-align: center;
  position: relative;
}

.day-header.is-today {
  background-color: #ecf5ff !important;
}

.day-header.is-today::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background-color: #409eff;
}

.day-name {
  font-size: 13px;
  color: #909399;
  margin-bottom: 4px;
}

.day-date {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.day-full {
  font-size: 11px;
  color: #c0c4cc;
  margin-top: 2px;
}

.room-info {
  padding: 12px;
  background-color: #fafafa;
  min-height: 100px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.room-name {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
}

.room-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.room-location {
  font-size: 12px;
  color: #909399;
}

.room-equipment {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.more-equip {
  font-size: 11px;
  color: #909399;
}

.day-cells {
  position: relative;
  min-height: 450px;
  background: linear-gradient(to bottom, 
    transparent 0%, 
    transparent calc(100% / 9 - 1px), 
    #ebeef5 calc(100% / 9 - 1px), 
    #ebeef5 calc(100% / 9)
  );
  background-size: 100% calc(100% / 9);
}

.day-cells.is-today {
  background-color: #fafcff;
}

.time-slot {
  position: absolute;
  left: 4px;
  right: 4px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  overflow: hidden;
  box-sizing: border-box;
  padding: 4px 6px;
  display: flex;
  flex-direction: column;
}

.time-slot.available {
  background-color: #f0f9eb;
  border: 1px dashed #67c23a;
}

.time-slot.available:hover {
  background-color: #e1f3d8;
}

.time-slot.occupied {
  background-color: #409eff;
  border: 1px solid #409eff;
  color: #fff;
}

.time-slot.occupied:hover {
  background-color: #66b1ff;
  transform: scale(1.02);
  z-index: 10;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
}

.booking-title {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 2px;
}

.booking-time {
  font-size: 10px;
  opacity: 0.9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.booking-organizer {
  font-size: 10px;
  opacity: 0.8;
  margin-top: auto;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.add-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 16px;
  color: #67c23a;
}

.booking-detail-content {
  padding: 12px 0;
}

.capacity-hint {
  font-size: 13px;
  color: #909399;
  margin-left: 8px;
}

.equipment-tags {
  display: flex;
  flex-wrap: wrap;
}

.mr-8 {
  margin-right: 8px;
  margin-bottom: 4px;
}

.header-text {
  font-size: 14px;
  font-weight: 600;
  color: #606266;
}
</style>
