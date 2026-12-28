<template>
    <Dialog :open="open" @update:open="close">
        <DialogContent class="max-h-[90vh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-3xl">
            <DialogHeader>
                <DialogTitle>Import users</DialogTitle>
                <DialogDescription>
                    A CSV file with the columns username, name, email and password, at most {{ MAX_IMPORT_ROWS }} users.
                    An empty password gets a generated one. Every account gets the USER role.
                </DialogDescription>
            </DialogHeader>

            <div v-if="outcome" role="status" class="flex flex-col gap-2 text-sm">
                <p class="font-semibold">{{ outcome === 'created' ? `${userCount(rows.length)} created` : 'The server did not answer' }}</p>
                <p v-if="outcome === 'unknown'" class="text-destructive-ink">
                    The users may have been created. Look for them in the list before you import this file again.
                </p>
                <p class="text-ink-2">Download the passwords now. They are not stored anywhere and can't be shown again.</p>
            </div>

            <div v-else class="flex min-h-0 flex-col gap-3">
                <div class="flex flex-wrap items-center gap-3">
                    <Button variant="secondary" :disabled="importing" @click="fileInput?.click()">
                        <Upload class="size-4" aria-hidden="true" />
                        Choose CSV file
                    </Button>
                    <input ref="fileInput" type="file" accept=".csv,text/csv" class="sr-only" tabindex="-1" aria-label="Choose a users .csv" @change="onPick">
                    <span v-if="fileName" class="min-w-0 truncate font-mono text-xs text-muted-foreground">{{ fileName }}</span>
                </div>
                <p v-if="problem" role="alert" class="text-sm text-destructive-ink">{{ problem }}</p>
                <p v-else-if="errorCount" role="alert" class="text-sm text-destructive-ink">
                    {{ errorCount === 1 ? '1 row has' : `${errorCount} rows have` }} a problem. Fix the file and choose it again; nobody was created.
                </p>
                <div v-if="rows.length" class="min-h-0 overflow-auto rounded-lg border border-border">
                    <table class="dt min-w-[600px]">
                        <thead>
                            <tr><th class="num">Row</th><th>Username</th><th>Name</th><th>Email</th><th>Problem</th></tr>
                        </thead>
                        <tbody>
                            <tr v-for="(row, i) in rows" :key="i" :class="errors[i + 1] && 'bg-destructive-soft'">
                                <td class="num">{{ i + 1 }}</td>
                                <td class="font-mono text-xs">{{ row.username }}</td>
                                <td class="text-sm">{{ row.name }}</td>
                                <td class="text-sm">{{ row.email }}</td>
                                <td class="text-sm text-destructive-ink">{{ errors[i + 1] }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <DialogFooter class="gap-2">
                <template v-if="outcome">
                    <Button variant="secondary" @click="close()">Close</Button>
                    <Button @click="downloadPasswords">
                        <Download class="size-4" aria-hidden="true" />
                        Download passwords
                    </Button>
                </template>
                <template v-else>
                    <Button variant="secondary" :disabled="importing" @click="close()">Cancel</Button>
                    <Button :disabled="importing || !rows.length || errorCount > 0" @click="submit">
                        <Loader2 v-if="importing" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        {{ importing ? 'Importing…' : rows.length ? `Import ${userCount(rows.length)}` : 'Import users' }}
                    </Button>
                </template>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import axios from 'axios'
import { Download, Loader2, Upload } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { downloadCsv, toCsv } from '@/lib/csv'
import { getErrorMessage } from '@/lib/errorMessage'
import { MAX_IMPORT_ROWS, parseUserImport } from '@/lib/userImport'
import userService from '@/services/userService'
import type { ApiResponse } from '@/types/common'
import type { ImportUserRow } from '@/types/user'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ 'update:open': [open: boolean]; imported: [] }>()

const fileInput = ref<HTMLInputElement>()
const fileName = ref('')
const rows = shallowRef<ImportUserRow[]>([])
const errors = shallowRef<Record<string, string>>({})
const problem = ref('')
const importing = ref(false)
const outcome = ref<'created' | 'unknown' | null>(null)
const userCount = (n: number) => `${n} user${n === 1 ? '' : 's'}`
const errorCount = computed(() => Object.keys(errors.value).length)

function reset() {
    fileName.value = ''
    rows.value = []
    errors.value = {}
    problem.value = ''
    outcome.value = null
}

function close() {
    if (importing.value) return
    reset()
    emit('update:open', false)
}

async function onPick(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    // Cleared so that the same file, once fixed, can be chosen again.
    input.value = ''
    if (!file) return
    reset()
    fileName.value = file.name
    // 100 users fit in far less; a wrong file (a video, say) is not read into memory.
    if (file.size > 1024 * 1024) {
        problem.value = 'The file is larger than 1 MB.'
        return
    }
    try {
        const parsed = parseUserImport(await file.text())
        rows.value = parsed.rows
        errors.value = parsed.errors
        problem.value = parsed.problem ?? ''
    } catch {
        problem.value = "Couldn't read the file. Choose it again."
    }
}

async function submit() {
    if (importing.value || !rows.value.length || errorCount.value) return
    importing.value = true
    problem.value = ''
    try {
        await userService.importUsers(rows.value)
        outcome.value = 'created'
        emit('imported')
    } catch (e: unknown) {
        const response = axios.isAxiosError<ApiResponse<unknown>>(e) ? e.response : undefined
        // No answer, or a proxy's 502 to 504: the service may have finished the work.
        if (!response || response.status > 500) {
            outcome.value = 'unknown'
            emit('imported')
        } else if (response.data?.code === 'USERS_IMPORT_INVALID' && response.data.errors) {
            errors.value = response.data.errors
        } else {
            problem.value = getErrorMessage(e, "Couldn't import the users. Try again.")
        }
    } finally {
        importing.value = false
    }
}

function downloadPasswords() {
    downloadCsv('new-users.csv', toCsv([
        ['username', 'name', 'email', 'password'],
        ...rows.value.map((r) => [r.username, r.name, r.email, r.password]),
    ]))
}
</script>
