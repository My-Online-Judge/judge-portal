// Monaco from npm, bundled into the portal's own "monaco" chunk: no CDN, so the editor also loads on a LAN without
// internet. Only the languages the judge runs are registered (cpp also registers c).
// monaco-editor 0.56+ exposes its ESM through an exports map (./* -> ./esm/vs/*.js): the editor API, the editor's
// features, and one register module per language.
import * as monaco from 'monaco-editor/editor'
import 'monaco-editor/features/register.all'
import 'monaco-editor/languages/definitions/cpp/register'
import 'monaco-editor/languages/definitions/java/register'
import 'monaco-editor/languages/definitions/python/register'
import 'monaco-editor/languages/definitions/go/register'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import { loader } from '@guolao/vue-monaco-editor'

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }

// The code surface follows the supplied solve-workspace reference, independently
// of the application's light canvas. All colors still live in main.css.
const editorTokens = getComputedStyle(document.documentElement)
const color = (token: string) => editorTokens.getPropertyValue(`--editor-${token}`).trim()
monaco.editor.defineTheme('moj-workspace-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
        { token: 'comment', foreground: color('comment').replace('#', '') },
        { token: 'keyword', foreground: color('keyword').replace('#', '') },
        { token: 'type', foreground: color('type').replace('#', '') },
        { token: 'string', foreground: color('string').replace('#', '') },
        { token: 'number', foreground: color('type').replace('#', '') },
    ],
    colors: {
        'editor.background': color('background'),
        'editor.foreground': color('foreground'),
        'editorLineNumber.foreground': color('line-number'),
        'editorLineNumber.activeForeground': color('foreground'),
        'editorCursor.foreground': color('keyword'),
        'editor.lineHighlightBackground': color('background'),
    },
})

// Hand the bundled instance to the Vue wrapper, so its loader never fetches one.
loader.config({ monaco })
