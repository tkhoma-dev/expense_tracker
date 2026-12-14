#!/usr/bin/env python3
"""Generate the Expense Tracker app icon set.

Draws an original blue piggy-bank icon (no stock assets) and writes every
image Expo needs:

    assets/icon.png                     1024x1024  full-bleed icon
    assets/android-icon-foreground.png  1024x1024  transparent, safe zone
    assets/android-icon-background.png  1024x1024  gradient plate
    assets/android-icon-monochrome.png  1024x1024  transparent silhouette
    assets/splash-icon.png              1024x1024  transparent
    assets/favicon.png                    48x48    web favicon

Run:  python3 scripts/generate-icons.py
"""

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets"

SS = 2                      # supersampling factor
U = 1024 * SS               # working canvas
FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

# --- palette ---------------------------------------------------------------
BG_TOP = (247, 251, 255)
BG_BOT = (201, 227, 255)

BODY_TOP = (96, 183, 238)
BODY_BOT = (38, 126, 190)
BODY_HI = (255, 255, 255)
BODY_SHADE = (12, 58, 94)

EAR_TOP = (74, 162, 220)
EAR_BOT = (30, 108, 165)
EAR_INNER = (18, 68, 106)

SNOUT_TOP = (110, 195, 242)
SNOUT_BOT = (42, 133, 194)
NOSTRIL = (14, 54, 84)

LEG_TOP = (50, 140, 198)
LEG_BOT = (30, 104, 158)

EYE = (14, 40, 62)
GLINT = (255, 255, 255)

SLOT = (11, 38, 58)
SLOT_LIP = (150, 210, 245)

COIN_RIM = (206, 138, 16)
COIN_FACE = (250, 190, 62)
COIN_INNER = (255, 213, 118)
COIN_SYMBOL = (255, 253, 245)

SHADOW = (14, 52, 84)


def s(v):
    """Scale a value from the 1024 design space to the working canvas."""
    return v * SS


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def vgradient(size, top, bottom):
    w, h = size
    img = Image.new("RGB", size)
    draw = ImageDraw.Draw(img)
    for y in range(h):
        draw.line([(0, y), (w - 1, y)], fill=lerp(top, bottom, y / max(1, h - 1)))
    return img


def radial_alpha(size, center=(0.5, 0.5), radius=0.62):
    n = 128
    cx, cy = center[0] * n, center[1] * n
    span = radius * n
    data = []
    for y in range(n):
        for x in range(n):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5 / span
            data.append(round(255 * max(0.0, 1.0 - min(1.0, d))))
    img = Image.new("L", (n, n))
    img.putdata(data)
    return img.resize(size, Image.LANCZOS)


def mask_of(kind, box=None, radius=0, rotate=0, points=None, round_px=0):
    mask = Image.new("L", (U, U), 0)
    draw = ImageDraw.Draw(mask)
    if kind == "ellipse":
        draw.ellipse(box, fill=255)
    elif kind == "rounded":
        draw.rounded_rectangle(box, radius=radius, fill=255)
    elif kind == "polygon":
        draw.polygon(points, fill=255)
        if round_px:
            mask = mask.filter(ImageFilter.GaussianBlur(s(round_px)))
            mask = mask.point(lambda v: 255 if v > 128 else 0)
    if rotate:
        cx = (box[0] + box[2]) / 2
        cy = (box[1] + box[3]) / 2
        mask = mask.rotate(rotate, resample=Image.BICUBIC, center=(cx, cy))
    return mask


def paint(base, mask, top, bottom):
    base.paste(vgradient((U, U), top, bottom), (0, 0), mask)


def soft(mask, radius):
    return mask.filter(ImageFilter.GaussianBlur(s(radius)))


def clip(mask, boundary):
    return Image.composite(mask, Image.new("L", (U, U), 0), boundary)


def render_subject(mono=False):
    img = Image.new("RGBA", (U, U), (0, 0, 0, 0))

    holes = Image.new("L", (U, U), 0)

    def hole(mask):
        """In monochrome mode details become transparent cut-outs."""
        if mono:
            holes.paste(ImageChops.lighter(holes, mask), (0, 0))

    def solid(color, mask, alpha=255):
        """Opaque fill, or a properly alpha-blended tint when alpha < 255."""
        if mono:
            color, alpha = (255, 255, 255), 255
        layer = Image.new("RGBA", (U, U), (0, 0, 0, 0))
        layer.paste(Image.new("RGBA", (U, U), color + (255,)), (0, 0), mask)
        if alpha < 255:
            layer.putalpha(layer.getchannel("A").point(lambda v: v * alpha // 255))
        img.alpha_composite(layer)

    def color(top, bottom, mask):
        if mono:
            solid((255, 255, 255), mask)
        else:
            paint(img, mask, top, bottom)

    def drop_shadow(mask, dx, dy, blur, alpha):
        if mono:
            return
        ghost = Image.new("L", (U, U), 0)
        ghost.paste(mask, (s(dx), s(dy)))
        solid((10, 44, 72), soft(ghost, blur), alpha)

    # ---- legs ------------------------------------------------------------
    legs = Image.new("L", (U, U), 0)
    d = ImageDraw.Draw(legs)
    d.rounded_rectangle((s(348), s(712), s(478), s(856)), radius=s(38), fill=255)
    d.rounded_rectangle((s(622), s(712), s(752), s(856)), radius=s(38), fill=255)
    color(LEG_TOP, LEG_BOT, legs)

    # ---- body ------------------------------------------------------------
    body = mask_of("ellipse", (s(248), s(378), s(832), s(806)))
    color(BODY_TOP, BODY_BOT, body)

    if not mono:
        sheen = radial_alpha((U, U), center=(0.34, 0.18), radius=0.38)
        solid(BODY_HI, clip(sheen, body), 55)
        shade = radial_alpha((U, U), center=(0.90, 1.00), radius=0.52)
        solid(BODY_SHADE, clip(shade, body), 55)

    # ---- ear -------------------------------------------------------------
    ear = mask_of("polygon",
                  points=[(s(334), s(508)), (s(398), s(292)), (s(498), s(462))], round_px=34)
    drop_shadow(ear, 4, 8, 10, 40)
    color(EAR_TOP, EAR_BOT, ear)
    inner = mask_of("polygon",
                    points=[(s(368), s(474)), (s(400), s(354)), (s(458), s(438))], round_px=22)
    solid(EAR_INNER, inner)
    hole(inner)

    # ---- snout -----------------------------------------------------------
    snout = mask_of("ellipse", (s(198), s(596), s(384), s(764)))
    drop_shadow(snout, 6, 9, 16, 32)
    color(SNOUT_TOP, SNOUT_BOT, snout)
    if not mono:
        hi = radial_alpha((U, U), center=(0.19, 0.30), radius=0.17)
        solid(BODY_HI, clip(hi, snout), 70)

    nostril = Image.new("L", (U, U), 0)
    d = ImageDraw.Draw(nostril)
    d.ellipse((s(252), s(656), s(280), s(704)), fill=255)
    d.ellipse((s(306), s(656), s(334), s(704)), fill=255)
    solid(NOSTRIL, nostril)
    hole(nostril)

    # ---- eye -------------------------------------------------------------
    eye = mask_of("ellipse", (s(398), s(510), s(456), s(568)))
    solid(EYE, eye)
    hole(eye)
    if not mono:
        solid(GLINT, mask_of("ellipse", (s(434), s(520), s(450), s(536))), 235)

    # ---- coin ------------------------------------------------------------
    cx, cy, r = s(650), s(294), s(92)

    def circle(ccx, ccy, rr):
        return mask_of("ellipse", (ccx - rr, ccy - rr, ccx + rr, ccy + rr))

    if not mono:
        solid((8, 30, 48), circle(cx, cy + s(14), r), 55)
    solid(COIN_RIM, circle(cx, cy + s(5), r))
    face = circle(cx, cy, r - s(2))
    if mono:
        solid((255, 255, 255), face)
    else:
        solid(COIN_FACE, face)
        solid(COIN_INNER, circle(cx, cy, r - s(22)), 110)
        glyph = Image.new("RGBA", (U, U), (0, 0, 0, 0))
        font = ImageFont.truetype(FONT_PATH, s(122))
        draw = ImageDraw.Draw(glyph)
        box = draw.textbbox((0, 0), "$", font=font)
        draw.text((cx - (box[2] + box[0]) / 2, cy - (box[3] + box[1]) / 2 - s(8)),
                  "$", font=font, fill=COIN_SYMBOL + (255,))
        glyph.putalpha(clip(glyph.getchannel("A"), face))
        img.alpha_composite(glyph)

    # ---- slot -------------------------------------------------------------
    slot = mask_of("rounded", (s(538), s(394), s(706), s(424)), radius=s(15), rotate=-7)
    solid(SLOT, slot)
    hole(slot)

    if mono:
        img.putalpha(ImageChops.subtract(img.getchannel("A"), holes))

    return img


def fit(img, canvas, height_ratio):
    bbox = img.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    subject = img.crop(bbox)
    target_h = int(canvas * height_ratio)
    subject = subject.resize(
        (max(1, round(subject.width * target_h / subject.height)), target_h), Image.LANCZOS)
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    out.alpha_composite(subject, ((canvas - subject.width) // 2, (canvas - subject.height) // 2))
    return out


def background(canvas):
    img = vgradient((canvas, canvas), BG_TOP, BG_BOT).convert("RGBA")
    glow = Image.new("RGBA", (canvas, canvas), (255, 255, 255, 0))
    glow.putalpha(radial_alpha((canvas, canvas), center=(0.42, 0.28), radius=0.80).point(
        lambda v: int(v * 0.5)))
    return Image.alpha_composite(img, glow)


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    subject = render_subject()
    mono = render_subject(mono=True)

    icon = background(1024)
    shadow = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse((s(250), s(824), s(836), s(892)), fill=SHADOW + (52,))
    icon = Image.alpha_composite(icon, shadow.filter(ImageFilter.GaussianBlur(s(14))))
    icon = Image.alpha_composite(icon, fit(subject, 1024, 0.82))
    icon.convert("RGB").save(OUT / "icon.png", optimize=True)

    fit(subject, 1024, 0.58).save(OUT / "android-icon-foreground.png", optimize=True)
    background(1024).convert("RGB").save(OUT / "android-icon-background.png", optimize=True)
    fit(mono, 1024, 0.58).save(OUT / "android-icon-monochrome.png", optimize=True)
    fit(subject, 1024, 0.52).save(OUT / "splash-icon.png", optimize=True)
    icon.convert("RGB").resize((48, 48), Image.LANCZOS).save(OUT / "favicon.png", optimize=True)

    for name in ("icon.png", "android-icon-foreground.png", "android-icon-background.png",
                 "android-icon-monochrome.png", "splash-icon.png", "favicon.png"):
        p = OUT / name
        print(f"{p.relative_to(ROOT)}  {Image.open(p).size}")


if __name__ == "__main__":
    main()
