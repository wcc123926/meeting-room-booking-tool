<template>
  <el-dialog
    v-model="dialogVisible"
    title="修改预约"
    width="720px"
    :close-on-click-modal="false"
    :before-close="handleClose"
  >
    <el-alert
      v-if="errorMessage"
      :title="errorMessage"
      type="error"
      :closable="false"
      show-icon
      style="margin-bottom: 20px"
    >
      <template v-if="suggestedRooms.length > 0" #default>
        <div style="margin-top: 12px">
          <el-text type="primary" style="font-weight: 600; margin-bottom: 8px; display: block">
            推荐以下可用会议室：
          </el-text>
          <div class="suggested-rooms">
            <el-card
              v-for="room in suggestedRooms"
              :key="room.id"
              shadow="hover"
              class="suggested-room-card"
              @click="selectSuggestedRoom(room)"
            >
              <div class="room-header">
                <span class="room-name">{{ room.name }}</span>
                <el-tag size="small" type="success">
                  {{ room.capacity }}人
                </el-tag>
              </div>
              <div class="room-location">{{ room.location }}</div>
              <div class="room-equipment" v-if="room.equipment?.length">
                <el-tag
                  v-for="(equip, idx) in room.equipment"
                  :key="idx"
                  size="small"
                  effect="plain"
                  class="mr-4"
                >
                  {{ equip }}
                </el-tag>
              </div>
              <div class="room-action">
                <el-button type="primary" size="small">
                  选择此会议室
                </el-button>
              </div>
            </el-card>
          </div>
        </div>
      </template>
    </el-alert>

    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-width="110px"
      class="edit-form"
    >
      <el-row :gutter="24">
        <el-col :span="12">
          <el-form-item label="会议主题" prop="title" class="form-item">
            <el-input
              v-model="form.title"
              placeholder="请输入会议主题"
              size="large"
            />
          </el-form-item>
        </el-col>
        
        <el-col :span="12">
          <el-form-item label="预约人" prop="organizer" class="form-item">
            <el-input
              v-model="form.organizer"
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
              v-model="form.roomId"
              placeholder="请选择会议室"
              size="large"
              style="width: 100%"
              @change="handleRoomChange"
            >
              <el-option
                v-for="room in rooms"
                :key="room.id"
                :label="`${room.name} (${room.capacity}人)`"
                :value="room.id"
              />
            </el-select>
            <div v-if="selectedRoomForForm" class="room-capacity-hint">
              <el-tag size="small" type="info" effect="plain">
                该会议室容量: {{ selectedRoomForForm.capacity }}人
              </el-tag>
              <el-text type="info" style="margin-left: 12px; font-size: 12px">
                设备: {{ selectedRoomForForm.equipment?.join('、') || '无' }}
              </el-text>
            </div>
          </el-form-item>
        </el-col>
        
        <el-col :span="12">
          <el-form-item label="参会人数" prop="attendees" class="form-item">
            <el-input-number
              v-model="form.attendees"
              :min="1"
              :max="selectedRoomForForm?.capacity || 100"
              size="large"
              style="width: 100%"
              controls-position="right"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="24">
        <el-col :span="12">
          <el-form-item label="开始时间" prop="startTime" class="form-item">
            <el-date-picker
              v-model="form.startTime"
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
              v-model="form.endTime"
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
          <el-checkbox-group v-model="form.equipmentNeeds">
            <el-checkbox
              v-for="equip in allEquipmentOptions"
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
        </div>
      </el-form-item>

      <el-form-item label="会议描述" class="form-item">
        <el-input
          v-model="form.description"
          type="textarea"
          :rows="3"
          placeholder="请输入会议描述（可选）"
          size="large"
        />
      </el-form-item>
    </el-form>

    <div v-if="hasChanges" class="changes-hint">
      <el-alert
        title="检测到修改内容"
        type="info"
        :closable="false"
        show-icon
      >
        <template #default>
          <div style="margin-top: 8px">
            <el-text type="info">修改后的数据：</el-text>
            <div style="margin-top: 8px">
              <div v-if="isFieldChanged('roomId')" class="change-item">
                <span class="change-label">会议室：</span>
                <span class="change-old">{{ originalRoom?.name }}</span>
                <el-icon class="change-arrow"><ArrowRight /></el-icon>
                <span class="change-new">{{ selectedRoomForForm?.name }}</span>
              </div>
              <div v-if="isFieldChanged('startTime')" class="change-item">
                <span class="change-label">开始时间：</span>
                <span class="change-old">{{ formatDateTime(originalBooking?.startTime) }}</span>
                <el-icon class="change-arrow"><ArrowRight /></el-icon>
                <span class="change-new">{{ formatDateTime(form.startTime) }}</span>
              </div>
              <div v-if="isFieldChanged('endTime')" class="change-item">
                <span class="change-label">结束时间：</span>
                <span class="change-old">{{ formatDateTime(originalBooking?.endTime) }}</span>
                <el-icon class="change-arrow"><ArrowRight /></el-icon>
                <span class="change-new">{{ formatDateTime(form.endTime) }}</span>
              </div>
              <div v-if="isFieldChanged('attendees')" class="change-item">
                <span class="change-label">参会人数：</span>
                <span class="change-old">{{ originalBooking?.attendees }}人</span>
                <el-icon class="change-arrow"><ArrowRight /></el-icon>
                <span class="change-new">{{ form.attendees }}人</span>
              </div>
              <div v-if="isEquipmentChanged()" class="change-item">
                <span class="change-label">设备需求：</span>
                <span class="change-old">{{ originalBooking?.equipmentNeeds?.join('、') || '无' }}</span>
                <el-icon class="change-arrow"><ArrowRight /></el-icon>
                <span class="change-new">{{ form.equipmentNeeds?.join('、') || '无' }}</span>
              </div>
            </div>
          </div>
        </template>
      </el-alert>
    </div>

    <template #footer>
      <el-button size="large" @click="handleClose">取消</el-button>
      <el-button
        type="primary"
        size="large"
        :loading="submitting"
        @click="submitUpdate"
        :disabled="!hasChanges"
      >
        确认修改
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { ArrowRight } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { bookingApi, roomApi } from '../api'

const emit = defineEmits(['update:modelValue', 'success', 'close'])

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  booking: {
    type: Object,
    default: null
  }
})

const dialogVisible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

const formRef = ref(null)
const submitting = ref(false)
const rooms = ref([])
const errorMessage = ref('')
const suggestedRooms = ref([])

const originalBooking = ref(null)
const originalRoom = ref(null)

const form = ref({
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

const selectedRoomForForm = computed(() => {
  return rooms.value.find(r => r.id === form.value.roomId)
})

const hasChanges = computed(() => {
  if (!originalBooking.value) return false
  
  if (form.value.title !== originalBooking.value.title) return true
  if (form.value.organizer !== originalBooking.value.organizer) return true
  if (form.value.roomId !== originalBooking.value.roomId) return true
  if (form.value.attendees !== originalBooking.value.attendees) return true
  if (form.value.startTime !== formatTimeForCompare(originalBooking.value.startTime)) return true
  if (form.value.endTime !== formatTimeForCompare(originalBooking.value.endTime)) return true
  if (form.value.description !== (originalBooking.value.description || '')) return true
  
  const originalEquipment = originalBooking.value.equipmentNeeds || []
  const newEquipment = form.value.equipmentNeeds || []
  if (originalEquipment.length !== newEquipment.length) return true
  if (!originalEquipment.every(e => newEquipment.includes(e))) return true
  
  return false
})

const rules = {
  title: [{ required: true, message: '请输入会议主题', trigger: 'blur' }],
  organizer: [{ required: true, message: '请输入预约人姓名', trigger: 'blur' }],
  roomId: [{ required: true, message: '请选择会议室', trigger: 'change' }],
  attendees: [
    { required: true, message: '请输入参会人数', trigger: 'blur' },
    { 
      validator: (rule, value, callback) => {
        if (value > (selectedRoomForForm.value?.capacity || 100)) {
          callback(new Error(`参会人数不能超过会议室容量(${selectedRoomForForm.value?.capacity}人)`))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ],
  startTime: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  endTime: [
    { required: true, message: '请选择结束时间', trigger: 'change' },
    { 
      validator: (rule, value, callback) => {
        if (!form.value.startTime) {
          callback(new Error('请先选择开始时间'))
        } else {
          const start = dayjs(form.value.startTime)
          const end = dayjs(value)
          if (end.isBefore(start)) {
            callback(new Error('结束时间不能早于开始时间'))
          } else if (end.diff(start, 'minute') < 30) {
            callback(new Error('会议时长至少需要30分钟'))
          } else {
            callback()
          }
        }
      },
      trigger: 'change'
    }
  ]
}

const formatTimeForCompare = (time) => {
  if (!time) return null
  return dayjs(time).format('YYYY-MM-DD HH:mm')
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

const initForm = () => {
  if (!props.booking) return
  
  originalBooking.value = { ...props.booking }
  originalRoom.value = rooms.value.find(r => r.id === props.booking.roomId)
  
  form.value = {
    title: props.booking.title || '',
    organizer: props.booking.organizer || '',
    roomId: props.booking.roomId || '',
    attendees: props.booking.attendees || 1,
    startTime: formatTimeForCompare(props.booking.startTime),
    endTime: formatTimeForCompare(props.booking.endTime),
    description: props.booking.description || '',
    equipmentNeeds: [...(props.booking.equipmentNeeds || [])]
  }
  
  errorMessage.value = ''
  suggestedRooms.value = []
}

const isFieldChanged = (field) => {
  if (!originalBooking.value) return false
  
  if (field === 'roomId') {
    return form.value.roomId !== originalBooking.value.roomId
  }
  if (field === 'startTime') {
    return form.value.startTime !== formatTimeForCompare(originalBooking.value.startTime)
  }
  if (field === 'endTime') {
    return form.value.endTime !== formatTimeForCompare(originalBooking.value.endTime)
  }
  if (field === 'attendees') {
    return form.value.attendees !== originalBooking.value.attendees
  }
  return false
}

const isEquipmentChanged = () => {
  if (!originalBooking.value) return false
  const original = originalBooking.value.equipmentNeeds || []
  const current = form.value.equipmentNeeds || []
  if (original.length !== current.length) return true
  return !original.every(e => current.includes(e))
}

const handleRoomChange = () => {
  form.value.equipmentNeeds = form.value.equipmentNeeds.filter(e => 
    selectedRoomForForm.value?.equipment?.includes(e)
  )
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

const formatDateTime = (date) => {
  if (!date) return ''
  return dayjs(date).format('YYYY年MM月DD日 HH:mm')
}

const selectSuggestedRoom = (room) => {
  form.value.roomId = room.id
  
  if (form.value.attendees > room.capacity) {
    form.value.attendees = room.capacity
  }
  
  form.value.equipmentNeeds = form.value.equipmentNeeds.filter(e => 
    room.equipment?.includes(e)
  )
  
  errorMessage.value = ''
  suggestedRooms.value = []
}

const submitUpdate = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  
  submitting.value = true
  errorMessage.value = ''
  suggestedRooms.value = []
  
  try {
    const updateData = {}
    
    if (form.value.title !== originalBooking.value.title) {
      updateData.title = form.value.title
    }
    if (form.value.organizer !== originalBooking.value.organizer) {
      updateData.organizer = form.value.organizer
    }
    if (form.value.roomId !== originalBooking.value.roomId) {
      updateData.roomId = form.value.roomId
    }
    if (form.value.attendees !== originalBooking.value.attendees) {
      updateData.attendees = form.value.attendees
    }
    if (form.value.startTime !== formatTimeForCompare(originalBooking.value.startTime)) {
      updateData.startTime = form.value.startTime
    }
    if (form.value.endTime !== formatTimeForCompare(originalBooking.value.endTime)) {
      updateData.endTime = form.value.endTime
    }
    if (form.value.description !== (originalBooking.value.description || '')) {
      updateData.description = form.value.description
    }
    if (isEquipmentChanged()) {
      updateData.equipmentNeeds = form.value.equipmentNeeds
    }
    
    const response = await bookingApi.update(props.booking.id, updateData)
    
    if (response.data.success) {
      ElMessage.success('预约修改成功')
      dialogVisible.value = false
      emit('success', response.data.data)
    }
  } catch (error) {
    console.error('修改预约失败:', error)
    const errData = error.response?.data
    
    if (errData) {
      errorMessage.value = errData.error || '修改预约失败'
      
      if (errData.suggestedRooms && errData.suggestedRooms.length > 0) {
        suggestedRooms.value = errData.suggestedRooms
      } else {
        suggestedRooms.value = []
      }
      
      if (errData.conflicts && errData.conflicts.length > 0) {
        const conflictInfo = errData.conflicts.map(c => 
          `${c.title} (${c.organizer}) - ${dayjs(c.startTime).format('HH:mm')}~${dayjs(c.endTime).format('HH:mm')}`
        ).join('；')
        errorMessage.value = `时间冲突！该会议室在所选时间段已被预约：${conflictInfo}`
      }
      
      if (errData.missingEquipment && errData.missingEquipment.length > 0) {
        errorMessage.value = `会议室 \"${selectedRoomForForm.value?.name}\" 缺少以下设备：${errData.missingEquipment.join('、')}`
      }
    } else {
      errorMessage.value = '修改预约失败，请稍后重试'
    }
  } finally {
    submitting.value = false
  }
}

const handleClose = () => {
  if (submitting.value) return
  
  if (hasChanges.value) {
    dialogVisible.value = false
  } else {
    dialogVisible.value = false
  }
  
  emit('close')
}

watch(() => props.modelValue, (val) => {
  if (val && props.booking) {
    loadRooms().then(() => {
      initForm()
    })
  }
})

watch(() => props.booking, () => {
  if (props.modelValue && props.booking) {
    initForm()
  }
})
</script>

<style scoped>
.edit-form {
  padding: 8px 0;
}

.form-item {
  margin-bottom: 20px;
}

.form-item :deep(.el-form-item__label) {
  font-size: 15px;
  font-weight: 500;
  color: #303133;
}

.room-capacity-hint {
  margin-top: 8px;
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

.changes-hint {
  margin-top: 16px;
}

.change-item {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
  font-size: 13px;
}

.change-label {
  color: #909399;
  min-width: 80px;
}

.change-old {
  color: #f56c6c;
  text-decoration: line-through;
}

.change-arrow {
  margin: 0 12px;
  color: #909399;
}

.change-new {
  color: #67c23a;
  font-weight: 500;
}

.suggested-rooms {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 16px;
  margin-top: 12px;
}

.suggested-room-card {
  cursor: pointer;
  transition: all 0.3s;
}

.suggested-room-card:hover {
  transform: translateY(-2px);
}

.suggested-room-card :deep(.el-card__body) {
  padding: 16px;
}

.room-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.room-name {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

.room-location {
  font-size: 12px;
  color: #909399;
  margin-bottom: 8px;
}

.room-equipment {
  margin-bottom: 12px;
  min-height: 24px;
}

.mr-4 {
  margin-right: 4px;
  margin-bottom: 4px;
}

.room-action {
  text-align: center;
}
</style>
