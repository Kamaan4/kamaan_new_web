"""Render a Before/After preview of the dashboard dark mode (Pillow)."""
from PIL import Image, ImageDraw, ImageFont

OUT = "BRAND-darkmode-before-after.png"
F = "C:/Windows/Fonts/"

def font(paths, size):
    for p in paths:
        try:
            return ImageFont.truetype(p, size)
        except Exception:
            continue
    return ImageFont.load_default()

serif = font([F+"georgiab.ttf"], 40)
h = font([F+"arialbd.ttf"], 24)
b = font([F+"arial.ttf"], 18)
bb = font([F+"arialbd.ttf"], 18)
sm = font([F+"arial.ttf"], 15)
big = font([F+"arialbd.ttf"], 34)
mono = font([F+"consola.ttf", F+"cour.ttf"], 14)

def hx(c):
    c = c.lstrip("#"); return tuple(int(c[i:i+2], 16) for i in (0, 2, 4))

W, H = 1280, 820
img = Image.new("RGB", (W, H), hx("#22201d"))
d = ImageDraw.Draw(img)

d.text((48, 36), "Dashboard dark mode", font=serif, fill=hx("#f3efe6"))
d.text((50, 90), "Before  vs  After  —  same screen, re-themed to the Kamaan brand", font=b, fill=hx("#b6ad9d"))

def panel(x0, label, theme, accent_label):
    pw, ph = 560, 600
    y0 = 150
    d.text((x0, y0 - 34), label, font=h, fill=hx("#f3efe6"))
    # page canvas
    d.rounded_rectangle((x0, y0, x0+pw, y0+ph), radius=14, fill=hx(theme["page"]),
                        outline=hx(theme["border"]), width=1)
    # sidebar
    sb_w = 150
    d.rounded_rectangle((x0+12, y0+12, x0+12+sb_w, y0+ph-12), radius=10, fill=hx(theme["sidebar"]))
    nav = ["Overview", "Clients", "Invoices", "Marketing"]
    ny = y0 + 30
    for i, n in enumerate(nav):
        if i == 3:  # active item
            d.rounded_rectangle((x0+22, ny-6, x0+12+sb_w-10, ny+22), radius=8, fill=hx(theme["active"]))
            d.text((x0+34, ny), n, font=bb, fill=hx(theme["active_text"]))
        else:
            d.text((x0+34, ny), n, font=b, fill=hx(theme["muted"]))
        ny += 40
    # main area
    mx = x0 + 12 + sb_w + 16
    mw = x0 + pw - 12 - mx
    # header
    d.rounded_rectangle((mx, y0+12, mx+mw, y0+58), radius=10, fill=hx(theme["sidebar"]))
    d.text((mx+16, y0+26), "Marketing  ›  SEO", font=bb, fill=hx(theme["text"]))
    # KPI card
    cy = y0 + 74
    d.rounded_rectangle((mx, cy, mx+mw, cy+120), radius=12, fill=hx(theme["card"]),
                        outline=hx(theme["border"]), width=1)
    d.text((mx+18, cy+16), "CLICKS", font=sm, fill=hx(theme["muted"]))
    d.text((mx+18, cy+40), "1,284", font=big, fill=hx(theme["text"]))
    # button (accent)
    d.rounded_rectangle((mx+mw-150, cy+60, mx+mw-18, cy+96), radius=9, fill=hx(theme["accent"]))
    d.text((mx+mw-128, cy+69), "Add keyword", font=bb, fill=hx(theme["accent_text"]))
    # input
    iy = cy + 140
    d.rounded_rectangle((mx, iy, mx+mw, iy+40), radius=9, fill=hx(theme["input"]),
                        outline=hx(theme["border_strong"]), width=1)
    d.text((mx+14, iy+10), "branding agency london", font=b, fill=hx(theme["muted"]))
    # table header + rows
    ty = iy + 60
    d.rounded_rectangle((mx, ty, mx+mw, ty+34), radius=8, fill=hx(theme["input"]))
    d.text((mx+14, ty+9), "QUERY", font=sm, fill=hx(theme["muted"]))
    d.text((mx+mw-90, ty+9), "CLICKS", font=sm, fill=hx(theme["muted"]))
    for r in range(3):
        ry = ty + 34 + r*36
        d.line((mx, ry+34, mx+mw, ry+34), fill=hx(theme["border"]), width=1)
        d.text((mx+14, ry+9), ["web design","logo design","seo agency"][r], font=b, fill=hx(theme["text"]))
        d.text((mx+mw-70, ry+9), ["42","31","27"][r], font=b, fill=hx(theme["text"]))
    # caption
    d.text((x0, y0+ph+16), accent_label, font=sm, fill=hx("#8c8478"))

before = {
    "page": "#0b0f14", "sidebar": "#111827", "card": "#151b26", "input": "#1a2230",
    "border": "#1c2530", "border_strong": "#222c39",
    "text": "#f1f5f9", "muted": "#7e8a9c",
    "active": "#1e2b45", "active_text": "#9db6e8",
    "accent": "#2563eb", "accent_text": "#ffffff",
}
after = {
    "page": "#0d0c0b", "sidebar": "#161412", "card": "#1d1a16", "input": "#272320",
    "border": "#2a2620", "border_strong": "#37322a",
    "text": "#f3efe6", "muted": "#b6ad9d",
    "active": "#ff4d1c", "active_text": "#1a0d07",
    "accent": "#ff4d1c", "accent_text": "#1a0d07",
}

panel(48, "BEFORE", before, "Cold blue-grey · faint edges · generic blue · Inter")
panel(672, "AFTER", after, "Warm ink · clear layers · Signal Orange · Playfair + DM Sans")

img.save(OUT)
print(f"Saved {OUT} ({W}x{H})")
