import { ref } from 'vue'

/** Makes a card take a dropped file. `dragging` is true while files are held over it. */
export function useFileDrop(accepts: () => boolean, onFile: (file: File) => void) {
    const dragging = ref(false)
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')

    const onDragOver = (e: DragEvent) => {
        if (!accepts() || !hasFiles(e)) return
        e.preventDefault()
        dragging.value = true
    }

    const onDragLeave = (e: DragEvent) => {
        const card = e.currentTarget as HTMLElement | null
        if (card && e.relatedTarget instanceof Node && card.contains(e.relatedTarget)) return
        dragging.value = false
    }

    const onDrop = (e: DragEvent) => {
        if (!dragging.value) return
        e.preventDefault()
        dragging.value = false
        const file = e.dataTransfer?.files?.[0]
        if (file) onFile(file)
    }

    return { dragging, onDragOver, onDragLeave, onDrop }
}
