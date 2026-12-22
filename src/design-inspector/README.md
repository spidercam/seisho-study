# Design inspector (Seisho Study)

In development (`pnpm dev`), press **Ctrl + Shift + D** to show or hide the inspector. If your browser reserves the shortcut, use a browser that passes it to the page. Choose **Pick**, hover and click a target. Escape cancels picking. Move the header to drag, use − to collapse, and navigate with Parent and Children.

Choose a single node or a matching selector before editing. Check the match count. Type CSS values, use suggestions (including Seisho Study semantic tokens from `src/app/globals.css`), drag numeric labels horizontally, or adjust a slider. Unit menus change the suffix without converting the number. Click **Linked** for individual sides or corners. **Design tokens** defaults to local scope; **Global** writes a `:root` override on this page, so nearer declarations (such as `.dark` or inline styles) can still win.

Use ↺ for one property and **Reset** for the current selector. The arrows undo and redo within this page session. **Preview off** temporarily suspends all edits. Hiding the panel keeps drafts applied. **Changes** lists differences and offers **CSS**, **Tokens**, or a **Prompt** with viewport, Tailwind CSS v4 breakpoints, and available component context. Review selectors before applying exports. **Clear all** removes this page's saved draft. No edit writes source files.

## Version 2–4 controls

- **Position & alignment**: X and Y edit CSS `left` and `top` offsets (bare numbers use pixels). Moving or aligning a `static` element also sets `position: relative`; Undo reverses the combined edit in one step. Alignment uses the parent's visible bounds and works best on untransformed containers. Rotation and flips use CSS `rotate` and `scale`.
- **Auto layout (v3/v4)**: 5-mode bar (block, vertical stack, horizontal stack, wrap, grid) and 9-point alignment matrix (including Space between distribution), inline gap and inline/block padding controls with a 4-side individual padding toggle, W/H sizing menus (fixed, hug contents / `fit-content`, fill container / `100%`, auto), **Ignore auto layout** (`position: absolute` toggle), and **Clip content** (`overflow`).
- **Compact Typography**: Font family, paired weight/size, paired line-height/letter-spacing, color swatch, and segmented text-align icons.
- **Appearance, Fill, Stroke & Effects**: Opacity as a percentage, Fill with Solid / Linear gradient switcher and separate color & alpha controls, visibility (`eye`) toggles on Fill/Stroke/Effects, header `+` actions for Stroke and Effects, and **Selection colors** swatches sampled from up to 400 elements in the selected subtree.
- **Canvas overlays**: Hold `Option`/`Alt` while hovering any element to see pixel distance guides relative to the selected element; hover/focus padding and gap controls to highlight live padding and gap regions on the page.
- **Keyboard & scrubbing**: `↑`/`↓` (`Shift` for 10×) in numeric inputs, `Shift`-drag on labels for 10× scrubbing, `Alt`+click on compact labels to reset, `Enter` / `Shift+Enter` for child/parent navigation, and `Cmd`/`Ctrl`+click in Pick mode to deep-select.
- **Panel ergonomics**: Manual Light/Dark theme toggle and Dock-to-right toggle in the header (persisted in `localStorage`).
- Lucide SVG data and license are bundled in `icons.js`. No icon package is required.

## Architecture and limits

- `next.config.ts` injects `./src/design-inspector/client.ts` via Next.js `instrumentationClientInject` only during `PHASE_DEVELOPMENT_SERVER` (`next dev`). Production builds (`next build`) exclude the inspector completely.
- `src/app/globals.css` excludes `src/design-inspector` from Tailwind scanning via `@source not "../design-inspector";`.
- `client.ts` mounts once after DOM ready, handles HMR/re-evaluation disposal (including async import races), keys drafts by `project: "seisho-study"` plus pathname and `?ed=meiji|taisho` edition variant (`design-inspector:v1` storage format), and forwards Next.js App Router transitions via `onRouterTransitionStart`.
- `index.js` manages a Shadow DOM panel, capture listeners, history, canvas overlays, and a constructed override stylesheet. `controls.js` renders the Figma-style inspector sections. `icons.js` bundles Lucide SVG icon data. `model.js` reads CSS, suggests local tokens, and formats exports. `theme.js` supplies light and dark styles.
- Panel listeners and animation frames stop on close; the shortcut and route tracking remain until disposal. Drafts use `localStorage` per origin, project, and page. Avoid storing secrets in CSS values.
- Authored declarations are best effort. Cross-origin sheets, cascade layers, specificity, dynamic states, and shorthand interactions can affect results. Hover fields for computed values. Inline `!important` styles may resist overrides. Structural selectors can drift after DOM changes. Picking operates in the current document, outside nested shadow roots and iframes.

## Removal

1. Clear drafts on each edited page if desired (or remove `design-inspector:v1` keys from `localStorage`).
2. Remove the `PHASE_DEVELOPMENT_SERVER` / `instrumentationClientInject` wiring from `next.config.ts`.
3. Remove `@source not "../design-inspector";` from `src/app/globals.css`.
4. Delete `src/design-inspector/`.
5. Restart `pnpm dev` and run `pnpm build`. Without the dev hook, any leftover `localStorage` drafts are inert.
