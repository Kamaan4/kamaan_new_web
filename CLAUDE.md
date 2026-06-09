# Project guide

## Brand — apply to every website change

This project has an official brand. **Whenever you build or change anything visual
on the website, follow it** — do not invent new colours or fonts.

- **Source of truth:** [`css/brand-tokens.css`](css/brand-tokens.css) — use these CSS
  variables (e.g. `var(--brand-orange)`, `var(--brand-ink)`, `var(--brand-font-heading)`)
  instead of typing raw hex codes or picking arbitrary fonts.
- **Full guidelines:** [`BRAND.md`](BRAND.md) (written) and `BRAND-palette.png` (visual).

**Quick rules**
- Foundation = Ink Black `--brand-ink`, Ivory `--brand-ivory`, White `--brand-white`,
  Soft Cream `--brand-cream`.
- The accent "pop" is **Signal Orange** `--brand-orange` — use it sparingly, for buttons,
  links, and the one thing you want noticed. Don't fill large areas with it.
- Light/corporate sections use **Brand Navy** `--brand-navy` on **Page Mist** `--brand-mist`.
- Fonts: `--brand-font-heading` (Playfair Display) for headlines, `--brand-font-body`
  (DM Sans) for text, `--brand-font-impact` (Bebas Neue) for big display, `--brand-font-label`
  (IBM Plex Mono) for small caps labels.
- If a brand value ever needs to change, change it in `css/brand-tokens.css` (one place),
  not scattered across files.
