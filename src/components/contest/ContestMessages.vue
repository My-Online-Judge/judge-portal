<template>
    <div v-if="!messages" class="flex flex-col items-center gap-3 py-10 text-center">
        <template v-if="error">
            <p role="alert" class="text-base text-ink-2">Couldn't load the announcements and questions.</p>
            <Button variant="outline" size="sm" @click="emit('changed')">Retry</Button>
        </template>
        <p v-else class="text-base text-ink-2" role="status">Loading…</p>
    </div>

    <div v-else class="flex flex-col gap-8">
        <section aria-labelledby="announcements-heading" class="flex flex-col gap-3">
            <h2 id="announcements-heading" class="text-base font-semibold text-foreground">Announcements</h2>
            <form v-if="canManage" class="flex flex-col gap-2" @submit.prevent="announce">
                <Label for="announcement-body">New announcement</Label>
                <Textarea id="announcement-body" v-model="announcement" rows="2" maxlength="4000" :disabled="busy" />
                <Button type="submit" size="sm" class="self-start" :disabled="busy || !announcement.trim()">Post to everyone</Button>
            </form>
            <p v-if="messages.announcements.length === 0" class="text-sm text-ink-2">No announcements yet.</p>
            <ul v-else class="m-0 flex list-none flex-col gap-3 p-0">
                <li v-for="a in messages.announcements" :key="a.id" class="flex items-start gap-3 rounded-lg border border-border px-4 py-3">
                    <div class="min-w-0 flex-1">
                        <p class="text-base break-words whitespace-pre-line text-foreground">{{ a.body }}</p>
                        <p class="mt-1 text-xs text-muted-foreground">{{ formatContestDate(a.createdAt) }}</p>
                    </div>
                    <Button v-if="canManage" variant="ghost" size="icon-sm" aria-label="Delete this announcement" :disabled="busy" @click="deleting = a.id">
                        <Trash2 class="size-4" aria-hidden="true" />
                    </Button>
                </li>
            </ul>
        </section>

        <section aria-labelledby="questions-heading" class="flex flex-col gap-3">
            <h2 id="questions-heading" class="text-base font-semibold text-foreground">Questions</h2>
            <form v-if="messages.canAsk && !canManage" class="flex flex-col gap-2" @submit.prevent="ask">
                <div class="flex flex-col gap-1.5">
                    <Label for="question-about">About</Label>
                    <Select v-model="about">
                        <SelectTrigger id="question-about" class="w-full sm:w-72"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem :value="WHOLE_CONTEST">The contest</SelectItem>
                            <SelectItem v-for="p in problems" :key="p.label" :value="p.label">{{ p.label }}. {{ p.title }}</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <Label for="question-body">Your question</Label>
                <Textarea id="question-body" v-model="question" rows="3" maxlength="2000" aria-describedby="question-hint" :disabled="busy" />
                <p id="question-hint" class="text-xs text-muted-foreground">
                    Only the organisers see it. If they publish the answer, everyone reads the question too, without your name.
                </p>
                <Button type="submit" size="sm" class="self-start" :disabled="busy || !question.trim()">Ask</Button>
            </form>
            <p v-if="messages.questions.length === 0" class="text-sm text-ink-2">
                {{ messages.canAsk || canManage ? 'No questions yet.' : 'No questions to show. Contestants can ask while the contest runs.' }}
            </p>
            <ul v-else class="m-0 flex list-none flex-col gap-3 p-0">
                <li v-for="q in messages.questions" :key="q.id" class="flex flex-col gap-2 rounded-lg border border-border px-4 py-3">
                    <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span class="font-semibold text-foreground">{{ q.problemLabel ? `Problem ${q.problemLabel}` : 'The contest' }}</span>
                        <span>{{ formatContestDate(q.askedAt) }}</span>
                        <span v-if="q.askedBy">by {{ publicName(q.askedBy) }}</span>
                        <Badge v-if="q.mine" variant="primary">Yours</Badge>
                        <Badge v-if="q.answer !== null && (canManage || q.mine)" variant="neutral">{{ q.published ? 'Everyone sees it' : 'Private answer' }}</Badge>
                    </p>
                    <p class="text-base break-words whitespace-pre-line text-foreground">{{ q.body }}</p>
                    <p v-if="q.answer !== null" class="border-l-2 border-primary pl-3 text-base break-words whitespace-pre-line text-ink-2">
                        <span class="sr-only">Answer: </span>{{ q.answer }}
                    </p>
                    <p v-else-if="!canManage" class="text-sm text-ink-2">Waiting for an answer.</p>

                    <template v-if="canManage">
                        <form v-if="answering === q.id" class="flex flex-col gap-2" @submit.prevent="sendAnswer(q.id)">
                            <Label :for="`answer-${q.id}`">Answer</Label>
                            <Textarea :id="`answer-${q.id}`" v-model="answer" rows="2" maxlength="2000" :disabled="busy" />
                            <div class="flex items-center gap-2">
                                <Checkbox :id="`publish-${q.id}`" v-model="publish" :disabled="busy" />
                                <Label :for="`publish-${q.id}`">Show the question and answer to everyone</Label>
                            </div>
                            <div class="flex gap-2">
                                <Button type="submit" size="sm" :disabled="busy || !answer.trim()">Send answer</Button>
                                <Button type="button" variant="ghost" size="sm" :disabled="busy" @click="answering = null">Cancel</Button>
                            </div>
                        </form>
                        <Button v-else variant="outline" size="sm" class="self-start" :disabled="busy" @click="startAnswer(q)">
                            {{ q.answer === null ? 'Answer' : 'Edit answer' }}
                        </Button>
                    </template>
                </li>
            </ul>
        </section>

        <ConfirmDialog :open="deleting !== null" title="Delete this announcement?" description="Contestants stop seeing it."
            confirm-label="Delete" tone="destructive" :busy="busy" @update:open="(v) => { if (!v) deleting = null }" @confirm="removeAnnouncement" />
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Trash2 } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import { useToast } from '@/composables/useToast'
import { formatContestDate } from '@/lib/contestTime'
import { getErrorMessage } from '@/lib/errorMessage'
import { publicName } from '@/lib/publicName'
import contestService from '@/services/contestService'
import type { ContestMessages, ContestProblemView, ContestQuestion } from '@/types/contest'

// The contest page owns the reading (it polls whichever tab is open); this shows it and writes. `changed` asks for a
// new read after a write.
const props = defineProps<{
    slug: string
    messages: ContestMessages | null
    error: boolean
    problems: ContestProblemView[]
    /** contest:update: posts announcements and answers questions. */
    canManage: boolean
}>()
const emit = defineEmits<{ changed: [] }>()

const { success: successToast, error: errorToast } = useToast()

const busy = ref(false)
/** One write at a time, so a double click sends once. What was typed stays when it fails. */
const write = async (call: () => Promise<unknown>, done: string, failed: string): Promise<boolean> => {
    if (busy.value) return false
    busy.value = true
    try {
        await call()
        successToast(done)
        emit('changed')
        return true
    } catch (err) {
        errorToast(getErrorMessage(err, failed))
        return false
    } finally {
        busy.value = false
    }
}

const announcement = ref('')
const announce = async () => {
    if (!announcement.value.trim()) return
    if (await write(() => contestService.announce(props.slug, announcement.value), 'Announcement posted', "Couldn't post it. Try again.")) announcement.value = ''
}
const deleting = ref<string | null>(null)
const removeAnnouncement = async () => {
    const id = deleting.value
    if (!id) return
    await write(() => contestService.removeAnnouncement(props.slug, id), 'Announcement deleted', "Couldn't delete it. Try again.")
    deleting.value = null
}

const WHOLE_CONTEST = 'contest'
const about = ref(WHOLE_CONTEST)
const question = ref('')
const ask = async () => {
    if (!question.value.trim()) return
    const label = about.value === WHOLE_CONTEST ? null : about.value
    if (await write(() => contestService.ask(props.slug, question.value, label), 'Question sent', "Couldn't send your question. Try again.")) question.value = ''
}

const answering = ref<string | null>(null)
const answer = ref('')
const publish = ref(false)
const startAnswer = (q: ContestQuestion) => {
    answering.value = q.id
    answer.value = q.answer ?? ''
    publish.value = q.published
}
const sendAnswer = async (id: string) => {
    if (!answer.value.trim()) return
    if (await write(() => contestService.answer(props.slug, id, answer.value, publish.value), 'Answer sent', "Couldn't send the answer. Try again.")) answering.value = null
}
</script>
