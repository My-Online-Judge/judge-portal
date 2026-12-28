<template>
    <div class="flex flex-col gap-6">
        <PageHeader title="Audit log" description="Every change made with an admin permission: who, when, from where, and whether it was accepted." />

        <div class="min-w-0 overflow-hidden manga-panel rounded-xl border border-border bg-card">
            <div class="flex flex-wrap items-end gap-2 border-b border-border px-3 py-2.5">
                <div class="w-full sm:w-fit">
                    <Select v-model="service">
                        <SelectTrigger aria-label="Area"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem v-for="s in SERVICES" :key="s.value" :value="s.value">{{ s.label }}</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div class="relative w-full sm:w-[220px]">
                    <Search class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input v-model="username" type="search" placeholder="Username" class="pl-8" aria-label="Filter by username" />
                </div>
            </div>
            <ListStateShell
                :loading="isLoading"
                :error="error ? 'The request failed. Check your connection and try again.' : null"
                :has-data="data !== null"
                :empty="entries.length === 0"
                :filtered="!!username.trim()"
                empty-title="No admin actions yet"
                empty-hint="Each change an admin makes in this area is listed here."
                @retry="load"
                @clear-filters="username = ''"
            >
                <div class="overflow-x-auto">
                    <table class="dt min-w-[820px]">
                        <thead>
                            <tr>
                                <th class="pl-4">Time</th>
                                <th>Admin</th>
                                <th>Action</th>
                                <th>Result</th>
                                <th>IP</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="e in entries" :key="e.id">
                                <td class="pl-4 text-xs whitespace-nowrap tabular-nums">{{ new Date(e.createdAt).toLocaleString() }}</td>
                                <td class="font-mono text-xs" :title="e.userId ?? undefined">{{ e.username ?? '-' }}</td>
                                <td class="max-w-[420px] font-mono text-xs break-all">
                                    <b class="font-semibold">{{ e.method }}</b> {{ e.path.replace(/^\/api\/v1/, '') }}
                                </td>
                                <td>
                                    <Badge v-if="e.status < 400" variant="success">
                                        <Check aria-hidden="true" />
                                        Done
                                    </Badge>
                                    <Badge v-else variant="danger">
                                        <X aria-hidden="true" />
                                        {{ e.status < 500 ? 'Refused' : 'Failed' }} {{ e.status }}
                                    </Badge>
                                </td>
                                <td class="font-mono text-xs">{{ e.ip ?? '-' }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </ListStateShell>
            <div class="px-4">
                <PaginationFooter :pagination="data?.pagination" @change-page="onPage" @update:size="onSize" />
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { watchDebounced } from '@vueuse/core'
import { Check, Search, X } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import PageHeader from '@/components/common/PageHeader.vue'
import ListStateShell from '@/components/common/ListStateShell.vue'
import PaginationFooter from '@/components/common/PaginationFooter.vue'
import { useFetch } from '@/composables/useFetch'
import auditService from '@/services/auditService'
import type { AuditEntry, AuditService } from '@/types/audit'

// Each area keeps its own log, so one is read at a time.
const SERVICES: { value: AuditService; label: string }[] = [
    { value: 'identity', label: 'Users, roles and bans' },
    { value: 'problem', label: 'Problems and contests' },
    { value: 'submission', label: 'Submissions and languages' },
]

const { data, isLoading, error, execute } = useFetch(auditService.list, { immediate: false })
const entries = computed<AuditEntry[]>(() => data.value?.data ?? [])

const service = ref<AuditService>('identity')
const username = ref('')
const page = ref(0)
const size = ref(20)

const load = () => execute(service.value, { page: page.value, size: size.value, username: username.value.trim() || undefined })
const loadFirstPage = () => {
    page.value = 0
    return load()
}

watch(service, loadFirstPage)
watchDebounced(username, loadFirstPage, { debounce: 300 })
const onPage = (p: number) => {
    page.value = p
    void load()
}
const onSize = (n: number) => {
    size.value = n
    void loadFirstPage()
}
onMounted(load)
</script>
