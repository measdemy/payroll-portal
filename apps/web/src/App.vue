<script setup lang="ts">
import { ElButton } from 'element-plus'
import { useTranslation } from 'i18next-vue'
import { computed } from 'vue'

const { t, i18next } = useTranslation()

// Each language is named in its own script, so people can find theirs.
const otherLanguage = computed(() =>
  i18next.language === 'km' ? { code: 'en', name: 'English' } : { code: 'km', name: 'ភាសាខ្មែរ' },
)
</script>

<template>
  <a
    href="#main"
    class="sr-only bg-surface text-link focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:p-3"
  >
    {{ t('app.skipToContent') }}
  </a>
  <header class="on-dark bg-header text-on-dark flex flex-wrap items-center gap-6 px-8 py-3">
    <span class="text-lg font-bold">{{ t('app.name') }}</span>
    <nav :aria-label="t('app.mainNavigation')">
      <RouterLink to="/batches" class="font-semibold underline underline-offset-4">
        {{ t('batches.title') }}
      </RouterLink>
    </nav>
    <ElButton
      class="ml-auto"
      size="large"
      :lang="otherLanguage.code"
      @click="i18next.changeLanguage(otherLanguage.code)"
    >
      {{ otherLanguage.name }}
    </ElButton>
  </header>
  <p class="bg-notice px-8 py-2 text-sm">{{ t('app.notice') }}</p>
  <main id="main" tabindex="-1" class="mx-auto max-w-304 px-8 py-8 outline-none">
    <RouterView />
  </main>
</template>
