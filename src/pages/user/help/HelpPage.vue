<template>
    <div class="flex flex-col gap-6">
        <PageHeader title="Help" description="How your code is compiled and what each verdict means." />

        <section aria-labelledby="help-languages" class="flex min-w-0 flex-col gap-3 manga-panel rounded-xl border border-border bg-card p-5">
            <MangaPlank title="Languages" heading-id="help-languages" :icon="Code" class="manga-plank-compact" />
            <p class="max-w-[72ch] text-sm text-ink-2">
                Read from standard input and write to standard output. Your code is saved under the file name below, so a Java class must match it.
                The time and memory limits are set per problem and shown with its statement.
            </p>
            <ListStateShell :loading="isLoading" :error="error ? 'Check your connection and try again.' : null" :has-data="!!languages"
                :empty="!languages?.length" :rows="4" empty-title="No languages available"
                empty-hint="An admin has to enable a language before anyone can submit." @retry="store.fetchLanguages">
                <Table class="min-w-[560px]">
                    <TableHeader>
                        <TableRow class="hover:bg-transparent">
                            <TableHead scope="col">Language</TableHead>
                            <TableHead scope="col">File name</TableHead>
                            <TableHead scope="col">Compile command</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        <TableRow v-for="lang in languages" :key="lang.id">
                            <TableCell class="text-sm font-medium whitespace-nowrap">{{ lang.name }}</TableCell>
                            <TableCell class="font-mono text-sm">{{ lang.srcName }}</TableCell>
                            <TableCell class="font-mono text-sm break-words whitespace-normal">{{ compileCommandOf(lang) }}</TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </ListStateShell>
        </section>

        <section aria-labelledby="help-verdicts" class="flex min-w-0 flex-col gap-3 manga-panel rounded-xl border border-border bg-card p-5">
            <MangaPlank title="Verdicts" heading-id="help-verdicts" :icon="ListChecks" class="manga-plank-compact" />
            <dl class="flex flex-col">
                <div v-for="v in VERDICTS" :key="v.status" class="flex flex-col gap-1 border-b border-border py-3 last:border-b-0 sm:flex-row sm:gap-6">
                    <dt class="flex shrink-0 items-center gap-2 text-sm font-medium sm:w-64">
                        <VerdictChip size="sm" :status="v.status" />{{ verdictMeta(v.status).name }}
                    </dt>
                    <dd class="text-sm text-ink-2">{{ v.meaning }}</dd>
                </div>
            </dl>
        </section>
    </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { Code, ListChecks } from 'lucide-vue-next'
import PageHeader from '@/components/common/PageHeader.vue'
import MangaPlank from '@/components/common/MangaPlank.vue'
import ListStateShell from '@/components/common/ListStateShell.vue'
import VerdictChip from '@/components/common/VerdictChip.vue'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useLanguageStore } from '@/stores/language'
import { verdictMeta } from '@/lib/verdict'
import { compileCommandOf } from '@/lib/compileCommand'
import { SubmissionResult } from '@/types/submission'

const store = useLanguageStore()
const { languages, isLoading, error } = storeToRefs(store)
onMounted(() => store.fetchLanguages())

// Every verdict the judge gives.
const VERDICTS = [
    { status: SubmissionResult.PENDING, meaning: 'Waiting for a free judge.' },
    { status: SubmissionResult.JUDGING, meaning: 'Running against the tests now.' },
    { status: SubmissionResult.SUCCESS, meaning: 'Every test passed.' },
    { status: SubmissionResult.PARTIALLY_ACCEPTED, meaning: 'Some tests failed, but the ones that passed earn points. Only on problems that give points, and it does not count as solved.' },
    { status: SubmissionResult.WRONG_ANSWER, meaning: 'The program finished, but its output for a test is not a correct answer.' },
    { status: SubmissionResult.TIME_LIMIT_EXCEEDED, meaning: 'A test used more CPU time than the problem allows.' },
    { status: SubmissionResult.REAL_TIME_LIMIT_EXCEEDED, meaning: 'A test took too long by the clock, for example while waiting for input that never comes.' },
    { status: SubmissionResult.MEMORY_LIMIT_EXCEEDED, meaning: 'A test used more memory than the problem allows.' },
    { status: SubmissionResult.RUNTIME_ERROR, meaning: 'The program crashed or ended with a non-zero exit code.' },
    { status: SubmissionResult.COMPILE_ERROR, meaning: 'The code did not compile. Open the submission to read the compiler message.' },
    { status: SubmissionResult.SYSTEM_ERROR, meaning: 'The judge failed, not your code. Submit again, and contact an admin if it keeps happening.' },
]
</script>
