import { createRouter, createWebHistory } from 'vue-router'
import Dashboard from '../views/Dashboard.vue'
import Rooms from '../views/Rooms.vue'
import Bookings from '../views/Bookings.vue'

const routes = [
  {
    path: '/',
    name: 'Dashboard',
    component: Dashboard,
    meta: { title: '仪表盘' }
  },
  {
    path: '/rooms',
    name: 'Rooms',
    component: Rooms,
    meta: { title: '会议室管理' }
  },
  {
    path: '/bookings',
    name: 'Bookings',
    component: Bookings,
    meta: { title: '预约列表' }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  document.title = to.meta.title ? `${to.meta.title} - 会议室预约系统` : '会议室预约系统'
  next()
})

export default router
