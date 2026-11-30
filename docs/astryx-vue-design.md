# Astryx design principles in the My OJ Vue frontend

This implementation keeps Vue 3 and Reka UI. It adapts the semantic roles documented in [Astryx's Tailwind bridge](https://github.com/meta/astryx/blob/main/packages/core/src/tailwind-theme.css); it does not mount Astryx React components or claim to ship the official Neutral theme. The npm registry was unavailable during implementation, so the Astryx CLI did not run and no generated agent guidance is claimed.

## Token ownership

`src/assets/main.css` remains the single source of brand color values, verdict colors, typography and light/dark behavior. `src/assets/astryx-tokens.css` provides semantic aliases for Astryx body/surface/card/popover/text roles and a small geometry scale. All aliases resolve to the active My OJ theme; there is no second theme state.

The Astryx bridge cannot be imported wholesale: its `text-primary` means primary text, whereas this app's shadcn contract uses `primary` for an action color. The adapter deliberately maps only nonconflicting role names and preserves the existing utility contract.

- Canvas is distinct from content surfaces. Dark surfaces are lighter than the dark canvas.
- Muted surfaces group search controls, table headings and sample I/O.
- Sidebar uses its own neutral role; Cobalt indicates a selected destination or primary action.
- Overlay surfaces remain distinct and use the existing overlay shadow. Dark elevation uses tone and a hairline.
- Element radius is 8px, container radius is 12px and the small inner radius is 4px.
- Default controls are 40px; compact controls remain 32px. Expanded targets and focus indication remain available.
- Existing semantic verdict colors and their textual labels are preserved.

## UX priorities

The problem list pairs a work surface with a separate filter rail. The solve workspace keeps statement, source editor and verdict distinct without adding promotional content. Admin uses a quieter sidebar, a clearly separated topbar, bounded reading width and consistent search/table treatment. Problem forms align labels and helper text beside fields at wider widths and stack them on mobile.

No service, route, API, validation, authentication or permission behavior changes are part of this redesign. Existing component props, events and script blocks are preserved. Reka continues to own accessible menus, dialogs, tabs and mixed-state inputs. No React runtime or new animation dependency is introduced.

## Hallmark conventions

Avoid tracked capitals, eyebrows, decorative status dots, made-up metrics, gradients used as decoration and cards nested merely for appearance. Use the self-hosted product fonts. Keep lists as lists and tables as tables. Loading, empty, error and full states use existing data and actions. Motion accompanies state and has a reduced-motion alternative. The live verdict console and testcase ladder are the product's signature.

Run the existing type checker, tests, ESLint, production build and initial payload check. On Node 26, use `NODE_OPTIONS=--no-experimental-webstorage npm test` so jsdom supplies the browser storage API expected by the tests. Browser rendering must be verified separately; a static Hallmark report is not a screenshot or an accessibility certification.

## Implementation verification

The integrated change passes 115 test files / 845 tests, TypeScript checking, ESLint, production build and the initial-JS budget (375097 of 409600 gzip bytes). All modified Vue script blocks are byte-identical to the starting revision; only their presentation changed. Core text/action/focus contrast pairs were calculated for both themes and meet 4.5:1 for text and 3:1 for focus on the tested surfaces; this is not a full browser accessibility audit.

Hallmark static checks have no Floor failures or open Reflex findings. Existing copy and dynamic-label warnings require visual review; the browser render tier could not run because the sandbox blocks the dev server socket. Fresh-context source review found a dark drawer scrim issue, corrected to the shared light/dark scrim token. Final desktop/mobile screenshots and interactive browser verification remain outstanding.
