# Sakuga VFX vendor files

Source: https://github.com/finktheartist/sakuga-vfx
License: MIT, Justin Finkelman (see LICENSE).

`button.js`, `input.js`, `tabs.js`, `checkbox.js`, `toggle.js` and `progress.js` are complete standalone upstream files, including their embedded shared core. The toggle includes its painted sprite sheet. Each adjacent `.source.json` records the source URL and SHA-256 of the saved bytes. Do not edit, split or bundle these files, including their effects.

From judge-portal, `npm run sakuga:sync` downloads all six original files byte-for-byte and updates their hashes. It requires network access. The script collects and validates all responses before replacing local files. Updating snapshots is intentional; run the integration tests and browser checks afterward.

`index.html` loads button, input and tabs with plain script tags. `src/lib/sakugaLoader.ts` deduplicates classic script loads for checkbox, toggle and progress. All scripts are served locally. Their first embedded core creates `window.SakugaFX`; later scripts reuse it.

## Application wiring

| Component | Vue integration | Listener / state |
| --- | --- | --- |
| Button | `src/components/sakuga/SakugaButton.vue`, shared `ui/button/Button.vue` | `click` reaches existing action handlers. `type=submit` uses upstream form submission. `done()` is exposed to callers; ProblemSubmit calls it after the submit API succeeds. |
| Input | `src/components/sakuga/SakugaInput.vue`, shared `ui/input/Input.vue` | Native composed `input` updates `v-model`; `change` is forwarded. IME commits after composition. `SearchBar.vue` emits `update:search` after 250 ms; `useSlashFocus` calls its exposed focus method. |
| Tabs | `src/components/ui/tabs/TabsList.vue`, `src/components/problem/SearchBar.vue` | Panel tabs update Reka's model and retain `forceMount`, IDs and editor state. SearchBar uses the upstream strip directly for All/Easy/Medium/Hard: `change.detail.value` emits `update:difficulty` to ProblemListPage. External filter resets update the `selected` attribute; accepting a user selection preserves the landing reaction. |
| Checkbox | `src/components/ui/checkbox/Checkbox.vue` | `change` reads `.checked` into `v-model`; the adapter also preserves native mixed state, validation and custom form values. |
| Toggle | `src/components/ui/switch/Switch.vue` | `change` reads `.checked` into `v-model`; prop changes update the painted toggle, label and disabled state. |
| Progress | `src/components/ui/progress/Progress.vue` | Real determinate values call `.set(value / max)`; unknown progress retains the indeterminate implementation. |

The adapters keep native fallbacks for unsupported browsers or script load failures. Links/asChild, specialized number/date/file inputs and vertical/manual tabs preserve their existing implementations. Upstream has no select, dialog, textarea or data table. The application toast queue and arbitrary tooltip triggers retain their existing behavior; they are not claimed to be upstream Sakuga components. Radio choices also remain native. No slider or rating is added where the application has no such function.

Skin changes belong in `src/assets/main.css`, using `--sk-*` and public CSS parts. The application canvas and paper surfaces are white. Shadows use upstream's lavender `#b8b3ff`, with the original `6px 7px 0` offset on controls. Upstream's drawn effects and painted toggle artwork remain unchanged. Enlarged button hit areas belong to the native shadow button so pointer input reaches the original press listeners; direct host clicks also activate that button exactly once.

## Verification

`src/components/sakuga/__tests__/upstreamIntegration.spec.ts` executes all six original files and checks data/event wiring. Its canvas, animation scheduling and ElementInternals are test substitutes. It does **not** validate native FormData or visual rendering in a browser.

Pointer/touch, keyboard navigation, desktop/390px overflow, native FormData and frame sheets from the skill's `look.mjs` still require real browser checks. See `docs/sakuga-ui-migration-plan.md` for the recorded scope and limitations.
