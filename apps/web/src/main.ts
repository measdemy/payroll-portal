import I18NextVue from 'i18next-vue'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { createWebHistory } from 'vue-router'
import App from './App.vue'
import { setUpI18n } from './i18n.ts'
import { createAppRouter } from './router/index.ts'
import './styles/main.css'

const i18next = await setUpI18n()

createApp(App)
  .use(createPinia())
  .use(createAppRouter(createWebHistory()))
  .use(I18NextVue, { i18next })
  .mount('#app')
