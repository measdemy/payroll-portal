import { createRouter, type RouterHistory } from 'vue-router'

export function createAppRouter(history: RouterHistory) {
  return createRouter({
    history,
    routes: [
      { path: '/', redirect: '/batches' },
      { path: '/batches', component: () => import('../pages/BatchesPage.vue') },
      { path: '/:path(.*)*', component: () => import('../pages/NotFoundPage.vue') },
    ],
  })
}
