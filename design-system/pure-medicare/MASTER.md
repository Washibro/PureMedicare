# Pure Medicare Hair Clinic — Design System Master

## Direction (`unslop`)
- **Product:** Mobile-first hair restoration website, patient QR record portal, and clinic EMR/billing dashboard for Pure Medicare Hair Clinic (Mirpur 2, Amtola, 60 Feet, Dhaka).
- **Character:** Calm, clinical, reassuring, locally grounded.
- **World:** Warm paper clinical charts, cotton linen, and dark surgical slate.
- **Moments:** 3-stage Before/During/After patient case cards + drag slider on `/results`, and the mobile Patient Record Progress card on `/p/[qrToken]`.
- **Signature:** Hairline-framed clinical reference tags (`PM-1001`, `Norwood III`, `3 of 6`) in tabular monospace paired with `1.5px` `lucide-react` line icons.

## Three-Layer Token Rules (`src/app/globals.css`)
- **Primitives:** Brand terracotta `#c25934` (marks/borders), accessible button/text shade `#a64827` (`5.87:1` white-on-accent, `5.64:1` on cream), hover `#8c3b1e`, clinic navy `#13294b`, warm cream `#fdfaf6`, linen `#f5efe6`, slate ink `#1e293b`, muted `#475569` / `#64748b`.
- **Semantics:** Public surfaces alternate `#ffffff` and `#fdfaf6`. Dashboard (`/dashboard/*`) uses neutral `#f8fafc` / `#ffffff` chrome. Zero hardcoded hex values inside component TSX.
- **Components:** `min-h-12` (`3rem`) touch targets, `gap-2` (`0.5rem`) minimum spacing, nested radii (`controls 0.5rem`, `cards 0.75rem`, `panels 1rem`).

## Typography & Copy
- **Fonts:** `Plus Jakarta Sans` (English UI), `Noto Sans Bengali` (Bangla UI), `JetBrains Mono` (clinical IDs, graft counts, dates, currency with `tabular-nums`).
- **Weights:** `400`, `500`, `600` only. Sentence case everywhere (no uppercase tracked labels, no italic emphasis).
- **Copy:** No exclamation marks, no trailing periods on short strings/buttons/labels, no hype adjectives, no fabricated proof (unverified stats, quotes, doctor degrees, and photos stay visibly marked or rendered as skeleton slots).

## CSS Units & Motion
- `rem` for type/spacing/sizing, `%` for fluid widths, `vw`/`dvh` for drawers/overlays/hero, `px` only for hairlines/rings/shadows, `em` for internal button/badge padding.
- Motion: `transition-colors` / `transition-[transform,opacity]` only (never `transition-all`, never `animate-pulse`/`animate-ping` on static elements, never `hover:scale`). Respect `prefers-reduced-motion`.

## Media Skeletons
- Until real consented photography is uploaded to Cloudflare R2, every photo slot uses `<PhotoSkeleton />` (aspect-ratio matched, hairline linen frame, single `lucide-react` icon + calm label, zero animation shimmer).
