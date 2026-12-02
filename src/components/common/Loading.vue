<template>
    <div class="flex w-full flex-col items-center justify-center p-8 text-muted-foreground">
        <!-- Spinner Variant -->
        <template v-if="variant === 'spinner'">
            <Loader2 class="mb-3 size-6 animate-spin text-primary" />
        </template>

        <!-- Progress Bar Variant -->
        <template v-else-if="variant === 'progress'">
            <BarberConnector active class="mb-3 max-w-64" />
        </template>

        <span v-if="text" class="text-sm">{{ text }}</span>
    </div>
</template>

<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'
import BarberConnector from './BarberConnector.vue'

withDefaults(defineProps<{
    text?: string
    variant?: 'spinner' | 'progress'
}>(), {
    text: 'Loading...',
    variant: 'spinner'
})
</script>
