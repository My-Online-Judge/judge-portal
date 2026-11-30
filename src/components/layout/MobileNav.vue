<template>
    <DialogRoot v-model:open="open">
        <DialogTrigger as-child>
            <Button variant="ghost" size="icon-sm" class="-ml-1.5 md:hidden" aria-label="Open menu">
                <Menu />
            </Button>
        </DialogTrigger>
        <DialogPortal>
            <DialogOverlay
                class="fixed inset-0 z-50 bg-[var(--scrim)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
            <DialogContent aria-label="Navigation" :aria-describedby="undefined"
                class="fixed inset-y-0 left-0 z-50 flex h-full w-72 max-w-[85vw] flex-col gap-2 border-r border-border bg-card p-4 shadow-[var(--shadow-overlay)] outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none">
                <DialogTitle class="sr-only">Navigation</DialogTitle>
                <div class="flex h-10 items-center gap-2 pl-3">
                    <RouterLink to="/problems" class="flex min-h-11 items-center rounded-sm"
                        aria-label="My Online Judge, problems" @click="open = false">
                        <span class="font-display text-lg text-foreground">MOJ<span class="text-[var(--sakura)]">.</span></span>
                    </RouterLink>
                    <DialogClose as-child>
                        <Button variant="ghost" size="icon-sm" class="ml-auto" aria-label="Close menu">
                            <X />
                        </Button>
                    </DialogClose>
                </div>
                <nav aria-label="Main" class="flex flex-col">
                    <RouterLink v-for="item in items" :key="item.to" :to="item.to"
                        class="relative flex min-h-11 items-center gap-2.5 rounded-md px-3 text-sm font-medium text-ink-2 transition-colors motion-reduce:transition-none hover:bg-muted hover:text-foreground"
                        active-class="bg-primary-soft !text-info-ink after:absolute after:inset-y-0 after:left-0 after:w-0.5 after:bg-primary" @click="open = false">
                        <component :is="item.icon" class="size-4 shrink-0" aria-hidden="true" />
                        {{ item.label }}
                    </RouterLink>
                </nav>
            </DialogContent>
        </DialogPortal>
    </DialogRoot>
</template>

<script setup lang="ts">
import { ref, watch, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { useMediaQuery } from '@vueuse/core'
import { Menu, X } from 'lucide-vue-next'
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, DialogTrigger } from 'reka-ui'
import { Button } from '@/components/ui/button'

// Header's navItems: the sheet shows exactly what the desktop nav shows.
defineProps<{
    items: { to: string; label: string; icon: Component }[]
}>()

const open = ref(false)
// Close on any navigation, including the back button; a tap on the current page's link closes it too.
const route = useRoute()
watch(() => route.fullPath, () => (open.value = false))
// From md the desktop nav shows, so a sheet left open would be a second "Main" navigation landmark: close it.
const isMd = useMediaQuery('(min-width: 768px)')
watch(isMd, (md) => {
    if (md) open.value = false
})
</script>
