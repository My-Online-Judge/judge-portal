<template>
    <button
        type="button"
        :class="cn('inline-flex w-fit items-center rounded-sm text-sm text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', props.class)"
        @click="open = true"
    >Contact an admin</button>

    <Dialog v-model:open="open">
        <DialogContent class="sm:max-w-md">
            <DialogHeader>
                <DialogTitle>Contact an admin</DialogTitle>
                <DialogDescription>An admin reads this and answers you at the address you leave.</DialogDescription>
            </DialogHeader>
            <form class="flex flex-col gap-4" novalidate @submit.prevent="send">
                <div class="flex flex-col gap-1.5">
                    <Label :for="`${id}-message`">Message</Label>
                    <Textarea :id="`${id}-message`" v-model="message" maxlength="2000" :disabled="sending" />
                </div>
                <div class="flex flex-col gap-1.5">
                    <Label :for="`${id}-reply`">Email, or another way to reach you</Label>
                    <Input :id="`${id}-reply`" v-model="replyTo" maxlength="254" autocomplete="email" :disabled="sending" />
                </div>
                <p v-if="failure" role="alert" class="text-sm text-destructive-ink">{{ failure }}</p>
                <DialogFooter>
                    <Button type="button" variant="secondary" :disabled="sending" @click="open = false">Cancel</Button>
                    <Button type="submit" :disabled="sending || !message.trim() || !replyTo.trim()">
                        <Loader2 v-if="sending" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        Send message
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>
</template>

<script setup lang="ts">
import { ref, useId, type HTMLAttributes } from 'vue'
import { Loader2 } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/composables/useToast'
import { getErrorMessage } from '@/lib/errorMessage'
import { formatWait } from '@/lib/retryAfter'
import { retryAfterSeconds } from '@/lib/submitErrors'
import { cn } from '@/lib/utils'
import securityService from '@/services/securityService'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const { triggerToast } = useToast()
// The login page shows this twice while banned.
const id = useId()

const open = ref(false)
const message = ref('')
const replyTo = ref('')
const sending = ref(false)
const failure = ref('')

async function send() {
    if (sending.value) return
    sending.value = true
    failure.value = ''
    try {
        await securityService.sendContact({ message: message.value.trim(), replyTo: replyTo.value.trim() })
        message.value = ''
        open.value = false
        triggerToast('Message sent to the admins', 'success')
    } catch (err) {
        const wait = retryAfterSeconds(err, 0)
        failure.value = wait
            ? `You have sent several messages already. Try again in ${formatWait(wait)}.`
            : getErrorMessage(err, "Couldn't send the message. Check your connection and try again.")
    } finally {
        sending.value = false
    }
}
</script>
