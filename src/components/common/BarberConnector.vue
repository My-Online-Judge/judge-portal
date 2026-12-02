<script setup lang="ts">
withDefaults(defineProps<{ active?: boolean; vertical?: boolean }>(), { active: false, vertical: false })
</script>

<template>
  <span :class="['barber-connector', { 'is-active': active, 'is-vertical': vertical }]" aria-hidden="true">
    <span class="barber-stripes"><i v-for="n in 64" :key="n" /></span>
  </span>
</template>
