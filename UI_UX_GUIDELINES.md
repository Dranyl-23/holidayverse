# HolidayVerse 2026 — UI/UX & Visual Theme Guidelines

**Status:** Active Theme Baseline (Implemented in Phase 1 UI Shell; Governs Phases 2–6)  
**Visual Direction:** Editorial Evergreen, Warm Cream & Tactile Vermilion (aligned with the aesthetic rhythm, color palette, typography, and sculptural glass-3D clarity of `wearedesignmind.com`, adapted specifically for a sincere Christmas & New Year 3D digital village).

---

## 1. Color System (`frontend/src/styles/tokens.css`)

| Role | Token | Hex / Value | Usage |
|---|---|---|---|
| **Primary Light Canvas** | `--hv-bg-cream` | `#F8F5F1` | Page backgrounds, 2D village fallback, Letter House reading paper surface, airy whitespace |
| **Brand Evergreen** | `--hv-brand-green` | `#006034` | Display headings (`h1`/`h2`/`h3`), primary pill CTAs, marquee text, active control states |
| **Deep Pine Emerald (Dark Blocks)** | `--hv-bg-emerald-deep` / `--hv-bg-emerald-mid` | `#032817` → `#00341C` | Rounded hero/feature bands (`border-radius: 40px`), 3D viewport HUD framing, spotlight cards |
| **Bright Emerald Highlight** | `--hv-brand-emerald-bright` | `#00B865` | Positive status checkmarks, live telemetry indicators, subtle radial emerald glow |
| **Electric Holly Vermilion** | `--hv-accent-vermilion` | `#FF4310` | Signature sculptural 3D accent emblem, rounded-square icon chips, asterisk divider, wax-seal envelope accent |
| **Primary / Body Ink** | `--hv-ink-primary` / `--hv-ink-body` | `#1A1A1A` / `#4A4A4A` | High-contrast readable prose, navigation links, outline pill borders |
| **Dark-Surface Ink** | `--hv-ink-on-dark` | `#F7F5F0` | Headings and copy over deep emerald blocks |
| **Hairline Rules** | `--hv-border-light` / `--hv-border-on-dark` | `#E4E4E4` / `rgba(255,255,255,0.14)` | Editorial row dividers, translucent dark-emerald cards |

---

## 2. Typography

- **Display / Headings (`--hv-font-display`):** `Rethink Sans` (`500`–`600`), tight editorial tracking (`-0.025em` to `-0.035em`), generous hierarchy (`hero`, `section`, `card`).
- **Body & UI Controls (`--hv-font-sans`):** `DM Sans` (`400`–`700`), comfortable line-height (`1.6`–`1.65`), never cramped.
- **Wordmark & *Letters You Needed* Accent (`--hv-font-editorial`):** `Instrument Serif` (with Georgia/Palatino fallbacks) used for the `HolidayVerse *` wordmark and warm editorial accents in *Letters You Needed*.
- **Casing Discipline:** Sentence/Title Case for headings and buttons; `UPPERCASE` reserved strictly for small kickers, compact pills, and the marquee strip.
- **Font Hosting Note:** Loaded via Google Fonts in Phase 1; self-host `.woff2` files in `frontend/public/fonts/` prior to Phase 8 production lock so CSP `font-src 'self'` remains zero-third-party.

---

## 3. Layout Rhythm, Components & Chrome

1. **Alternating Canvas Rhythm:** Open warm-cream (`#F8F5F1`) editorial sections alternate with deep-emerald (`#032817` → `#00341C`) rounded container blocks (`border-radius: 30px–40px`).
2. **Card Contrast Pairing:** Inside dark emerald sections, pair translucent frosted emerald-glass cards (`rgba(217, 255, 137, 0.07)` + `1px solid rgba(255,255,255,0.14)` + `backdrop-filter: blur(10px)`) against crisp solid pure-white (`#FFFFFF`) high-contrast focal cards.
3. **Pill Buttons:** All primary and secondary interactive buttons use full pill geometry (`border-radius: 9999px`) and minimum `44px` touch height (`48px` for mobile 3D primary interact button).
4. **Editorial Lists:** Use clean `1px solid #E4E4E4` horizontal dividers paired with compact `46×46px` rounded-square `#FF4310` icon chips rather than noisy card grids.
5. **Anti-Clutter Rule:** Avoid generic AI dashboard gradients, neon cyan glow, excessive nested boxes, or oversized decorative icons.

---

## 4. Translating the Theme into Phase 2–5 Three.js 3D Worlds

To make the live 3D Christmas Village feel unmistakably part of the exact same brand world as the 2D interface:

- **Atmosphere & Sky:** Deep pine-emerald twilight night sky (`#032817` zenith grading smoothly to `#0C3D26` horizon fog) rather than flat black or generic blue.
- **Ground & Snow:** Warm ivory-cream snow (`#F5F1E9` albedo with soft cool-emerald ambient shadow bounce, never harsh sterile `#FFFFFF` clipping).
- **Architecture & Foliage:** Rich evergreen pines (`#004D2B` / `#006034`), warm cream timber/stone cottages (`#EFE7DA`), warm amber/candlelight window glow (`#FFE2B0`), and **studio-lit translucent frosted-glass / glossy vermilion (`#FF4310`) hero accents** (village star topper, Letter House wax seal, glowing ornaments, landmark beacon rings).
- **In-World HUD & Overlays:** Minimal translucent deep-emerald pill prompts (`Press E — Open Letter`) floating cleanly over the 3D canvas; when opening *Letters You Needed*, transition cleanly into a crisp warm-cream (`#F8F5F1`) editorial `<dialog>` sheet with `#1A1A1A` ink and `#FF4310` wax-seal detail.

---

## 5. Accessibility & Motion Rules

- Every interactive screen provides **loading, empty, error, and recovery** states.
- `prefers-reduced-motion: reduce` (and the visitor's manual Reduced Motion toggle) pauses marquee movement, replaces 3D camera swoops with gentle fades, and displays full letter text immediately.
- Audio is strictly **opt-in** and never autoplays on arrival.
- Visible focus rings (`--hv-focus-ring`) and WCAG AA contrast ratios are enforced across both cream and deep-emerald surfaces.
