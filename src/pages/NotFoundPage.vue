<template>
    <div class="mx-auto flex max-w-2xl min-w-0 flex-col items-start gap-4 manga-panel rounded-xl border border-border bg-card p-6 sm:p-10">
        <h1 class="font-display text-2xl text-foreground">Page not found</h1>
        <p class="max-w-[52ch] text-base text-muted-foreground">
            Nothing lives at this address. Check it for a typo, or start again from the {{ inAdmin ? 'dashboard' : 'problem list' }}.
        </p>
        <p class="text-sm text-muted-foreground">Error 404</p>
        <Button as-child variant="outline">
            <RouterLink :to="inAdmin ? ROUTE_PATH.ADMIN : ROUTE_PATH.PROBLEM">{{ inAdmin ? 'Go to dashboard' : 'Go to problems' }}</RouterLink>
        </Button>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Button } from '@/components/ui/button'
import { ROUTE_PATH } from '@/constants/routePath'
import { isAdminPath } from '@/lib/adminPath'

const route = useRoute()
const inAdmin = computed(() => isAdminPath(route.path))
</script>
