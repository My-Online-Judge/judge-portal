<template>
    <div class="flex flex-col gap-6">
        <PageHeader title="Languages" description="What contestants can submit in, and how the judge compiles it." />

        <div class="min-w-0 overflow-hidden manga-panel rounded-xl border border-border bg-card">
            <ListStateShell
                :loading="isLoading"
                :error="error ? 'The request failed. Check your connection and try again.' : null"
                :has-data="data !== null"
                :empty="languages.length === 0"
                empty-title="No languages"
                empty-hint="The submission service adds them when it is installed."
                @retry="execute"
            >
                <div class="overflow-x-auto">
                    <table class="dt min-w-[820px]">
                        <thead>
                            <tr>
                                <th class="pl-4">Language</th>
                                <th>Status</th>
                                <th>Compile command</th>
                                <th class="num">Compile memory</th>
                                <th><span class="sr-only">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="l in languages" :key="l.id">
                                <td class="pl-4">
                                    <b class="block text-sm font-semibold">{{ l.name }}</b>
                                    <span class="slug">{{ l.identifier }}</span>
                                </td>
                                <td>
                                    <Badge v-if="l.disabled" variant="neutral">Disabled</Badge>
                                    <Badge v-else variant="success">Enabled</Badge>
                                </td>
                                <td class="max-w-[420px] py-2 font-mono text-xs break-all">{{ l.compileCommand || '-' }}</td>
                                <td class="num">{{ !l.compileCommand ? '-' : l.compileMaxMemory === NO_LIMIT ? 'No limit' : `${toMb(l.compileMaxMemory)} MB` }}</td>
                                <td class="act">
                                    <Button variant="ghost" size="sm" :aria-label="`Edit ${l.name}`" @click="openEdit(l)">Edit</Button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </ListStateShell>
        </div>

        <Dialog v-model:open="editOpen">
            <DialogContent class="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Edit {{ editing?.name }}</DialogTitle>
                    <DialogDescription>Applies to submissions sent from now on, and to rejudges.</DialogDescription>
                </DialogHeader>
                <form class="flex flex-col gap-4" novalidate @submit.prevent="save">
                    <div class="flex items-start gap-3">
                        <Switch id="language-enabled" v-model="form.enabled" :disabled="saving" />
                        <div>
                            <Label for="language-enabled">Accept new submissions</Label>
                            <p class="mt-1 text-sm text-muted-foreground">When off, earlier submissions stay and can still be rejudged.</p>
                        </div>
                    </div>
                    <template v-if="editing?.compileCommand">
                        <div class="flex flex-col gap-1.5">
                            <Label for="language-command">Compile command</Label>
                            <Textarea id="language-command" v-model="form.command" maxlength="255" spellcheck="false" class="font-mono" aria-describedby="language-command-hint" :disabled="saving" />
                            <p id="language-command-hint" class="text-xs text-muted-foreground">
                                One line with <code class="font-mono">{src_path}</code>. The judge splits it at spaces and knows no quotes. A wrong command turns every submission into a compile error.
                                <b v-if="editing.identifier === 'cpp'" class="font-semibold text-foreground">Problem checkers are compiled with this command too.</b>
                            </p>
                        </div>
                        <div class="flex flex-col gap-1.5">
                            <Label for="language-memory">Compile memory (MB)</Label>
                            <Input id="language-memory" v-model="form.memoryMb" inputmode="numeric" class="font-mono" aria-describedby="language-memory-hint" :disabled="saving" @keydown.enter.prevent="save" />
                            <p id="language-memory-hint" class="text-xs text-muted-foreground">16 to 4096. Leave empty for no limit.</p>
                        </div>
                    </template>
                    <p v-if="problem" role="alert" class="text-sm text-destructive-ink">{{ problem }}</p>
                    <DialogFooter class="gap-2">
                        <Button type="button" variant="secondary" :disabled="saving" @click="editOpen = false">Cancel</Button>
                        <Button type="submit" :disabled="saving">
                            <Loader2 v-if="saving" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                            Save language
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Loader2 } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import PageHeader from '@/components/common/PageHeader.vue'
import ListStateShell from '@/components/common/ListStateShell.vue'
import { useFetch } from '@/composables/useFetch'
import { useToast } from '@/composables/useToast'
import { getErrorMessage } from '@/lib/errorMessage'
import languageService from '@/services/languageService'
import { useLanguageStore } from '@/stores/language'
import type { Language } from '@/types/language'

const NO_LIMIT = -1
const MB = 1024 * 1024
const toMb = (bytes: number) => Math.round(bytes / MB)

const { triggerToast } = useToast()
const languageStore = useLanguageStore()
const { data, isLoading, error, execute } = useFetch(languageService.getAllLanguages)
const languages = computed<Language[]>(() => data.value?.data ?? [])

const editOpen = ref(false)
const editing = ref<Language | null>(null)
const saving = ref(false)
const problem = ref('')
const form = reactive({ enabled: true, command: '', memoryMb: '' })

function openEdit(l: Language) {
    editing.value = l
    form.enabled = !l.disabled
    form.command = l.compileCommand ?? ''
    form.memoryMb = !l.compileMaxMemory || l.compileMaxMemory === NO_LIMIT ? '' : String(toMb(l.compileMaxMemory))
    problem.value = ''
    editOpen.value = true
}

/** The bytes to send, or null when the field holds no allowed size. */
function memoryBytes(): number | null {
    const text = form.memoryMb.trim()
    if (!text) return NO_LIMIT
    if (!/^\d+$/.test(text) || Number(text) < 16 || Number(text) > 4096) return null
    return Number(text) * MB
}

async function save() {
    if (saving.value || !editing.value) return
    problem.value = ''
    const compiled = !!editing.value.compileCommand
    const compileMaxMemory = compiled ? memoryBytes() : null
    if (compiled && !form.command.includes('{src_path}')) {
        problem.value = 'The compile command must contain {src_path}.'
        return
    }
    if (compiled && compileMaxMemory === null) {
        problem.value = 'Compile memory must be a whole number from 16 to 4096, or empty.'
        return
    }
    saving.value = true
    try {
        await languageService.update(editing.value.id, {
            disabled: !form.enabled,
            compileCommand: compiled ? form.command.trim() : null,
            compileMaxMemory,
        })
        // The solve screen and the help page keep the list for the tab's lifetime.
        languageStore.languages = null
        triggerToast('Language saved', 'success')
        editOpen.value = false
        await execute()
    } catch (e: unknown) {
        problem.value = getErrorMessage(e, "Couldn't save the language. Check your connection and try again.")
    } finally {
        saving.value = false
    }
}
</script>
