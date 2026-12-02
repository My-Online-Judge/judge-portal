import type { Ref } from 'vue'
import { useEventListener } from '@vueuse/core'

// "/" jumps to the target unless the user is already typing somewhere.
export function useSlashFocus(target: Ref<{ focus(): void } | null>) {
    useEventListener(window, 'keydown', (e: KeyboardEvent) => {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
        // Shadow DOM retargets the event to its host; inspect the composed path
        // so typing '/' inside a Sakuga input stays ordinary text input.
        if (e.composedPath().some((node) => node instanceof HTMLElement &&
            (node.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName)))) return
        if (!target.value) return
        e.preventDefault()
        target.value.focus()
    })
}
