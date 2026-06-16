# Image dimensions by page

This reference lists **every raster image role** on each page: **intrinsic hints** from markup/JS (`width` / `height`), **layout rules** from CSS (display size / aspect ratio), and **on-disk pixel sizes** for files under `frontend/public/media/` (generated from image headers; GIF/video excluded).

For **recommended export sizes and aspect ratios** when designing new artwork (placeholders), use **[`image-placeholder-specs.md`](./image-placeholder-specs.md)** instead.

> **Layout source today:** The marketing site is the React SPA (`kamaan_web/frontend/`). Styles live in `frontend/src/css/` (Vite imports). Static media in `frontend/public/media/`. Page sections below are a **media/layout reference** (roles map to `HomePage`, `WorksPage`, `BlogPage`, etc.).

Abbreviations:

- **Intrinsic**: HTML attributes or strings emitted by JS (helps the browser reserve space; may differ from real file pixels).
- **Rendered**: How CSS lays out or crops the asset (`object-fit`, aspect-ratio, clamps).
- **File px**: Actual width × height stored in the image file (local `frontend/public/media/` only).

---

## `index.html`

| Location | Source | Intrinsic | Rendered | File px (if local) |
|----------|--------|-----------|----------|---------------------|
| Wearable gallery strip (7 slides) | `wearableGalleryImages.ts` / `HomePage.tsx` | *(none on `<img>`)* | Each slide ≈ half of `#wearable-gallery-wrapper` inner width minus gap (`slideW = max(40, (ww − gap) / 2)`); image fills `.wearable-gallery-item-inner` (`width/height 100%`, `object-fit: cover`). Canvas behind gallery: `#wearable-main-canvas` **`850×1100`** in HTML; JS resizes canvas to match `#wearable-main` DPR. | See paths in **Wearable strip** rows in [Shared static assets](#shared-static-assets-index-wearable-demo). |
| Team intro orbit cards | `HomePage.tsx` (API `team-intro.php`) | *(none)* | Card box: `--size` = `clamp(74–130px range per card)` × **`height = calc(var(--size) * 1.28)`** (`.team-intro-card`). Image `width/height 100%`, `object-fit: cover`. | Depends on URLs returned by API (often `/media/team/…`; see [Media inventory](#media-folder-raster-dimensions)). |
| Trusted founders fan | Static HTML | *(videos, not images)* | `.stacked-card-video` fills card; cards sized in CSS (`main.css` `.stacked-card.social-fan__card`). | *n/a* |

No other `<img>` elements on this page.

---

## `works.html`

| Location | Source | Intrinsic | Rendered | File px |
|----------|--------|-----------|----------|---------|
| Works grid (fallback + API) | `WorksPage.tsx` / `WorksPlaygroundCard` | *(none on dynamic `<img>`)* | `.works-card-image`: **`width: 100%`**, **`aspect-ratio: 16 / 10`**; img/video `object-fit: cover`. Video wrap also **`min-height: clamp(210px, 28vw, 340px)`**. | Per uploaded asset in DB (often `/media/works/…`). |

---

## `blog.html`

| Location | Source | Intrinsic | Rendered | File px |
|----------|--------|-----------|----------|---------|
| Spotlight track cards | `BlogPage.tsx` / `spotlightTrack.ts` | **`1200 × 740`** on `<img>` | `.blog-spotlight-card`: width **`min(78vw, 900px)`**, **`min-height: clamp(280px, 38vh, 410px)`**; image column uses `object-fit: cover`. | From API `image_url` per post. |
| “All blogs” grid cards | `BlogPage.tsx` | **`800 × 500`** on `<img>` | `.blog-card__media`: **`aspect-ratio: 16 / 11.5`**; img fills cell. | From API. |

---

## `blog-post.html`

| Location | Source | Intrinsic | Rendered | File px |
|----------|--------|-----------|----------|---------|
| Hero image `#blog-post-image` | Static HTML | **`1200 × 675`** | `.blog-post-media img`: **`width: 100%`**, **`height: auto`** (respects asset aspect ratio); container max width **760px** on `.blog-post-main`. | From API `image_url`. |
| Article body | `post.content_html` via `js/blog-post-page.js` | Varies | Rich text; any `<img>` follows `.blog-post-body` typography (no fixed dimensions in CSS). | CMS-dependent. |

---

## `case-study.html`

| Location | Source | Intrinsic | Rendered | File px |
|----------|--------|-----------|----------|---------|
| Horizontal gallery (`#case-study-h-strip`) | `caseStudyPage.ts` | **`1200 × 740`** on each `<img>` | `.blog-spotlight-card--case`: **single-column** grid; **`min-height: clamp(260px, 36vh, 420px)`** on card; media **`min-height: clamp(240px, 34vh, 400px)`** (`src/css/case-study.css`). Same spotlight width rules as blog (`src/css/blog.css`). | From case study gallery URLs in API / DB. |

---

## `services.html`

| Location | Source | Intrinsic | Rendered | File px |
|----------|--------|-----------|----------|---------|
| Four preview GIFs | Static HTML (Giphy URLs) | *(none)* | Default intrinsic size from remote GIF; layout follows parent column / grid in page styles. | Hosted on `media.giphy.com` (not enumerated here). |

---

## `contact.html`

No images.

---

## `/admin` (React CMS)

| Location | Source | Intrinsic | Rendered |
|----------|--------|-----------|----------|
| Article image preview | `BlogAdminPage` | *(none)* | Controlled by admin CSS when a URL is set. |
| Video-table placeholder icon | Admin UI | **`64 × 36`** | Fixed. |
| Works-project thumbnails | `WorksAdminPage` | **`120 × 80`** | `object-fit: cover`. |
| Team / other small thumbs (case table) | Admin pages | **`52 × 68`** | `object-fit: cover`, rounded. |

---

## `agency-hero.html`

Hero uses **`<video>`** only (`agency-hero.css`: shell **`aspect-ratio: 16 / 9`**, max width **1200px**). No raster `<img>`.

---

## `wearable-demo.html`

Gallery uses the **same seven `./media/works/…` paths** as the homepage wearable strip (inline script). Layout matches the wearable gallery CSS pattern from the demo page’s own styles. See [Shared static assets](#shared-static-assets-index-wearable-demo).

---

## Shared static assets (index + wearable-demo)

Wearable strip image paths and **file pixel dimensions** (local files):

| Path | File px |
|------|---------|
| `media/works/works-20260326-155837-39962fd0.jpg` | 4160×6240 |
| `media/works/works-20260326-162727-0668a1ac.jpg` | 1848×2768 |
| `media/works/works-20260326-162805-94977259.jpg` | 1848×2768 |
| `media/works/works-20260326-162826-22d8029a.jpg` | 1848×2768 |
| `media/works/works-20260326-162916-be0c075a.jpg` | 1848×2768 |
| `media/works/works-20260326-164018-2960c450.jpg` | 4480×6720 |
| `media/works/works-20260326-164955-22cc3049.jpg` | 3744×5616 |

---

## Media folder raster dimensions

All JPEG/PNG/WebP/etc. files under `kamaan_web/frontend/public/media/` at scan time:

| Path | File px |
|------|---------|
| `media/blog/blog-20260415-203019-496173e0.jpg` | 304×166 |
| `media/blog/blog-20260415-204644-570bcf4e.png` | 608×446 |
| `media/team/team-20260326-143716-db712bd5.jpg` | 4480×6720 |
| `media/team/team-20260326-143920-e96f1444.jpg` | 4160×6240 |
| `media/team/team-20260326-143925-2470676d.jpg` | 3744×5616 |
| `media/team/team-20260326-143931-66c6927d.jpg` | 1848×2768 |
| `media/works/works-20260326-155837-39962fd0.jpg` | 4160×6240 |
| `media/works/works-20260326-162727-0668a1ac.jpg` | 1848×2768 |
| `media/works/works-20260326-162805-94977259.jpg` | 1848×2768 |
| `media/works/works-20260326-162826-22d8029a.jpg` | 1848×2768 |
| `media/works/works-20260326-162916-be0c075a.jpg` | 1848×2768 |
| `media/works/works-20260326-164018-2960c450.jpg` | 4480×6720 |
| `media/works/works-20260326-164955-22cc3049.jpg` | 3744×5616 |
| `media/works/works-20260326-170133-ae9abb41.jpg` | 1080×1080 |
| `media/works/works-20260326-170801-0b160f37.jpg` | 4160×6240 |
| `media/works/works-20260326-171049-73bc152e.jpg` | 4480×6720 |
| `media/works/works-20260326-172347-cc29994b.jpg` | 2048×2048 |
| `media/works/works-20260326-172412-916374d9.jpg` | 4480×6720 |
| `media/works/works-20260326-174112-7b216ccb.jpg` | 4480×6720 |
| `media/works/works-20260326-174117-1b238833.jpg` | 4480×6720 |
| `media/works/works-20260326-174404-a8a14122.jpg` | 1848×2768 |
| `media/works/works-20260326-174418-b6ff4458.jpg` | 3744×5616 |
| `media/works/works-20260406-172125-eb534129.jpg` | 4480×6720 |
| `media/works/works-20260406-172159-cbaa7489.png` | 1080×1350 |
| `media/works/works-20260406-183130-5191cdea.png` | 2048×2048 |
| `media/works/works-20260408-162704-00801db4.jpg` | 304×166 |
| `media/works/works-20260408-162708-6114023a.jpg` | 299×169 |
| `media/works/works-20260408-162711-e6606797.jpg` | 306×164 |
| `media/works/works-20260408-164950-90470a5a.png` | 1119×726 |
| `media/works/works-20260408-165006-74ac8a06.png` | 1536×1024 |
| `media/works/works-20260408-172216-f0ad7df1.png` | 1024×1024 |
| `media/works/works-20260408-172223-b175abee.jpg` | 2048×1888 |
| `media/works/works-20260408-172229-79b93037.png` | 3240×3240 |

**Excluded:** `.mp4` and other non-raster assets (e.g. `media/showreel-120fps.mp4`) — video dimensions are codec/display metadata, not listed here.
