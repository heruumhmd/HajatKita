# DESIGN.md — Warm Editorial Nusantara (HajatKita)

## 1. Visual Direction
HajatKita uses the **Warm Editorial Nusantara** visual system: calm, trustworthy, print-inspired editorial hierarchy designed for Indonesian couples planning a wedding. No neon gradients, no purple/violet SaaS palettes, no rainbow page banners, no emoji UI chrome, and no fabricated social proof.

## 2. Semantic Color Tokens (`:root`)
| Token | Hex | Role |
|---|---|---|
| `--bg-canvas` | `#FAF8F5` | Alabaster page canvas |
| `--bg-surface` | `#FFFFFF` | Primary elevated card & modal surface |
| `--bg-tonal` | `#F3EFE8` | Secondary inset panel & subtle table header |
| `--border-subtle` | `#E6DFD3` | Hairline dividers & card borders |
| `--border-strong` | `#D5CBB8` | Interactive hover borders & input outlines |
| `--accent-primary` | `#8C3B2B` | Deep Soga primary CTA, active indicator, focus ring |
| `--accent-primary-hover` | `#732F22` | Primary hover state |
| `--accent-primary-soft` | `#F8ECE9` | Subtle Soga badge/pill tint |
| `--accent-secondary` | `#1E3A5F` | Indigo-Batik secondary accent & editorial links |
| `--accent-secondary-soft` | `#EDF2F7` | Subtle Indigo-Batik tint |
| `--accent-gold-text` | `#855F22` | Antique Champagne Gold text (WCAG AA on canvas/surface) |
| `--accent-gold-border` | `#C29B52` | Decorative gold accent border |
| `--accent-gold-soft` | `#FBF5E8` | Warm gold wash |
| `--text-primary` | `#1C1917` | Warm Charcoal primary copy |
| `--text-secondary` | `#57534E` | Muted Ink secondary copy (>= 7:1 on canvas/surface) |
| `--status-success` | `#166534` | Paid/completed/healthy text (bg `#ECFDF5`) |
| `--status-warning` | `#92400E` | Pending/caution text (bg `#FEF3C7`) |
| `--status-danger` | `#991B1B` | Destructive/overdue/error text (bg `#FEF2F2`) |

## 3. Typography Rules
- **Display headings (`>= 22px`):** `Playfair Display` via `.font-serif` / `.font-display` ONLY. Never applied blanket to `h1, h2, h3` labels.
- **UI & body copy:** `Plus Jakarta Sans` default `14px` (`text-sm`).
- **Form inputs:** `16px` on mobile (`text-base sm:text-sm`) to prevent iOS Safari auto-zoom.
- **Numeric / code / countdown:** `JetBrains Mono` (`tabular-nums`, `preload: false`).
- **Hierarchy:** Exactly one `<h1>` per page. Minimum body copy `12px`; `11px` allowed only for uppercase eyebrow metadata with `>= 4.5:1` contrast.

## 4. Surfaces, Spacing & Motion
- **Borders:** Prefer single hairline `border border-[#E6DFD3]` on white/alabaster surfaces. Avoid nested card-in-card borders.
- **Radii:** `rounded-xl` for cards/inputs/buttons, `rounded-2xl` for modals/drawers, `rounded-full` for pills/avatars.
- **Transitions:** Use explicit `transition-colors` or `transition-opacity` (never blanket `transition-all`). Respect `@media (prefers-reduced-motion: reduce)`.
- **Touch targets:** Interactive icon buttons, close buttons, and mobile nav controls must be at least `44x44px` (`min-h-[44px] min-w-[44px]`).
- **Focus:** Global `:focus-visible` outline (`2px solid #8C3B2B`, offset `2px`).

## 5. Accessibility & Print
- All modals use `<Modal>` (`role="dialog"`, `aria-modal="true"`, Escape close, focus trap, body scroll lock, focus restoration).
- All feedback toasts and confirm/prompt dialogs use `<FeedbackProvider>` (`role="status"` / `role="alert"` / `role="alertdialog"`).
- All `<label>` elements must bind `htmlFor` to a matching input `id`.
- `@media print` hides navigation, sidebars, action buttons, and modals for clean A4 printing (especially `/rundown`).
