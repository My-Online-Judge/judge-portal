<template>
    <!-- A finished contest taken against one's own clock. Nothing here for a contest that cannot be taken this way. -->
    <span v-if="available" data-test="virtual-action" class="inline-flex flex-wrap items-center gap-x-3 gap-y-2">
        <template v-if="running && contest.virtualRun">
            <span class="inline-flex items-baseline gap-1.5 text-sm text-ink-2">
                Your virtual contest ends in
                <ContestCountdown :target="contest.virtualRun.endsAt" :offset-ms="offsetMs" class="text-foreground" />
            </span>
        </template>
        <template v-else>
            <Button :disabled="busy" @click="contest.virtualRun ? (confirming = true) : start()">
                <Timer class="size-4" aria-hidden="true" />
                {{ contest.virtualRun ? 'Start again' : 'Start virtual contest' }}
            </Button>
            <span class="text-sm text-ink-2">{{ contest.virtualRun
                ? 'You have finished your virtual contest. The standings show where it would have placed.'
                : `Take it now against your own ${length} clock. The official standings do not change.` }}</span>
        </template>
        <ConfirmDialog v-model:open="confirming" title="Start a new virtual contest?"
            description="It replaces the one you finished: your virtual standings start over." confirm-label="Start" tone="neutral"
            :busy="busy" @confirm="start" />
    </span>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { Timer } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import ContestCountdown from '@/components/contest/ContestCountdown.vue'
import contestService from '@/services/contestService'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { isPrivate } from '@/lib/contestEnrollment'
import { formatDuration } from '@/lib/contestTime'
import { getErrorMessage } from '@/lib/errorMessage'
import type { ContestDetail } from '@/types/contest'

const props = defineProps<{ contest: ContestDetail; running: boolean; offsetMs: number }>()
const emit = defineEmits<{ started: [] }>()

const authStore = useAuthStore()
const { success: successToast, error: errorToast } = useToast()

// The server's rules: over, published, results revealed, and a private contest for its own contestants.
const available = computed(() => {
    const c = props.contest
    return !!authStore.user && c.status === 'PUBLISHED' && c.phase === 'ENDED' && !c.frozen
        && (!isPrivate(c.enrollment) || c.enrolled)
})
const length = computed(() => formatDuration(Date.parse(props.contest.endsAt) - Date.parse(props.contest.startsAt)))

const busy = ref(false)
const confirming = ref(false)
const start = async () => {
    if (busy.value) return
    busy.value = true
    try {
        await contestService.startVirtual(props.contest.slug)
        successToast('Your virtual contest has started')
        emit('started')
    } catch (err) {
        errorToast(getErrorMessage(err, "Couldn't start the virtual contest. Try again."))
    } finally {
        busy.value = false
        confirming.value = false
    }
}
</script>
