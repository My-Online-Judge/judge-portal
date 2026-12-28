<template>
    <!-- The action matrix of the contest enrollment design §5.2: what a viewer can do with a contest right now.
         Text plus one icon for a state, one control for an action; the page decides which control is its primary. -->
    <span v-if="state" data-test="enrollment-action" class="inline-flex flex-wrap items-center gap-2">
        <template v-if="state === 'login'">
            <Button variant="outline" :size="size" @click="loginPrompt.request()">Log in to register</Button>
        </template>

        <template v-else-if="state === 'register'">
            <Button :variant="primary ? 'default' : 'outline'" :size="size" :disabled="busy" @click="register">
                <UserPlus class="size-4" aria-hidden="true" />
                Register
            </Button>
            <Dialog :open="asking" @update:open="(v) => { if (!busy) asking = v }">
                <DialogContent class="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Contest password</DialogTitle>
                        <DialogDescription>The organisers gave it to the contestants.</DialogDescription>
                    </DialogHeader>
                    <form class="flex flex-col gap-3" novalidate @submit.prevent="registerWithPassword">
                        <Label :for="passwordId">Password</Label>
                        <Input :id="passwordId" v-model="password" type="password" autocomplete="off" maxlength="64" :disabled="busy"
                            @keydown.enter.prevent="registerWithPassword" />
                        <p v-if="passwordError" role="alert" class="text-sm text-destructive-ink">{{ passwordError }}</p>
                        <DialogFooter>
                            <Button type="submit" :disabled="busy || !password">Register</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </template>

        <template v-else-if="state === 'registered'">
            <span class="inline-flex items-center gap-1.5 text-sm font-medium text-success-ink">
                <Check class="size-4" aria-hidden="true" />Registered
            </span>
            <Button v-if="contest.phase === 'UPCOMING' && contest.enrollment !== 'INVITE'" variant="ghost" :size="size" :disabled="busy" @click="confirming = true">
                Withdraw
            </Button>
            <Button v-else-if="contest.phase === 'RUNNING'" :variant="primary ? 'default' : 'outline'" :size="size" as-child>
                <RouterLink :to="enterTo">Enter</RouterLink>
            </Button>
            <ConfirmDialog v-model:open="confirming" title="Withdraw from this contest?"
                description="You can register again until the contest ends." confirm-label="Withdraw" tone="neutral"
                :busy="busy" @confirm="withdraw" />
        </template>

        <template v-else-if="state === 'enter'">
            <Button :variant="primary ? 'default' : 'outline'" :size="size" as-child>
                <RouterLink :to="enterTo">Enter</RouterLink>
            </Button>
        </template>

        <template v-else-if="state === 'standings'">
            <Button variant="outline" :size="size" as-child>
                <RouterLink :to="`${ROUTE_PATH.CONTESTS}/${contest.slug}?tab=standings`">Standings</RouterLink>
            </Button>
        </template>
    </span>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { RouterLink } from 'vue-router'
import { isAxiosError } from 'axios'
import { Check, UserPlus } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import contestService from '@/services/contestService'
import { useAuthStore } from '@/stores/auth'
import { useLoginPrompt } from '@/composables/useLoginPrompt'
import { useToast } from '@/composables/useToast'
import { isPrivate, needsRegistration } from '@/lib/contestEnrollment'
import { getErrorCode, getErrorMessage } from '@/lib/errorMessage'
import { formatWait, parseRetryAfter } from '@/lib/retryAfter'
import { ROUTE_PATH } from '@/constants/routePath'
import type { ContestEnrollment, ContestPhase, ContestStatus, EnrollmentState } from '@/types/contest'

/** What the action needs to know about a contest: a list row or the detail both have it. */
export interface EnrollmentActionContest {
    slug: string
    phase: ContestPhase
    status: ContestStatus
    enrollment: ContestEnrollment
    enrolled: boolean
    /** When known, "Enter" opens problem A instead of the contest page. */
    problems?: { label: string }[]
}

const props = withDefaults(defineProps<{
    contest: EnrollmentActionContest
    size?: 'sm' | 'default'
    /** The page's one filled control: Register (or Enter) is filled instead of outlined. */
    primary?: boolean
}>(), { size: 'default', primary: false })

const emit = defineEmits<{ changed: [state: EnrollmentState] }>()

const authStore = useAuthStore()
const loginPrompt = useLoginPrompt()
const { error: errorToast } = useToast()

const busy = ref(false)
const confirming = ref(false)

type State = 'login' | 'register' | 'registered' | 'enter' | 'standings' | null

const state = computed<State>(() => {
    const c = props.contest
    // A private contest shows its standings to its own contestants only.
    if (c.phase === 'ENDED') return isPrivate(c.enrollment) && !c.enrolled ? null : 'standings'
    if (needsRegistration(c.enrollment)) {
        if (c.enrolled) return 'registered'
        if (c.enrollment === 'INVITE') return null // only an admin sees it without being in
        if (!authStore.user) return 'login'
        return 'register'
    }
    return c.phase === 'RUNNING' ? 'enter' : null
})

const enterTo = computed(() => {
    const first = props.contest.problems?.[0]
    return first
        ? `${ROUTE_PATH.CONTESTS}/${props.contest.slug}/problems/${first.label}`
        : `${ROUTE_PATH.CONTESTS}/${props.contest.slug}`
})

const call = async (fn: () => Promise<{ data: { data: EnrollmentState } }>, fallback: string) => {
    if (busy.value) return
    busy.value = true
    try {
        const res = await fn()
        emit('changed', res.data.data)
    } catch (error) {
        errorToast(getErrorMessage(error, fallback))
    } finally {
        busy.value = false
    }
}

const passwordId = useId()
const asking = ref(false)
const password = ref('')
const passwordError = ref('')
const register = () => {
    if (props.contest.enrollment !== 'PASSWORD') return call(() => contestService.enroll(props.contest.slug), "Couldn't register you")
    password.value = ''
    passwordError.value = ''
    asking.value = true
}
/** Refusals show in the dialog, next to the field they are about. */
const registerWithPassword = async () => {
    if (busy.value || !password.value) return
    busy.value = true
    passwordError.value = ''
    try {
        const res = await contestService.enroll(props.contest.slug, password.value)
        asking.value = false
        emit('changed', res.data.data)
    } catch (error) {
        passwordError.value = getErrorCode(error) === 'CONTEST_PASSWORD_LOCKED' && isAxiosError(error)
            ? `Too many wrong passwords. Try again in ${formatWait(parseRetryAfter(error.response?.headers?.['retry-after'], 900))}.`
            : getErrorMessage(error, "Couldn't register you. Try again.")
    } finally {
        busy.value = false
    }
}
const withdraw = async () => {
    await call(() => contestService.withdraw(props.contest.slug), "Couldn't withdraw your registration")
    confirming.value = false
}
</script>
