# Recommended image specs (placeholder / export sizes)

Use this when **creating new artwork** for each surface. These are **target ratios and resolutions** so assets fit the layout with minimal surprise cropping—not a list of files already in `media/`.

General rules used across the site:

- **`object-fit: cover`** is common: the frame has a fixed aspect ratio; your image is **center-cropped** if the ratio does not match. Prefer exporting **exactly** the ratios below (or slightly larger on every edge if you need safe bleed).
- **Resolution**: deliver **at least** the `@2×` column where noted so cards stay sharp on retina and wide layouts. You can go higher if your pipeline allows (larger uploads, then optimize in build or at upload).

For a detailed map of **current** HTML/CSS/file sizes, see [`image-dimensions.md`](./image-dimensions.md).

---

## Works page — project card thumbnail (image type)

| | |
|---|---|
| **Frame (CSS)** | `aspect-ratio: 16 / 10` (`main.css` `.works-card-image`). |
| **Ideal aspect ratio** | **16∶10** (landscape). |
| **Suggested export** | **2400 × 1500 px** (covers ~1200 px logical width at 2×). |
| **Minimum** | **1920 × 1200 px**. |
| **Bleed** | Optional **~4%** extra on each side if subjects are central (cover will trim edges on some breakpoints). |

Video cards use MP4 instead; still often need a **poster** image—same **16∶10** works.

---

## Blog listing — spotlight carousel (large featured posts)

| | |
|---|---|
| **Frame (CSS)** | Two-column card: image ~**59%** of card width; card **`min(78vw, 900px)`** wide, height **`clamp(280px, 38vh, 410px)`** (`blog.css`). Image column uses **`object-fit: cover`**. |
| **Aspect ratio to design for** | Match the slot the code assumes for the hero image: **1200∶740** (≈ **60∶37**). That aligns with `width` / `height` on the spotlight `<img>` in `blog-page.js`. |
| **Suggested export** | **2400 × 1480 px** (@2× of 1200×740). |
| **Minimum** | **1200 × 740 px**. |

---

## Blog listing — “All blogs” grid cards

| | |
|---|---|
| **Frame (CSS)** | `.blog-card__media` uses **`aspect-ratio: 16 / 11.5`** (not 16∶10). **`object-fit: cover`**. |
| **Ideal aspect ratio** | **16∶11.5** (≈ **32∶23**). |
| **Suggested export** | **1920 × 1380 px** (exactly 16∶11.5 scaled ×120). |
| **Alternative** | **1600 × 1150 px** (same ratio). |

Do **not** rely on **800×500** alone for pixel-perfect fit—the grid box is **16∶11.5**, so an 8∶5 image will be cropped top/bottom or sides.

---

## Blog post — hero image above article

| | |
|---|---|
| **Frame (CSS)** | `#blog-post-image` intrinsics **1200×675**; displayed **`width: 100%`**, **`height: auto`** inside a **max ~760px** article column (`blog-post.css`). |
| **Ideal aspect ratio** | **16∶9**. |
| **Suggested export** | **1920 × 1080 px** or **2400 × 1350 px**. |
| **Minimum** | **1600 × 900 px**. |

Inline images inside **article HTML** are unconstrained—use **16∶9** or **4∶3** for consistency; width will cap at the article column.

---

## Case study — horizontal gallery slides

| | |
|---|---|
| **Frame (CSS)** | Shared spotlight styles; case variant is **single-column image card** with **`min-height: clamp(260px, 36vh, 420px)`** on the card and media (`case-study.css`). **`object-fit: cover`**. |
| **Aspect ratio to design for** | Same authoring ratio as spotlight assets: **1200∶740** minimizes mismatched cropping relative to `case-study.js`. |
| **Suggested export** | **2400 × 1480 px**. |
| **Minimum** | **1200 × 740 px**. |

Very wide landscape viewports will crop vertically; very short viewports crop horizontally—**keep important content in the center third**.

---

## Homepage — wearable gallery strip

| | |
|---|---|
| **Frame (CSS)** | Each slide ≈ **half** of the gallery track width, **full height** of the gallery panel; **`object-fit: cover`** (`main.css` `.wearable-gallery-item-inner img`). |
| **Ideal aspect ratio** | No single fixed ratio (slot height changes with layout). **Portrait or tall assets** (e.g. **3∶4**, **4∶5**, **2∶3**) usually survive cover better than extreme panoramas. |
| **Suggested export** | **2000 × 2500 px** (4∶5) **or** **2160 × 3240 px** (2∶3). |
| **Minimum** | Long edge **≥ 1600 px**. |

---

## Homepage — team intro orbit headshots

| | |
|---|---|
| **Frame (CSS)** | Card **`width: var(--size)`**, **`height: calc(var(--size) * 1.28)`** → ratio **1∶1.28** (portrait). **`object-fit: cover`** (`main.css` `.team-intro-card`). |
| **Ideal aspect ratio** | **1∶1.28** (e.g. **1000 × 1280 px**). Close alternatives: **4∶5** cropped slightly. |
| **Suggested export** | **1200 × 1536 px** or **1000 × 1280 px**. |
| **Minimum** | Short edge **≥ 600 px** (cards display small but retina benefits from extra pixels). |

---

## Admin UI — thumbnails (CMS lists)

| | |
|---|---|
| **Works row preview** | **240 × 160 px** (@2× of **120×80**); ratio **3∶2**. |
| **Team / compact rows** | **104 × 136 px** (@2× of **52×68**); ratio **13∶17** (portrait). |

These are tiny on screen; crispness matters more than hero-level resolution.

---

## Optional — video posters

Where the UI uses **`poster=""`** or you set a poster frame manually, reuse the **same ratio as the visible video crop** for that component (e.g. **16∶10** for works cards, **16∶9** for full-width players).

---

## Quick reference table

| Surface | Aspect ratio | Primary placeholder export |
|--------|----------------|----------------------------|
| Works card (image) | **16∶10** | **2400 × 1500** |
| Blog spotlight | **1200∶740** | **2400 × 1480** |
| Blog grid card | **16∶11.5** | **1920 × 1380** |
| Blog post hero | **16∶9** | **1920 × 1080** |
| Case study gallery | **1200∶740** | **2400 × 1480** |
| Wearable strip | Tall portrait (e.g. **4∶5** / **2∶3**) | **2000 × 2500** (example) |
| Team orbit | **1∶1.28** | **1000 × 1280** |
| Admin thumb (works) | **3∶2** | **240 × 160** |
| Admin thumb (team) | **13∶17** | **104 × 136** |
