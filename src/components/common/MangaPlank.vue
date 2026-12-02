<script setup lang="ts">
import type { Component } from 'vue'

withDefaults(defineProps<{
  title: string
  subtitle?: string
  icon?: Component
  paper?: boolean
  align?: 'start' | 'center'
  headingId?: string
}>(), { align: 'start' })
</script>

<template>
  <div class="manga-plank" :class="{ 'manga-plank-paper': paper, 'manga-plank-centered': align === 'center' }">
    <span class="manga-plank-frame" aria-hidden="true" />
    <div class="manga-plank-heading">
      <span v-if="icon" class="manga-plank-icon" aria-hidden="true"><component :is="icon" class="size-4" /></span>
      <div class="min-w-0">
        <h2 :id="headingId" class="text-sm font-bold sm:text-base">{{ title }}</h2>
        <span v-if="subtitle" class="block text-xs text-[var(--plank-muted)]">{{ subtitle }}</span>
      </div>
    </div>
    <div v-if="$slots.default" class="manga-plank-aside"><slot /></div>
  </div>
</template>
