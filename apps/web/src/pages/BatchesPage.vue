<script setup lang="ts">
import { useTranslation } from 'i18next-vue'

const { t } = useTranslation()
</script>

<template>
  <h1 class="mb-6 text-3xl font-bold">{{ t('batches.title') }}</h1>
  <p class="border-default bg-surface text-secondary rounded-card border p-8 text-center">
    {{ t('batches.empty') }}
  </p>
</template>
