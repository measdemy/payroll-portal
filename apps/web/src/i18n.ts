import i18next from 'i18next'
import en from './locales/en.json'
import km from './locales/km.json'

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof en }
  }
}

export async function setUpI18n(): Promise<typeof i18next> {
  // Tells screen readers and the browser which language the page is in.
  i18next.on('languageChanged', (language) => {
    document.documentElement.lang = language
  })
  await i18next.init({
    lng: 'en',
    fallbackLng: 'en',
    supportedLngs: ['en', 'km'],
    resources: { en: { translation: en }, km: { translation: km } },
    // Vue already escapes text.
    interpolation: { escapeValue: false },
  })
  return i18next
}
