<template>
  <!-- Admin renders its own full-height shell, no site Header/footer/max-width chrome. -->
  <RouterView v-if="isAdmin" />

  <div v-else class="flex min-h-screen flex-col bg-background text-foreground">
    <Header />

    <main class="mx-auto w-full max-w-[84rem] min-w-0 flex-1 px-4 py-6 md:px-6 md:py-8 lg:px-10">
      <RouterView />
    </main>

    <footer class="border-t border-[var(--ink-outline)] bg-card py-5 text-sm text-muted-foreground">
      <div class="mx-auto flex w-full max-w-[84rem] flex-wrap items-center justify-between gap-3 px-4 md:px-6 lg:px-10">
        <p class="inline-flex items-center gap-2"><span class="font-display text-base text-foreground">MOJ.</span><span class="h-4 border-l border-border" aria-hidden="true" />Practice, submit and get judged in real time.</p>
        <div class="flex flex-wrap items-center gap-4">
          <RouterLink :to="ROUTE_PATH.HELP" class="rounded-sm text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Help</RouterLink>
          <ContactAdmin />
        </div>
        <span class="font-mono text-xs text-muted-foreground">&lt; think. code. repeat. /&gt;</span>
      </div>
    </footer>
  </div>

  <Toaster />
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import Header from '@/components/layout/Header.vue'
import ContactAdmin from '@/components/common/ContactAdmin.vue'
import Toaster from '@/components/ui/toast/Toaster.vue'
import { useToast } from '@/composables/useToast'
import { isAdminPath } from '@/lib/adminPath'
import { ROUTE_PATH } from '@/constants/routePath'

const route = useRoute()
const router = useRouter()
const { triggerToast } = useToast()
const isAdmin = computed(() => isAdminPath(route.path))

// The API completes the Google login server-side and sends the browser back here
// with ?login=ok|failed. Report the outcome, drop the marker so a refresh doesn't
// repeat it, then return the user to the page they signed in from.
onMounted(() => {
    const params = new URLSearchParams(window.location.search)
    const login = params.get('login')
    if (!login) return

    params.delete('login')
    const query = params.toString()
    window.history.replaceState({}, '', window.location.pathname + (query ? `?${query}` : ''))

    const back = localStorage.getItem('loginRedirectUrl')
    localStorage.removeItem('loginRedirectUrl')

    if (login !== 'ok') {
        triggerToast('Login failed. Try again.', 'error')
        return
    }

    triggerToast('Signed in', 'success')
    if (back && back !== window.location.pathname + window.location.search) {
        router.replace(back)
    }
})
</script>
