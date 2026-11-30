<script setup lang="ts">
import type { Component } from 'vue'
defineProps<{ title: string; subtitle?: string; icon?: Component; paper?: boolean }>()
</script>

<template>
  <div :class="['manga-plank', paper && 'manga-plank-paper']">
    <span class="manga-plank-icon" aria-hidden="true"><component :is="icon" v-if="icon" class="size-4" /><span v-else>#</span></span>
    <div class="min-w-0 flex-1">
      <span v-if="subtitle" class="block text-xs text-[var(--plank-muted)]">{{ subtitle }}</span>
      <h2 class="text-sm font-bold sm:text-base">{{ title }}</h2>
    </div>
    <slot />
  </div>
</template>
