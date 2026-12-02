<template>
    <div class="rich-content" v-html="safe" @click="followInternalLink"></div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { routerKey } from 'vue-router'
import { sanitizeHtml } from '@/lib/sanitize'
import { renderMath } from '@/lib/math'
import 'katex/dist/katex.min.css'

// Renders sanitized author HTML with the shared `.rich-content` typography
// (see main.css) so problem statements read the same as the tiptap editor.
const props = defineProps<{ html?: string | null }>()

const safe = computed(() => renderMath(sanitizeHtml(props.html)))
const router = inject(routerKey, undefined)

const followInternalLink = (event: MouseEvent) => {
    if (!router || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        !(event.target instanceof Element)) return

    const link = event.target.closest('a[href]')
    if (!(link instanceof HTMLAnchorElement) || (link.target && link.target.toLowerCase() !== '_self') ||
        link.hasAttribute('download') || !URL.canParse(link.href)) return

    const { origin, pathname, search, hash } = new URL(link.href)
    const current = window.location
    if (origin !== current.origin || (hash && pathname === current.pathname && search === current.search)) return

    const { base } = router.options.history
    if (base && pathname !== base && !pathname.startsWith(`${base}/`)) return
    const path = (pathname.slice(base.length) || '/') + search + hash
    if (!router.resolve(path).matched.length) return

    event.preventDefault()
    void router.push(path)
}
</script>
