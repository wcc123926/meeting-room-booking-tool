<template>
  <div class="app-container">
    <el-menu
      :default-active="activeMenu"
      mode="horizontal"
      router
      class="nav-menu"
    >
      <el-menu-item index="/">
        <el-icon><Monitor /></el-icon>
        <span>仪表盘</span>
      </el-menu-item>
      <el-menu-item index="/rooms">
        <el-icon><OfficeBuilding /></el-icon>
        <span>会议室</span>
      </el-menu-item>
      <el-menu-item index="/bookings">
        <el-icon><List /></el-icon>
        <span>预约列表</span>
      </el-menu-item>
    </el-menu>
    
    <main class="main-content">
      <router-view />
    </main>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Monitor, OfficeBuilding, List } from '@element-plus/icons-vue'

const route = useRoute()
const activeMenu = computed(() => route.path)
</script>

<style scoped>
.app-container {
  min-height: 100vh;
  background-color: #f5f7fa;
}

.nav-menu {
  border-bottom: none;
  background-color: #fff;
  padding: 0 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  position: sticky;
  top: 0;
  z-index: 100;
}

.main-content {
  padding: 24px;
  max-width: 1400px;
  margin: 0 auto;
}
</style>
