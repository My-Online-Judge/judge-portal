<template>
    <div class="flex flex-col gap-6">
        <PageHeader title="My submissions" description="Every solution you have submitted, newest first. Open a row for its tests." />
        <Loading v-if="!ready" />
        <section v-else class="min-w-0 overflow-hidden manga-panel rounded-xl border border-border bg-card" aria-label="My submissions">
            <!-- Keyed by reader: another account never sees the previous one's rows. -->
            <ProblemSubmissions :key="authStore.user?.id" />
        </section>
    </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import PageHeader from '@/components/common/PageHeader.vue'
import Loading from '@/components/common/Loading.vue'
import ProblemSubmissions from '@/components/problem/detail/ProblemSubmissions.vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const ready = ref(false)

// On a hard load the session is still being read: wait, so a signed-in reader is not asked to log in.
onMounted(async () => {
    await authStore.ensureLoaded()
    ready.value = true
})
</script>
