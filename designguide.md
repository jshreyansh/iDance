# iMove Design System Guidelines (v1)

**Audience:** Designers, engineers, and AI coding agents working on iMove mobile & web.

**Principles:** Consistent · Legible · Tap-first · Performant · Accessible.

**Status:** Draft · Last updated: 2025-08-08 (IST)

---

## 0) How to use this doc

* **Mobile is canonical.** Build for mobile first; extend for web.
* **Use existing components & colors** from `arch.md`. Do **not** introduce new colors or components unless specified here.
* **Implement tokens** exactly as named below so code remains themeable.

---

## 1) Design Tokens (source of truth)

*All UI pulls from these semantic tokens. Map each token to the actual palette defined in `arch.md`.*

### 1.1 Color (semantic roles)

> Replace bracketed mappings with your palette entries from `arch.md` (e.g., `primary/600`).

* `--color-bg`: App background \[map → arch.md: background]
* `--color-surface`: Cards/panels \[map → arch.md: surface]
* `--color-elevated`: Floating surfaces \[map → arch.md: surfaceElevated]
* `--color-border`: Dividers/borders \[map → arch.md: neutral/300]
* `--color-text`: Primary text \[map → arch.md: neutral/900]
* `--color-text-muted`: Secondary text \[map → arch.md: neutral/600]
* `--color-text-inverse`: Text on dark/primary \[map → arch.md: white]
* `--color-primary`: Brand primary (interactive) \[map → arch.md: primary/600]
* `--color-primary-hover`: \[primary/700]
* `--color-primary-weak`: Tints/soft fills \[primary/50–100]
* `--color-accent`: Secondary highlight \[accent/600]
* `--color-success`: \[green/600]
* `--color-warning`: \[amber/600]
* `--color-error`: \[red/600]
* `--color-focus`: Focus ring \[primary/500 or blue/500]

**States**

* Disabled opacity: `0.48` on color & text; pointer-events none.
* Pressed overlay (mobile): on `--color-surface`, overlay with `rgba(0,0,0,0.06)`.

### 1.2 Typography

Set base font-size: **16px** (web & mobile). Prefer system font or your chosen family.

**Families**

* `--font-sans`: System UI stack (SF Pro / Inter / Roboto / Segoe UI)
* `--font-mono`: Menlo / Consolas / UI Mono

**Scale** (line-height in parentheses)

* **Display**: mobile 32 (40), web 48 (56), weight 700 → token `text-display`
* **H1**: mobile 24 (32), web 32 (40), weight 700 → `text-h1`
* **H2**: mobile 20 (28), web 24 (32), weight 600 → `text-h2`
* **H3**: mobile 18 (26), web 20 (28), weight 600 → `text-h3`
* **Body**: 16 (24), weight 400 → `text-body`
* **Body/strong**: 16 (24), weight 600 → `text-body-strong`
* **Label**: 14 (20), weight 600 → `text-label`
* **Caption**: 12 (16), weight 400 → `text-caption`
* **Mono**: 13 (18), weight 500 → `text-mono`

**Placeholders**

* Size: **14** (20) using `text-label`
* Color: `--color-text-muted`
* Style: normal (no italics)

### 1.3 Spacing (4pt grid)

Tokens: 0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 → `--space-0`…`--space-64`.

* Default gap between stacked elements: `--space-12`
* Dense lists/forms: `--space-8`
* Section spacing: `--space-24` top, `--space-16` bottom

### 1.4 Radius & Borders

* `--radius-xs: 4`
* `--radius-sm: 8`
* `--radius-md: 12`
* `--radius-lg: 16`
* `--radius-xl: 24`
* `--radius-pill: 9999`
* Border width: `1` (hairline) / `2` (emphasis)

### 1.5 Elevation (web CSS shadow · mobile elevation)

* Level 0: none
* Level 1: `0 1px 2px rgba(0,0,0,.06)` → menus, tooltips
* Level 2: `0 4px 12px rgba(0,0,0,.10)` → cards
* Level 3: `0 8px 24px rgba(0,0,0,.14)` → modals, sheets

### 1.6 Motion

* Durations: **120ms** (micro), **180ms** (UI), **240ms** (modal)
* Easing: `cubic-bezier(.2,.0,.2,1)` (standard); `cubic-bezier(.4,0,.2,1)` (enter); `cubic-bezier(.0,0,.2,1)` (exit)
* Distance: slide transitions = 24px (mobile), 32px (web)
* Reduce motion: respect OS; swap to fade-only 120ms

### 1.7 Breakpoints (web)

* `xs`: 0–479px (mobile)
* `sm`: 480–767px (phablet)
* `md`: 768–1023px (tablet)
* `lg`: 1024–1439px (laptop)
* `xl`: 1440px+ (desktop)

---

## 2) Layout & Page Structure

### 2.1 Page Padding (content-safe inside scroll area)

* **Mobile:** horizontal **16px**, top **12px**, bottom **24px** (add safe-area inset if iOS)
* **Tablet:** horizontal **20px**
* **Web:** horizontal **24–32px** depending on breakpoint

### 2.2 Content Width (web)

* Max container width: **1200px**
* Center containers above `lg`; full-bleed media rows may exceed but keep text within 1200px

### 2.3 Grid

* **Mobile:** 1-column; use vertical stacking & cards
* **Web:** 12-column grid; gutter **16px**; column width flexible per breakpoint

### 2.4 Z-Index (stacking)

* Base (0), Header/Tabbar (100), Floating Buttons (200), Drawers (400), Modals (600), Toasts (800)

---

## 3) Components (rules & sizes)

*Use existing components. Implement these sizes/behaviors consistently.*

### 3.1 Buttons

* Heights: **S 36**, **M 44**, **L 52** (min tap target 44x44)
* Horizontal padding: S=12, M=16, L=20
* Icon size: S=16, M=20, L=20; icon gap 8
* Variants: **Primary** (solid `--color-primary`/`--color-text-inverse`), **Secondary** (outline `--color-border`), **Tertiary** (text, no border)
* Loading: show spinner; keep width; aria-busy true (web)
* Disabled: opacity 0.48, no shadow

### 3.2 Inputs (Text, Select, Date)

* Heights: **M 44**, **L 52**
* Label (above field): `text-label`; color `--color-text`
* Placeholder: `text-label` with `--color-text-muted`
* Helper text: `text-caption` below field (8px gap)
* Error: border `--color-error`; message `text-caption` in `--color-error`; icon optional
* Click/tap target: whole container

### 3.3 Cards / Panels

* Padding: mobile **16**, web **24**
* Radius: `--radius-lg`
* Elevation: Level 2 (hover raise Level 3 on web)
* Header uses H3; body uses Body; actions right-aligned

### 3.4 Lists & Cells

* Row height: **56** (with subtitle) or **48** (single line)
* Dividers: 1px using `--color-border`; inset 16
* Swipe actions: reveal at most 2 actions

### 3.5 Navigation

* **Top Bar:** height **56**; left back/close; center title (H3); right actions ≤ 2
* **Tab Bar (mobile):** height **64**; 4–5 items max; label `text-caption` (12)
* **Side Nav (web ≥ lg):** width **248**; nested items collapse/expand; active state uses `--color-primary-weak`

### 3.6 Modals & Sheets

* Modal radius `--radius-xl`; padding 24; elevation Level 3
* Bottom sheet peek height: **64**; drag handle 36x4 pill

### 3.7 Toasts & Banners

* Max 2 concurrent; 6s auto-dismiss (non-critical)
* Success/Warning/Error use semantic colors with `--color-text-inverse`

### 3.8 Chips/Tags

* Height 28; padding 8/12
* Selected uses `--color-primary-weak` background; text `--color-primary`

---

## 4) Pages (templates)

### 4.1 Feed/List Page

* Header + filter row (compact)
* List cells 56 high; image left (48), text, meta right-aligned
* Infinite scroll; last item shows loading placeholder

### 4.2 Detail/Player Page

* Media top; sticky action bar bottom (play, loop, speed)
* Info sections separated by `--space-24`

### 4.3 Creator/Practice Page

* Two zones: **Viewport** (camera/player) and **Controls** (actions)
* Controls are scrollable sheet; keep primary actions persistent (Save/Record)

---

## 5) Content & Copy

* Titles: short, action-led (“Practice groove step”)
* Sentences ≤ 24 words; bullets for lists
* Error copy: explain cause + fix (“Network lost. Retry?”)
* Avoid jargon in user-facing text; keep tech terms in settings/dev screens

---

## 6) Accessibility

* Text contrast: WCAG AA
* Tap targets: **≥44x44**
* Focus (web): 2px outline using `--color-focus`; never removed
* Motion: honor reduce-motion; provide non-animated states
* Labels: every input has a visible label or aria-label

---

## 7) Theming & Dark Mode

* Dark mode flips surfaces: `--color-bg` \~ neutral/900; `--color-surface` \~ neutral/800; text uses `--color-text-inverse`
* Use the same semantic tokens; **never** hardcode colors in components
* Shadows lighten (use alpha on white) and borders darken subtly

---

## 8) Implementation Notes (TSX · React Native & Web)

### 8.1 Token access (example)

```ts
// theme/tokens.ts
export const tokens = {
  color: {
    bg: 'var(--color-bg)',
    surface: 'var(--color-surface)',
    text: 'var(--color-text)',
    textMuted: 'var(--color-text-muted)',
    primary: 'var(--color-primary)',
    error: 'var(--color-error)'
  },
  space: { 4: 4, 8: 8, 12: 12, 16: 16, 24: 24 },
  radius: { sm: 8, lg: 16 },
  typography: { body: { size: 16, lineHeight: 24 } },
};
```

### 8.2 Button size map

```ts
export type ButtonSize = 's'|'m'|'l';
export const BUTTON_SPECS = {
  s: { height: 36, padH: 12, icon: 16 },
  m: { height: 44, padH: 16, icon: 20 },
  l: { height: 52, padH: 20, icon: 20 },
} as const;
```

### 8.3 RN StyleSheet example

```ts
export const card = StyleSheet.create({
  base: {
    backgroundColor: tokens.color.surface,
    borderRadius: 16,
    padding: 16,
  },
  elevated: { shadowOpacity: 0.14, shadowRadius: 12, elevation: 2 },
});
```

### 8.4 Web (Tailwind-like mapping · optional)

* `text-h1` → `text-[24px] md:text-[32px] leading-[32px] md:leading-[40px] font-bold`
* Container → `max-w-[1200px] mx-auto px-4 md:px-6`
* Card → `rounded-2xl p-4 md:p-6 shadow`

---

## 9) Review Checklist (PR gate)

* [ ] Uses semantic tokens only (no hardcoded colors/sizes)
* [ ] Page padding matches section **2.1**
* [ ] Typography uses the scale in **1.2**; no ad-hoc font sizes
* [ ] Tap targets ≥ 44x44 and focus visible on web
* [ ] Button/Input heights match **3.1–3.2**
* [ ] Dark mode verified (if applicable)
* [ ] Strings follow **5) Content & Copy**

---

## 10) Token Mapping Appendix (bound to your palette)

These are **concrete** mappings for both light & dark themes using the `colors` and `palette` objects you provided. Your coding agent should treat these as source of truth.

> Note on primary hover/pressed: your `primary600` is a different hue than `primary500` (brownish vs pink). To avoid a hue shift, we map **hover** to `primary400` (slightly lighter) and rely on an overlay for pressed. If you prefer a darker hover, compute a 10% darken of `primary500` in code instead of using `primary600`.

### 10.1 Light Theme

| Semantic Token          | Value                | Source                                                              |
| ----------------------- | -------------------- | ------------------------------------------------------------------- |
| `--color-bg`            | `#FAFAFA`            | `colors.background` (palette.neutral200)                            |
| `--color-surface`       | `#FFFFFF`            | `colors.globalBackground` (palette.neutral100)                      |
| `--color-elevated`      | `#FFFFFF`            | same as surface (use shadow for elevation)                          |
| `--color-border`        | `#B6ACA6`            | `colors.border` (palette.neutral400)                                |
| `--color-text`          | `#191015`            | `colors.text` (palette.neutral800)                                  |
| `--color-text-muted`    | `#564E4A`            | `colors.textDim` (palette.neutral600)                               |
| `--color-text-inverse`  | `#FFFFFF`            | `palette.neutral100`                                                |
| `--color-primary`       | `#F43F5E`            | `colors.tint` (palette.primary500)                                  |
| `--color-primary-hover` | `#D28468`            | `palette.primary400` *(see note above)*                             |
| `--color-primary-weak`  | `#F4E0D9`            | `palette.primary100`                                                |
| `--color-accent`        | `#FFBB50`            | `palette.accent500`                                                 |
| `--color-warning`       | `#FFBB50`            | `palette.accent500`                                                 |
| `--color-success`       | `#9196B9`            | `palette.secondary300` *(no green in palette; optional future add)* |
| `--color-error`         | `#C03403`            | `colors.error` (palette.angry500)                                   |
| `--color-error-bg`      | `#F2D6CD`            | `colors.errorBackground` (palette.angry100)                         |
| `--color-focus`         | `#626894`            | `palette.secondary400`                                              |
| `--overlay-press`       | `rgba(25,16,21,0.2)` | `palette.overlay20`                                                 |
| `--overlay-scrim`       | `rgba(25,16,21,0.5)` | `palette.overlay50`                                                 |
| `--separator`           | `#C0C0C0`            | `colors.separator` (palette.neutral300)                             |
| `--tint-inactive`       | `#C0C0C0`            | `colors.tintInactive` (palette.neutral300)                          |

### 10.2 Dark Theme

| Semantic Token          | Value                | Source                                                    |
| ----------------------- | -------------------- | --------------------------------------------------------- |
| `--color-bg`            | `#181818`            | `colors.background` (palette.neutral200)                  |
| `--color-surface`       | `#000000`            | `colors.globalBackground` (palette.neutral100)            |
| `--color-elevated`      | `#3C3836`            | `palette.neutral300`                                      |
| `--color-border`        | `#564E4A`            | `colors.border` (palette.neutral400)                      |
| `--color-text`          | `#F4F2F1`            | `colors.text` (palette.neutral800)                        |
| `--color-text-muted`    | `#B6ACA6`            | `colors.textDim` (palette.neutral600)                     |
| `--color-text-inverse`  | `#FFFFFF`            | `palette.neutral900`                                      |
| `--color-primary`       | `#F43F5E`            | `colors.tint` (palette.primary500)                        |
| `--color-primary-hover` | `#DDA28E`            | `palette.primary400` *(lighter hover on dark)*            |
| `--color-primary-weak`  | `#F4E0D9`            | `palette.primary600`                                      |
| `--color-accent`        | `#FFBB50`            | `palette.accent100`                                       |
| `--color-warning`       | `#FFBB50`            | `palette.accent100`                                       |
| `--color-success`       | `#9196B9`            | `palette.secondary300` *(placeholder until green exists)* |
| `--color-error`         | `#C03403`            | `colors.error` (palette.angry500)                         |
| `--color-error-bg`      | `#F2D6CD`            | `colors.errorBackground` (palette.angry100)               |
| `--color-focus`         | `#626894`            | `palette.secondary200`                                    |
| `--overlay-press`       | `rgba(25,16,21,0.2)` | `palette.overlay20`                                       |
| `--overlay-scrim`       | `rgba(25,16,21,0.5)` | `palette.overlay50`                                       |
| `--separator`           | `#3C3836`            | `colors.separator` (palette.neutral300)                   |
| `--tint-inactive`       | `#3C3836`            | `colors.tintInactive` (palette.neutral300)                |

### 10.3 CSS Variable Export (web)

> Optional, if you expose CSS vars for the web shell.

```css
:root[data-theme="light"]{
  --color-bg:#FAFAFA; --color-surface:#FFFFFF; --color-elevated:#FFFFFF;
  --color-border:#B6ACA6; --color-text:#191015; --color-text-muted:#564E4A; --color-text-inverse:#FFFFFF;
  --color-primary:#F43F5E; --color-primary-hover:#D28468; --color-primary-weak:#F4E0D9;
  --color-accent:#FFBB50; --color-warning:#FFBB50; --color-success:#9196B9;
  --color-error:#C03403; --color-error-bg:#F2D6CD; --color-focus:#626894;
  --overlay-press:rgba(25,16,21,.2); --overlay-scrim:rgba(25,16,21,.5);
  --separator:#C0C0C0; --tint-inactive:#C0C0C0;
}
:root[data-theme="dark"]{
  --color-bg:#181818; --color-surface:#000000; --color-elevated:#3C3836;
  --color-border:#564E4A; --color-text:#F4F2F1; --color-text-muted:#B6ACA6; --color-text-inverse:#FFFFFF;
  --color-primary:#F43F5E; --color-primary-hover:#DDA28E; --color-primary-weak:#F4E0D9;
  --color-accent:#FFBB50; --color-warning:#FFBB50; --color-success:#9196B9;
  --color-error:#C03403; --color-error-bg:#F2D6CD; --color-focus:#626894;
  --overlay-press:rgba(25,16,21,.2); --overlay-scrim:rgba(25,16,21,.5);
  --separator:#3C3836; --tint-inactive:#3C3836;
}
```

### 10.4 RN/TS Token Bridge (use these in components)

```ts
export const tokens = {
  color: {
    bg: colors.background,
    surface: colors.globalBackground,
    elevated: colors.globalBackground, // elevation via shadow
    border: colors.border,
    text: colors.text,
    textMuted: colors.textDim,
    textInverse: colors.palette.neutral100, // or neutral900 in dark
    primary: colors.tint,
    primaryWeak: colors.palette.primary100,
    primaryHover: colors.palette.primary400,
    accent: colors.palette.accent500,
    warning: colors.palette.accent500,
    success: colors.palette.secondary300, // placeholder, no green in palette
    error: colors.error,
    errorBg: colors.errorBackground,
    focus: colors.palette.secondary400,
    overlayPress: colors.palette.overlay20,
    overlayScrim: colors.palette.overlay50,
    separator: colors.separator,
    tintInactive: colors.tintInactive,
  },
};
```

---

## 11) Examples (drop-in snippets) (drop-in snippets)

### 11.1 Placeholder text

```tsx
<Text style={{ fontSize: 14, lineHeight: 20, color: tokens.color.textMuted }}>
  Search steps, creators, or songs…
</Text>
```

### 11.2 Page scaffold (mobile)

```tsx
<Screen style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 }}>
  <Header title="Practice" />
  <Card>...</Card>
</Screen>
```

### 11.3 Responsive container (web)

```tsx
<div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px' }}>
  {children}
</div>
```

---

## 12) What not to do

* Don’t invent new sizes/colors in components.
* Don’t place labels inside fields (use placeholders sparsely).
* Don’t center long paragraphs; left-align for readability.
* Don’t hide focus rings on web.

---

**End of v1** — Propose changes via PR with before/after screenshots and token diffs.
