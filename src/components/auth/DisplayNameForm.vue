<template>
    <form class="flex w-full max-w-md flex-col gap-5 manga-panel rounded-xl border border-border bg-card p-5 sm:p-6" @submit.prevent="save">
        <div class="flex flex-col gap-2">
            <Label for="display-name">Display name</Label>
            <Input id="display-name" v-model="name" maxlength="100" autocomplete="name" aria-describedby="display-name-hint" :disabled="saving" @keydown.enter.prevent="save" />
            <p id="display-name-hint" class="text-sm text-muted-foreground">Shown on your profile and on scoreboards. A change can take a few minutes to appear there.</p>
        </div>
        <p v-if="error" role="alert" class="text-sm text-destructive-ink">{{ error }}</p>
        <Button type="submit" class="self-start" :disabled="saving || !changed">{{ saving ? 'Saving…' : 'Save name' }}</Button>
    </form>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/composables/useToast'
import { getErrorMessage } from '@/lib/errorMessage'
import userService from '@/services/userService'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const { triggerToast } = useToast()

const name = ref(authStore.user?.name ?? '')
const saving = ref(false)
const error = ref('')
const changed = computed(() => !!name.value.trim() && name.value.trim() !== authStore.user?.name)

async function save() {
    if (saving.value || !changed.value) return
    saving.value = true
    error.value = ''
    try {
        const saved = name.value.trim()
        await userService.updateOwnName(saved)
        if (authStore.user) authStore.user = { ...authStore.user, name: saved }
        triggerToast('Name saved', 'success')
    } catch (e: unknown) {
        error.value = getErrorMessage(e, "Couldn't save your name. Check your connection and try again.")
    } finally {
        saving.value = false
    }
}
</script>
