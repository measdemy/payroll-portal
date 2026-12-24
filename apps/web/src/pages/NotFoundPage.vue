<script setup lang="ts">
import { useTranslation } from 'i18next-vue'

const { t } = useTranslation()
</script>

<template>
  <h1 class="mb-6 text-3xl font-bold">{{ t('notFound.title') }}</h1>
  <RouterLink to="/batches" class="text-link hover:text-link-hover underline">
    {{ t('notFound.backToBatches') }}
  </RouterLink>
</template>
