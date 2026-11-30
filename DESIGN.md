---
name: My OJ
description: A focused programming workbench with Astryx semantic roles, neutral surfaces and a Cobalt action accent.
---

# My OJ design system

The UI is a working online judge, shared by contestants, problem setters and administrators. The defining experience is the live verdict console: the judge reports each testcase while the rest of the workspace stays readable. A table, form or statement leads each screen; there is no marketing hero or decorative dashboard.

## Foundation

Keep Vue 3, Tailwind v4, shadcn-vue and Reka UI. Apply Astryx's semantic role model through `src/assets/astryx-tokens.css` and preserve the existing shadcn utility names. This is an adaptation of Astryx design principles, not the React component runtime or a copy of the official Neutral theme. See `docs/astryx-vue-design.md` for the integration boundary.

`src/assets/main.css` owns actual color values and the active light/dark theme. The theme is selected before paint using `data-theme`, with the existing system/light/dark preference. Never introduce a second theme toggle or a runtime stylesheet from a CDN.

## Surfaces and color

- **Canvas** (`background`): the neutral space around work surfaces. Light canvas is cooler and darker than the reading surface.
- **Content** (`card`): statement, editor, forms and data surfaces; slightly brighter than canvas in light mode, lighter than canvas in dark mode.
- **Recessed** (`muted`): search toolbars, table heads, sample input/output and hovered rows.
- **Floating** (`popover`): menus, dialogs, tooltips and toasts. Only a floating surface needs the overlay shadow.
- **Navigation** (`sidebar`): a neutral rail distinguished from the content canvas.
- **Action** (`primary`): Cobalt, reserved for primary action, active selection, links and keyboard focus.

Use foreground, secondary ink and muted foreground to establish text hierarchy. Status elsewhere uses success, warning or destructive. Verdict color belongs to the corresponding verdict only; always pair it with a name or icon. Keep the existing vocabulary for Accepted, Wrong Answer, time/memory limits, runtime/compile/system errors, partial, pending and judging.

No gradients for decoration, chromatic glows or noise backgrounds. Skeleton motion and existing functional progress treatments must respect reduced motion.

## Typography

Keep self-hosted fonts with Vietnamese support:

- Familjen Grotesk 600 for page h1 and the MOJ wordmark.
- IBM Plex Sans for interface text, navigation, labels and problem statements.
- JetBrains Mono for source code, sample I/O, identifiers, permission keys and testcase numbers.

Use the existing compact 1.2 type scale. Body statements use 16px with comfortable line-height. Working UI uses 14px and secondary labels use 12px; editable fields are 16px on mobile. Column numbers use tabular figures. Labels are sentence case and untracked. Headings have one color and weight, wrap naturally and never overflow their grid track.

## Layout

Client header, main and footer share a centered 84rem maximum width. Gutters grow at larger displays; small screens keep 16px gutters. Public navigation remains a topbar with a mobile drawer. Problem lists have a primary work region and a narrower topic/contest rail; the rail reflows into the existing mobile order.

The solve screen keeps two resizable panes on desktop and Problem/Code/Result views on phones. Preserve editor state, draft recovery, Run/Submit, keyboard shortcuts, focus mode, contest restrictions and streamed verdict behavior. A focused workspace remains in-page so dialogs and menus stay visible.

Admin keeps its existing 232px sidebar, 56px compact rail and mobile drawer. The topbar and navigation are visually distinct from the neutral canvas. Routed content is centered and capped at 84rem. Repeated pages use consistent page headers, filter toolbars, table density and form section spacing.

Use a 4px spacing scale: 8px inside a small group, 12–16px between controls, 24px between related sections and 32px between major regions. Dense admin forms may use a responsive label rail; mobile stacks labels and fields. Do not add wrappers just to produce another card.

## Geometry and controls

Use 4px inner, 8px element and 12px container radii. Default button/input/select height is 40px, compact controls 32px; retain the expanded effective hit targets. Page-level size overrides are permitted where the solve workspace genuinely needs compact density.

Buttons have one primary treatment, a bordered secondary, a quiet ghost and the existing destructive variant. Preserve variants, `asChild`, links, native form behavior and disabled/loading semantics. Focus is an immediate 2px outline; it never depends on an animated shadow.

Inputs have a visible label, constant-width border, meaningful validation and a 16px mobile font. Their value, type, autocomplete, aria attributes and event wiring must survive styling changes. Reka remains responsible for keyboard interaction and focus in menus, dialogs and tabs.

Tables have sentence-case heads on a muted background, horizontal rules, right-aligned numeric values and visible row actions. Wide admin tables scroll within their own container. Client problem rows retain the existing mobile list presentation. Stat strips show real data directly without icon tiles or invented trends.

## Motion and state

Motion supports a state change rather than introducing a page. Keep 120ms micro and 220ms short transitions and preserve the existing toast behavior. All overlays, progress, reveal, spinner and pulse treatments have reduced-motion fallbacks. Do not animate width, height, top or left, and never use transition-all.

Every region retains its existing loading, empty, error, retry and full behavior. Toasts keep stacking, pause, action, countdown, retry and Undo; do not substitute a single visual notification for their engine. API acceptance and the final judging verdict remain separate states.

## Quality checks

Keep the existing behavior and design tests. Do not remove tests to accommodate the redesign. Run type-check, tests, lint, production build and the 400 KiB initial-JS check. Admin, Monaco and KaTeX remain lazy. Verify keyboard, touch, 390px/mobile, tablet, desktop and both themes in a browser when available; static analysis alone is not a visual pass.
