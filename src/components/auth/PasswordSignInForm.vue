<template>
    <form class="flex flex-col gap-4" novalidate @submit.prevent="handleSubmit">
        <div class="flex flex-col gap-1.5">
            <Label for="username">Username</Label>
            <Input id="username" v-model="username" autocomplete="username" :disabled="loading" @keydown.enter.prevent="handleSubmit" />
        </div>
        <div class="flex flex-col gap-1.5">
            <Label for="password">Password</Label>
            <div class="relative">
                <Input
                    id="password"
                    v-model="password"
                    :type="showPassword ? 'text' : 'password'"
                    autocomplete="current-password"
                    class="pr-10"
                    :disabled="loading"
                    @keydown.enter.prevent="handleSubmit"
                />
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    class="absolute top-1/2 right-0.5 -translate-y-1/2 active:-translate-y-1/2"
                    :aria-label="showPassword ? 'Hide password' : 'Show password'"
                    :aria-pressed="showPassword"
                    @click="showPassword = !showPassword"
                >
                    <EyeOff v-if="showPassword" />
                    <Eye v-else />
                </Button>
            </div>
            <RouterLink :to="ROUTE_PATH.RESET_PASSWORD" class="w-fit rounded-sm text-sm text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" @click="emit('leave')">Forgot password?</RouterLink>
        </div>

        <!-- One message per API error, above the button; the typed username stays -->
        <div
            v-if="alert"
            role="alert"
            class="flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm leading-normal"
            :class="alertTone[alert.tone]"
        >
            <component :is="alert.icon" class="mt-px size-4 shrink-0" aria-hidden="true" />
            <span><b class="font-semibold">{{ alert.title }}</b> {{ alert.body }} <ContactAdmin v-if="alert.canContact" class="text-current underline" /></span>
        </div>

        <Button type="submit" size="lg" :variant="variant" class="w-full" :disabled="loading || !username || !password" :aria-busy="loading ? 'true' : undefined">
            <Loader2 v-if="loading" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {{ loading ? 'Signing in' : 'Sign in' }}
        </Button>
    </form>
</template>

<script setup lang="ts">
import { ref, type Component } from 'vue'
import { RouterLink } from 'vue-router'
import axios from 'axios'
import { CircleAlert, Eye, EyeOff, Loader2, ShieldAlert, Timer } from 'lucide-vue-next'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button, type ButtonVariants } from '@/components/ui/button'
import ContactAdmin from '@/components/common/ContactAdmin.vue'
import { ROUTE_PATH } from '@/constants/routePath'
import { formatWait } from '@/lib/retryAfter'
import { retryAfterSeconds } from '@/lib/submitErrors'
import authService from '@/services/authService'
import { useAuthStore } from '@/stores/auth'

/** Username and password sign-in, shared by the admin console's page and the header's dialog. */
defineProps<{ variant?: ButtonVariants['variant'] }>()
/** `leave`: the reader follows a link away, so a dialog around the form should close. */
const emit = defineEmits<{ 'signed-in': []; leave: [] }>()

const authStore = useAuthStore()
const username = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)

interface LoginAlert {
    tone: 'danger' | 'warn'
    icon: Component
    title: string
    body: string
    /** Offers the contact form inside the message: a ban is lifted only by an admin. */
    canContact?: boolean
}

const alertTone: Record<LoginAlert['tone'], string> = {
    danger: 'border-[color-mix(in_oklch,var(--destructive)_25%,transparent)] bg-destructive-soft text-destructive-ink',
    warn: 'border-[color-mix(in_oklch,var(--warning)_30%,transparent)] bg-warning-soft text-warning-ink',
}

// The API answers each sign-in failure with its own status: INVALID_CREDENTIALS is 401,
// RATE_LIMITED is 429 and ACCESS_BANNED is 403.
const ALERTS: Record<'invalid' | 'limited' | 'banned' | 'other', LoginAlert> = {
    invalid: {
        tone: 'danger',
        icon: CircleAlert,
        title: 'Username or password is incorrect.',
        body: 'Check both and try again.',
    },
    limited: {
        tone: 'warn',
        icon: Timer,
        title: 'Too many failed attempts.',
        body: 'Try again later.',
    },
    banned: {
        tone: 'danger',
        icon: ShieldAlert,
        title: 'Sign-in from this address or device is blocked.',
        body: 'Only an admin can remove the ban.',
        canContact: true,
    },
    other: {
        tone: 'danger',
        icon: CircleAlert,
        title: "Couldn't sign in.",
        body: 'Check your connection and try again.',
    },
}

const alert = ref<LoginAlert | null>(null)

const alertFor = (e: unknown): LoginAlert => {
    const status = axios.isAxiosError(e) ? e.response?.status : undefined
    if (status === 401 || status === 400) return ALERTS.invalid
    if (status === 429) {
        const wait = retryAfterSeconds(e, 0)
        return wait ? { ...ALERTS.limited, body: `Try again in ${formatWait(wait)}.` } : ALERTS.limited
    }
    if (status === 403) return ALERTS.banned
    return ALERTS.other
}

// Also called by Enter in a field: the painted input keeps its field in a shadow root, where Enter submits no form.
const handleSubmit = async () => {
    if (loading.value || !username.value || !password.value) return
    alert.value = null
    loading.value = true
    try {
        await authService.login(username.value.trim(), password.value)
        await authStore.fetchUser()
        // fetchUser keeps its own errors: signed in on the server, but the account could not be read.
        if (authStore.isAuthenticated) emit('signed-in')
        else alert.value = ALERTS.other
    } catch (e: unknown) {
        alert.value = alertFor(e)
    } finally {
        loading.value = false
    }
}
</script>
