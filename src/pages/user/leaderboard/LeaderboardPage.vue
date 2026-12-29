<template>
    <div class="flex flex-col gap-6">
        <PageHeader title="Leaderboard" description="Ranked by public problems solved, in practice and in contests. Each problem counts once." />

        <div class="min-w-0 overflow-hidden manga-panel rounded-xl border border-border bg-card">
            <ListStateShell :loading="isLoading" :error="error ? 'Check your connection and try again.' : null"
                :has-data="data !== null" :empty="rows.length === 0" empty-title="No one is ranked yet"
                empty-hint="Solve a problem to be the first." @retry="load">
                <Table>
                    <caption class="sr-only">Users by public problems solved</caption>
                    <TableHeader>
                        <TableRow class="hover:bg-transparent">
                            <TableHead scope="col" class="w-20 pl-4">Rank</TableHead>
                            <TableHead scope="col">User</TableHead>
                            <TableHead scope="col" class="w-24 pr-4 text-right">Solved</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        <TableRow v-for="row in rows" :key="row.user.id" :aria-current="isMe(row) ? 'true' : undefined"
                            :class="isMe(row) ? 'bg-primary-soft hover:bg-primary-soft' : ''">
                            <TableCell class="pl-4 text-sm tabular-nums">{{ row.rank }}</TableCell>
                            <TableCell class="whitespace-normal break-words">
                                <RouterLink :to="profilePath(row.user)" class="font-medium text-foreground hover:text-primary hover:underline">{{ publicName(row.user) }}</RouterLink>
                                <span v-if="publicHandle(row.user.username) && row.user.name" class="block text-xs text-muted-foreground">{{ row.user.name }}</span>
                            </TableCell>
                            <TableCell class="pr-4 text-right text-sm tabular-nums">{{ row.solved }}</TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </ListStateShell>
            <div class="px-4">
                <PaginationFooter :pagination="data?.pagination" @change-page="onPage" @update:size="onSize" />
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import PageHeader from '@/components/common/PageHeader.vue'
import ListStateShell from '@/components/common/ListStateShell.vue'
import PaginationFooter from '@/components/common/PaginationFooter.vue'
import { useFetch } from '@/composables/useFetch'
import leaderboardService from '@/services/leaderboardService'
import { useAuthStore } from '@/stores/auth'
import { profilePath, publicHandle, publicName } from '@/lib/publicName'
import type { LeaderboardRow } from '@/types/leaderboard'

const authStore = useAuthStore()
const { data, isLoading, error, execute } = useFetch(leaderboardService.list, { immediate: false })
const rows = computed<LeaderboardRow[]>(() => data.value?.data ?? [])
const isMe = (row: LeaderboardRow) => row.user.id === authStore.user?.id

const page = ref(0)
const size = ref(20)
const load = () => execute({ page: page.value, size: size.value })
const onPage = (p: number) => {
    page.value = p
    void load()
}
const onSize = (n: number) => {
    size.value = n
    page.value = 0
    void load()
}
onMounted(load)
</script>
