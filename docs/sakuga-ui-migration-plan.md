# Sakuga portal integration

## Approved visual scope

The user requests styling changes while retaining the existing layout. The reference is `Downloads/stitch_sakuga_online_judge_redesign (1)/screen.png` and `code.html`, with a later explicit requirement for white canvas and paper surfaces. Use Be Vietnam Pro, compact ink borders and shadows, restrained pink accents, and the original Sakuga reactions. The existing dark editor remains local to the editor. No fixture statistics, session counters or demo data belong in the application.

## Implemented controls

The complete upstream button, input, tabs, checkbox, toggle and progress files live in `public/sakuga-vfx`. Each has a source URL and SHA-256 record. They load as classic scripts and share the upstream core. `npm run sakuga:sync` refreshes the six files byte-for-byte; it requires a terminal with network access.

Shared `components/ui` adapters now use the actual controls across public and admin screens. This replaces the earlier integration that mainly attached core effects to native controls. Input and button adapters live in `components/sakuga`; checkbox, switch, tabs and progress adapters live at their existing shared import paths.

| Control | Application contract |
| --- | --- |
| Input | `.value`, composed `input`, forwarded `change`, controlled `v-model`, labels, validation, disabled, autocomplete and Vietnamese IME. Search retains its 250ms debounce and slash focus shortcut. |
| Button | Upstream primary/secondary controls, existing click handlers, disabled, icon content and form submission. `.done()` is explicit and only used after an API succeeds. Submit acceptance by the API is distinct from the eventual judge verdict. |
| Tabs | Upstream draws the strip; panel tabs update Reka state, retaining `forceMount` and editor drafts. SearchBar uses actual Sakuga tabs for All/Easy/Medium/Hard, emitting `update:difficulty` to the existing page filter handler. External model changes select quietly; responding to a user selection preserves the landing reaction. |
| Checkbox | `.checked`, `change`, mixed state, labels, required validation and custom form values. |
| Toggle | Complete painted artwork, `.checked`, `change`, labels, disabled and controlled updates. |
| Progress | `.set()` receives actual completed work divided by max. Unknown progress stays indeterminate. |

Only public CSS parts and `--sk-*` variables are styled. Vendor effects and artwork remain intact, including their original lavender and pink tones. Native fallbacks remain usable if script loading fails or required custom element APIs are unavailable.

## Components retained

Links and `asChild` retain their actual link semantics. Number/date/file inputs remain native because Sakuga input supports only text, email, search, url, tel and password. Manual/vertical tabs retain Reka. The upstream library has no select, dropdown, dialog, textarea or data table equivalents; those components retain Reka/native behavior. Select, dropdown, dialog, textarea, pagination arrows and badge carry a Sakuga skin (main.css) and core effects (lib/sakugaMotion.ts), described in DESIGN.md; data tables keep the portal's skin.

The toast stack retains queueing, loading and verdict states, countdown, pause, swipe and Undo. Upstream toast is a single-message control and cannot replace those contracts directly. Existing tooltips attach to arbitrary action buttons and sidebar links; upstream tooltip creates its own trigger. Native radio choices remain in contest registration. Slider and rating are not introduced because the application has no corresponding function. These are explicit remaining differences from using every upstream element.

## Verification and remaining checks

`upstreamIntegration.spec.ts` executes the actual six vendor files, testing controlled values, Unicode/IME, search debounce/focus/reset, form submission once, disabled state, explicit completion, retained tab panel state, mixed checkbox form values, painted toggle state and progress updates. Canvas and ElementInternals are mocked, and animation frames are stepped through the original core. These tests establish integration behavior, not visual acceptance.

Run:

```sh
npm run type-check
NODE_OPTIONS=--no-experimental-webstorage npm test
npm run build-only
npm run size:check
```

The initial-JS size checker counts classic scripts in `index.html` as well as the Vite manifest closure. Admin and Monaco remain lazy chunks.

The current sandbox denies local server binding and headless Chrome startup. Real pointer/touch input, Tab/arrow navigation through Shadow DOM and dialogs, desktop/390px overflow, actual FormData, and frame sheets with the Sakuga skill's `look.mjs` have **not** been verified. Browser acceptance remains outstanding; a successful build or DOM test is not evidence that those checks passed.
