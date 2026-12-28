<template>
    <div class="flex flex-col gap-6">
        <PageHeader
            title="Reset password"
            :description="token ? 'Choose a new password. You will be signed out on every device.' : 'For accounts that sign in with a username and password.'"
        />

        <form v-if="token" class="flex w-full max-w-md flex-col gap-5 manga-panel rounded-xl border border-border bg-card p-5 sm:p-6" novalidate @submit.prevent="setPassword">
            <div class="flex flex-col gap-2">
                <Label for="reset-new-password">New password</Label>
                <Input id="reset-new-password" v-model="newPassword" type="password" autocomplete="new-password" aria-describedby="reset-password-hint" :disabled="busy" @keydown.enter.prevent="setPassword" />
                <p id="reset-password-hint" class="text-sm text-muted-foreground">At least 8 characters with letters and digits.</p>
            </div>
            <div class="flex flex-col gap-2">
                <Label for="reset-confirm-password">Confirm new password</Label>
                <Input id="reset-confirm-password" v-model="confirmPassword" type="password" autocomplete="new-password" :disabled="busy" @keydown.enter.prevent="setPassword" />
            </div>
            <div v-if="error" role="alert" class="flex flex-col items-start gap-1 text-sm text-destructive-ink">
                <p>{{ error }}</p>
                <button v-if="linkDead" type="button" class="rounded-sm text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" @click="startOver">Ask for a new link</button>
            </div>
            <Button type="submit" class="self-start" :disabled="busy || !newPassword || !confirmPassword">
                {{ busy ? 'Saving…' : 'Set new password' }}
            </Button>
        </form>

        <div v-else-if="sentTo" role="status" class="flex w-full max-w-md flex-col gap-2 manga-panel rounded-xl border border-border bg-card p-5 sm:p-6">
            <h2 class="text-base font-semibold">Check your email</h2>
            <p class="text-sm text-ink-2">
                If an account with a password uses <b class="font-semibold break-all text-foreground">{{ sentTo }}</b>, a link is on its way. It works once, for 30 minutes.
            </p>
            <p class="text-sm text-ink-2">Nothing after a few minutes? Look in the spam folder. <ContactAdmin class="inline" /></p>
        </div>

        <form v-else class="flex w-full max-w-md flex-col gap-5 manga-panel rounded-xl border border-border bg-card p-5 sm:p-6" novalidate @submit.prevent="sendLink">
            <div class="flex flex-col gap-2">
                <Label for="reset-email">Email of your account</Label>
                <Input id="reset-email" v-model="email" type="email" autocomplete="email" :disabled="busy" @keydown.enter.prevent="sendLink" />
            </div>
            <p v-if="error" role="alert" class="text-sm text-destructive-ink">{{ error }}</p>
            <Button type="submit" class="self-start" :disabled="busy || !isValidEmail(email)">{{ busy ? 'Sending…' : 'Send reset link' }}</Button>
            <p class="text-sm text-ink-2">If you sign in with Google, there is no password here to reset. <ContactAdmin class="inline" /></p>
        </form>
    </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@/components/common/PageHeader.vue'
import ContactAdmin from '@/components/common/ContactAdmin.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useLoginPrompt } from '@/composables/useLoginPrompt'
import { useToast } from '@/composables/useToast'
import { ROUTE_PATH } from '@/constants/routePath'
import { getErrorCode, getErrorMessage } from '@/lib/errorMessage'
import { formatWait } from '@/lib/retryAfter'
import { retryAfterSeconds } from '@/lib/submitErrors'
import { isValidEmail, isValidPassword } from '@/lib/userValidators'
import authService from '@/services/authService'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const { triggerToast } = useToast()

const token = ref('')
const email = ref('')
const sentTo = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const busy = ref(false)
const error = ref('')
const linkDead = ref(false)

// The link carries its token in the fragment, which browsers send to no server. Take it out of the address bar at once,
// so it does not stay in the history. Watched: a second link opened in the same tab changes only the fragment.
watch(() => route.hash, (hash) => {
    const found = new URLSearchParams(hash.slice(1)).get('token')
    if (!found) return
    startOver()
    token.value = found
    void router.replace({ path: ROUTE_PATH.RESET_PASSWORD })
}, { immediate: true })

function startOver() {
    token.value = ''
    sentTo.value = ''
    error.value = ''
    linkDead.value = false
}

function failure(e: unknown, fallback: string): string {
    const wait = retryAfterSeconds(e, 0)
    return wait ? `Too many reset requests. Try again in ${formatWait(wait)}.` : getErrorMessage(e, fallback)
}

async function sendLink() {
    if (busy.value || !isValidEmail(email.value)) return
    busy.value = true
    error.value = ''
    try {
        await authService.requestPasswordReset(email.value.trim())
        sentTo.value = email.value.trim()
    } catch (e: unknown) {
        error.value = failure(e, "Couldn't send the link. Check your connection and try again.")
    } finally {
        busy.value = false
    }
}

async function setPassword() {
    if (busy.value || !newPassword.value || !confirmPassword.value) return
    error.value = ''
    linkDead.value = false
    if (!isValidPassword(newPassword.value)) {
        error.value = 'The password needs at least 8 characters with letters and digits.'
        return
    }
    if (newPassword.value !== confirmPassword.value) {
        error.value = 'New password and confirmation do not match.'
        return
    }
    busy.value = true
    try {
        await authService.confirmPasswordReset(token.value, newPassword.value)
        triggerToast('Password changed. Log in with the new one.', 'success')
        await router.push(ROUTE_PATH.PROBLEM)
        if (!authStore.isAuthenticated) useLoginPrompt().request()
    } catch (e: unknown) {
        linkDead.value = getErrorCode(e) === 'PASSWORD_RESET_INVALID'
        error.value = failure(e, "Couldn't set the password. Check your connection and try again.")
    } finally {
        busy.value = false
    }
}
</script>
