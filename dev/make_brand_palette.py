"""Render a Kamaan Solutions brand palette sheet to PNG (Pillow)."""
from PIL import Image, ImageDraw, ImageFont

OUT = "BRAND-palette.png"

GROUPS = [
    ("CORE — the foundation", [
        ("Ink Black", "#0A0A0A"),
        ("Ivory / Cream", "#FFFDDB"),
        ("Soft Cream", "#F5F0E8"),
        ("Pure White", "#FFFFFF"),
    ]),
    ("SIGNATURE ACCENT — the pop (use sparingly)", [
        ("Signal Orange", "#FF4D1C"),
        ("Deep Orange", "#E84030"),
    ]),
    ("BRAND BLUE — lighter sections", [
        ("Brand Navy", "#0A2A6D"),
        ("Midnight Text", "#10213E"),
        ("Slate", "#70819E"),
        ("Page Mist", "#F7F8FC"),
    ]),
    ("SUPPORTING ACCENTS — section flavours", [
        ("Warm Gold / Sand", "#BBAC97"),
        ("Mint", "#74F9D5"),
        ("Sky Blue", "#8BD0FF"),
    ]),
    ("NEUTRALS", [
        ("Charcoal Surface", "#141414"),
        ("Graphite", "#3A3A3A"),
        ("Off-White", "#E8E4DC"),
    ]),
]

def hx(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def text_on(rgb):
    lum = 0.299*rgb[0] + 0.587*rgb[1] + 0.114*rgb[2]
    return (10, 10, 10) if lum > 150 else (255, 253, 219)

def font(paths, size):
    for p in paths:
        try:
            return ImageFont.truetype(p, size)
        except Exception:
            continue
    return ImageFont.load_default()

F = "C:/Windows/Fonts/"
serif_b = font([F+"georgiab.ttf", F+"timesbd.ttf"], 54)
sub     = font([F+"georgia.ttf", F+"times.ttf"], 24)
grp     = font([F+"arialbd.ttf"], 26)
name_f  = font([F+"arialbd.ttf"], 27)
hex_f   = font([F+"consola.ttf", F+"cour.ttf"], 23)
foot_f  = font([F+"arial.ttf"], 22)

# Layout
W = 1260
M = 64
COLS = 3
GAP = 26
CARD_W = (W - 2*M - (COLS-1)*GAP) // COLS
CARD_H = 158
BG = hx("#FAF7F1")
INK = (10, 10, 10)

# Pre-compute height
def rows_for(n):
    return (n + COLS - 1) // COLS

y = 0
y += 50 + 60 + 44                  # title + subtitle + gap
for _, items in GROUPS:
    y += 46                        # group label
    y += rows_for(len(items)) * (CARD_H + GAP)
    y += 24                        # gap after group
y += 70                            # footer
H = y + M

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

# Header
yy = M
d.text((M, yy), "KAMAAN SOLUTIONS", font=serif_b, fill=INK); yy += 64
d.text((M, yy), "Brand Palette  ·  every colour with its exact code", font=sub, fill=(80, 80, 80)); yy += 50
d.line((M, yy, W-M, yy), fill=(216, 210, 198), width=2); yy += 38

for label, items in GROUPS:
    d.text((M, yy), label, font=grp, fill=INK); yy += 46
    for i, (nm, code) in enumerate(items):
        col = i % COLS
        if col == 0 and i != 0:
            yy += CARD_H + GAP
        x = M + col*(CARD_W + GAP)
        rgb = hx(code)
        d.rounded_rectangle((x, yy, x+CARD_W, yy+CARD_H), radius=14, fill=rgb,
                            outline=(216, 210, 198) if sum(rgb) > 720 else None, width=2)
        tc = text_on(rgb)
        d.text((x+20, yy+CARD_H-66), nm, font=name_f, fill=tc)
        d.text((x+20, yy+CARD_H-34), code.upper(), font=hex_f, fill=tc)
    yy += CARD_H + 24

d.line((M, yy, W-M, yy), fill=(216, 210, 198), width=2); yy += 22
d.text((M, yy),
       "Fonts:  Playfair Display (headlines)  ·  DM Sans (body)  ·  Bebas Neue (impact)  ·  IBM Plex Mono (labels)",
       font=foot_f, fill=(80, 80, 80))

img.save(OUT)
print(f"Saved {OUT}  ({W}x{H})")
