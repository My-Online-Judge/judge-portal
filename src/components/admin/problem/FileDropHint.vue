<script setup lang="ts">
import { FileUp } from 'lucide-vue-next'
</script>

<template>
    <!-- Shown while files are dragged over the card -->
    <div
        class="pointer-events-none m-2.5 flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-primary bg-primary-soft p-5 text-center text-info-ink"
        aria-hidden="true"
    >
        <FileUp class="size-[22px]" />
        <b class="text-sm font-semibold">Drop to import</b>
        <span class="text-xs text-muted-foreground">A .zip with 1.in / 1.out pairs</span>
    </div>
</template>
