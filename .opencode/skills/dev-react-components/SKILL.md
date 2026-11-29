---
name: dev-react-components
description: Component rules for the web app in the React Compiler era — purity, memoization, context, the shared control library, and kovar's UI conventions (side panels, cards as files). Use when writing or changing React components.
---

# React components

`packages/web` compiles with the React Compiler (`babel-plugin-react-compiler`, target 19). The
Compiler memoizes components, hooks, values and callbacks for you — as long as render is pure.

## When to use

- Writing a new view or component, or changing props, context, or controls of an existing one.

## Rules

### Render is pure

✅ Render reads props, state, context and computes. Same inputs, same output.
❌ Reading/writing `ref.current`, `Date.now()`/`Math.random()` for output, mutating props or state,
`localStorage` writes, starting requests. (Lint: `react/purity`, `react/refs`, `react/immutability`.)

✅ Need "now"? `useNow(ms)`. Need something from the DOM? Measure it in a layout effect or hook.

### Let the Compiler memoize

✅ Plain functions and values in components. The Compiler caches them.
❌ New `useMemo`/`useCallback`/`memo` "for performance". Keep an existing one only when lint's
`preserve-manual-memoization` is happy with it; otherwise delete it.
✅ Inline objects/arrow props are fine (react-perf `jsx-no-new-*` rules are off on purpose).

### Components are defined at module level

❌ Declaring a component inside another component (it remounts every render). Render props and
handlers that *return JSX* are fine (`no-unstable-nested-components` with `allowAsProps`).

### Keys are identities

✅ `key={item.id}`, `key={path}`. Index keys only for fixed, positional, never-reordered cells —
with a disable comment saying so.
✅ Use `key` to reset a subtree when its identity changes (`<TextFile key={ws + path} …/>`) instead of
resetting state in effects.

### Context

✅ One provider value per concern. Keep rarely-changing actions separate from fast-changing values
when a context feeds many consumers; the Compiler memoizes the value object when its inputs don't
change. ❌ `value={{ … }}` built from values that change every render (`jsx-no-constructed-context-values`).

### Controls: premium components only

✅ Everything interactive comes from `src/components/`: `Button`/`IconButton`/`TextButton`/`ButtonLink`,
`TextInput`/`TextArea`/`TitleInput`/`Field`, `Select`, `PersonSelect`, `TagInput`, `DatePicker`,
`Toggle`/`Segmented`/`PillToggle`, `Popover`, `CodeEditor`, and `useConfirm()`/`useToast()` from
`Dialog`. Missing one? Build it there, themed, then use it.
❌ Raw `<input>`, `<button>`, `<select>`, `<textarea>`, native date inputs, `window.confirm/alert/prompt`,
plain modals.

### kovar UI conventions

- **Spacing comes from one scale:** `--sp-1`…`--sp-7` = 4 · 8 · 12 · 16 · 24 · 32 · 48 px
  (`kovar.css` `:root`). Gaps use the classes `.g4 .g8 .g12 .g16 .g24` (`.g2 .g6 .g10 .g20` are
  aliases of the step above or below) or `var(--sp-n)`; never a raw px gap in CSS or `style`.
  Paddings and margins too (`padding:var(--sp-2) var(--sp-3)`, `marginTop: 'var(--sp-2)'`). The
  only raw px left are 1–2 px optical nudges and measured offsets (the editor's 56 px handle
  gutter, the palette's 88 px top, the 21 px label-height nudge).
- **Controls line up: two heights only.** Every input, select and button is `--ctl` (36 px; 40 on
  touch) or `--ctl-s` (32 px; 36 on touch): `.input`/`.select`/`.btn` or `.compact`/`.btn-sm`. A field
  and a button in one row use the same size (a `compact` input with a `size="sm"` button). A row of
  `Field`s (label, control, help) is `row … fields` (top-aligned), so help under one field never
  pushes its neighbour's control down. Never a raw `height` on a control.
- **Every page takes the whole width of the window.** Never a `max-width` (CSS or `style`) on a
  `.page` or its main container; long text wraps, lists and grids grow. Only small things (a dialog,
  a menu, a chip) have a width.
- **Every page is built from the shared layout components, never by hand:**
  `Page` (the frame: `bar`, the body, an optional side `panel`, something floating `over` it) ·
  `PageBar` (the header, the same three lines everywhere: `path` + `tags` with the page's tools on
  the right; the `title` + `sub` with `aside` on the right; `main` across the page for filters, tabs
  or a banner) · `PageBody` (under the bar: it scrolls, or with `columns` holds `PageColumn`s that
  each scroll). A page's title, lede, filters and main actions live in its `PageBar`, not in its
  body; the bar never scrolls and the page itself never scrolls (from 600 px of pane up — the chat
  beside a page included); on a phone the page scrolls as one. Adjust a page with its own classes
  on these components (`className`), not with a new frame. Underneath they use the classes in
  `kovar.css` "Screen layout" (`.l-screen`, `.l-fill`, `.l-scroll`): a page's own column split goes in
  its `@container zmain (min-width:600px)` block (`min-height:0` on every child that scrolls), media
  is sized from the height it gets (`container-type:size` + `cqh`, as the piece's cut is). Never
  `100vh`/`100dvh` arithmetic for a panel's height.
- Every video plays in `components/VideoPlayer` (Kovar's controls, a scrubbable timeline), never
  a bare `<video controls>`; thumbnails stay plain `<video muted>` frames.
- A new piece, a file, a sprint or a memory opens in a **side panel** beside the list (split view),
  never a modal. Esc closes it (`usePanelEscape`), ⌘↵ submits a draft. A piece is its own page.
- **A piece's text is its pages**, in the page editor (`studio/PageEditor.tsx`: versioned saves, a
  conflict offers "keep mine / take theirs"). Never a "Description" box. Studio data is written only
  through the studio API (role-checked, recorded, announced live).
- Pages and editors are uncontrolled (Milkdown, CodeMirror): remount with a `key` to load new
  content; don't push props into them.
- A workspace without a studio shows the setup (`studio/StudioSetup.tsx`): what a new studio needs
  is asked there, in plain words, with everything changeable later in Studio settings.
- Accessibility: every icon-only button has a `label`; lists use `role="listbox"/"option"` with
  `aria-selected`; keep jsx-a11y rules green.

### Text: `t()`, never literals

✅ `<Button>{t('common.save')}</Button>`, `aria-label={t('shell.chatDock.popOutChat')}`,
`toast(t('settings.orgCard.organizationSaved'))`. Add the English text to `src/locales/en.json` under
`<folder>.<file>.<what>`; reuse `common.*` for everyday words. Values go in `{placeholders}`, counts in
plural forms (`{ "one": …, "other": … }` with `count`), never `piece${n === 1 ? '' : 's'}`.
✅ A sentence with `<b>` or a link inside is one message rendered by `<Trans k=… tags={{ b: … }} />`.
❌ JSX text, string literals in `label`/`title`/`placeholder`/`aria-label`, or `'Saved'` in a toast — the
hardcoded-text test fails on them. Brand names, shortcuts (⌘K) and units stay as they are.

### Files and exports

✅ Exactly one component per file, named export, named like the file. Subcomponents get their own
file (in a folder named after the parent when only it uses them). Helpers, hooks and domain types
never live in a component file — see `dev-code-structure`.
✅ Shared UI patterns exist once: a save-status label, breadcrumbs, lazy editors are components in
`src/components/`; don't re-implement them in a view.
✅ Views are lazy-loaded from `routes.tsx`; don't import a view statically from the shell.

## Common mistakes

- Copying a prop into state "to edit it" and syncing with an effect — key the editor or keep a draft
  and adjust during render.
- A `useCallback` whose deps the Compiler disagrees with — remove it.
- Building a new control inline because the shared one lacks a prop — add the prop to the shared one.

## Verify

```sh
pnpm lint && pnpm typecheck && pnpm --filter @kovar/web test && pnpm --filter @kovar/web build
```
Then ask the user to check the screen: no browser babysitting from the agent side unless asked.
