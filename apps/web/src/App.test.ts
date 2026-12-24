import { flushPromises, mount } from '@vue/test-utils'
import I18NextVue from 'i18next-vue'
import { createPinia } from 'pinia'
import { expect, it } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import App from './App.vue'
import { setUpI18n } from './i18n.ts'
import en from './locales/en.json'
import km from './locales/km.json'
import { createAppRouter } from './router/index.ts'

async function openApp(path: string) {
  const router = createAppRouter(createMemoryHistory())
  await router.push(path)
  const i18next = await setUpI18n()
  const app = mount(App, {
    global: { plugins: [createPinia(), router, [I18NextVue, { i18next }]] },
  })
  await flushPromises()
  return app
}

it('opens the empty Batches page and says that data is simulated', async () => {
  const app = await openApp('/')
  expect(app.get('h1').text()).toBe('Batches')
  expect(app.get('main').text()).toContain('There are no batches yet.')
  expect(app.text()).toContain('payments are simulated')
})

it('switches to Khmer and back, and updates the page language', async () => {
  const app = await openApp('/batches')
  await app.get('button').trigger('click')
  await flushPromises()
  expect(app.get('h1').text()).toBe(km.batches.title)
  expect(document.documentElement.lang).toBe('km')

  await app.get('button').trigger('click')
  await flushPromises()
  expect(app.get('h1').text()).toBe('Batches')
  expect(document.documentElement.lang).toBe('en')
})

it('shows a clear page for an unknown path', async () => {
  const app = await openApp('/nothing-here')
  expect(app.get('h1').text()).toBe('Page not found')
})

it('has the same translation keys in English and Khmer', () => {
  const keys = (value: object, prefix = ''): string[] =>
    Object.entries(value).flatMap(([key, child]: [string, unknown]) =>
      typeof child === 'object' && child !== null
        ? keys(child, `${prefix}${key}.`)
        : [`${prefix}${key}`],
    )
  expect(keys(km).sort()).toEqual(keys(en).sort())
})
