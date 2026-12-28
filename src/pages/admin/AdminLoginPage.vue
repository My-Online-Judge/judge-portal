<template>
    <div class="flex min-h-screen items-start justify-center bg-background px-4 py-12 sm:items-center">
        <div class="flex w-full max-w-md flex-col gap-6 manga-panel rounded-xl border border-border bg-card p-6 sm:p-8">
            <div class="flex items-center gap-2.5">
                <b class="font-display text-base">MOJ</b>
                <Badge variant="neutral" class="h-5">Admin</Badge>
            </div>
            <div>
                <h1 class="min-w-0 text-2xl leading-tight font-semibold tracking-tight">Sign in to the admin console</h1>
                <p class="mt-1 text-sm text-muted-foreground">
                    For teachers and admins.
                    <template v-if="returnLabel">Afterwards you'll return to <b class="font-semibold text-foreground">{{ returnLabel }}</b>.</template>
                </p>
            </div>

            <PasswordSignInForm @signed-in="router.replace(redirectTarget)" />

            <RouterLink
                :to="ROUTE_PATH.PROBLEM"
                class="mx-auto inline-flex items-center gap-1.5 rounded-sm text-sm text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                <ArrowLeft class="size-3.5" aria-hidden="true" />
                Back to problems
            </RouterLink>
            <ContactAdmin class="mx-auto" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ArrowLeft } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge'
import PasswordSignInForm from '@/components/auth/PasswordSignInForm.vue'
import ContactAdmin from '@/components/common/ContactAdmin.vue'
import { ROUTE_PATH } from '@/constants/routePath'

const router = useRouter()
const route = useRoute()

const redirectTarget = computed(() => {
    const raw = route.query.redirect
    return typeof raw === 'string' && raw ? raw : ROUTE_PATH.ADMIN
})

// Names the page the redirect returns to, e.g. "Admin › Users".
const PAGE_NAMES: Record<string, string> = {
    AdminDashboard: 'Dashboard',
    AdminProblems: 'Problems',
    AdminProblemCreate: 'Problems',
    AdminProblemDetail: 'Problems',
    AdminJudgeServers: 'Judge servers',
    AdminRoles: 'Roles',
    AdminPermissions: 'Permissions',
    AdminUsers: 'Users',
    AdminSecurity: 'Security',
    AdminLanguages: 'Languages',
    AdminAudit: 'Audit log',
}
const returnLabel = computed(() => {
    if (typeof route.query.redirect !== 'string' || !route.query.redirect) return ''
    try {
        const name = PAGE_NAMES[String(router.resolve(redirectTarget.value).name ?? '')]
        return name ? `Admin › ${name}` : ''
    } catch {
        return ''
    }
})
</script>
