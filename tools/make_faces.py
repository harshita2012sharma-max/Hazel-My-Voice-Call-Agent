"""
make_faces.py — Hazel ki badi images ko app ke liye chhota aur saaf banata hai.

Kya karta hai (simple words mein):
  1. Har image ka kaala (black) background hatata hai → transparent.
     Trick: "flood fill" — kinaare (border) se shuru karke jitna kaala area judha hua hai
     sirf wahi hatata hai. Isliye Hazel ke andar ke kaale kaan safe rehte hain
     (wo brown outline ke andar band hain, border se jude nahi).
  2. Khaali jagah kaat-ta hai (crop), 360x360 canvas pe beech mein rakhta hai.
  3. WebP format mein save karta hai (PNG se ~20x chhota).
  4. Speaking image se ek "mouth closed" copy banata hai — app dono ko
     jaldi-jaldi badal ke mouth hilata hai.
  5. App icons (192, 512) banata hai.

Chalane ka tarika:
  python tools/make_faces.py web/assets/source web/assets/faces
"""
import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

# app state  ->  source file ka naam (Harshita ki images)
MAPPING = {
    "sleeping": "Hazel-sleeping.png",
    "idle": "Hazel-greeting-hello.png",
    "listening": "Hazel-listening.png",
    "speaking": "Hazel-speaking.png",
    "surprised": "Hazel-surprised.png",
    "thinking": "Hazel-thinking.png",
    "confused": "Haezl-confused.png",
    "bye": "Hazel-bye.png",
    "happy": "Hazel full with body .png",
    "excited": "hazel-happy-excited.png",
}
OPTIONAL = {"sad": "Hazel-sad.png"}  # baad mein daalo to apne aap use hogi

SIZE = 360          # final canvas size (px)
DARK = 40           # isse kam brightness = background black maana jayega
QUALITY = 80        # WebP quality


def remove_black_background(img: Image.Image) -> Image.Image:
    """Border se jude kaale pixels ko transparent banao (flood fill / BFS)."""
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    mask = Image.new("L", (w, h), 255)   # 255 = rakho, 0 = hatao
    mpx = mask.load()
    while q:
        x, y = q.pop()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        r, g, b, a = px[x, y]
        if max(r, g, b) >= DARK:
            continue
        mpx[x, y] = 0
        if x > 0: q.append((x - 1, y))
        if x < w - 1: q.append((x + 1, y))
        if y > 0: q.append((x, y - 1))
        if y < h - 1: q.append((x, y + 1))
    # kinaare thode soft, taaki jagged na lage
    mask = mask.filter(ImageFilter.GaussianBlur(1.2))
    img.putalpha(mask)
    return img


def fit(img: Image.Image) -> Image.Image:
    """Khaali hissa kaato, 360x360 square ke beech mein rakho."""
    bbox = img.getchannel("A").point(lambda a: 255 if a > 20 else 0).getbbox()
    img = img.crop(bbox)
    pad = int(max(img.size) * 0.04)
    side = max(img.size) + 2 * pad
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(img, ((side - img.width) // 2, (side - img.height) // 2))
    return canvas.resize((SIZE, SIZE), Image.LANCZOS)


def close_mouth(img: Image.Image) -> Image.Image:
    """Speaking face ka khula mouth band karo: lal hissa dhundo, cream se bharo, smile line kheecho."""
    out = img.copy()
    px = out.load()
    w, h = out.size
    pts = [(x, y) for y in range(int(h * 0.35), int(h * 0.85)) for x in range(int(w * 0.25), int(w * 0.80))
           if px[x, y][3] > 200 and px[x, y][0] > 190 and px[x, y][1] < 150 and px[x, y][2] < 150]
    # Outline ke kuch orange pixels bhi "lal" lagte hain — isliye 20px ke dabbe banao
    # aur sirf ghane (dense) dabbe rakho: wahi asli mouth hai.
    cells = {}
    for x, y in pts:
        cells.setdefault((x // 20, y // 20), []).append((x, y))
    pts = [p for group in cells.values() if len(group) > 25 for p in group]
    if not pts:
        print("  ! mouth nahi mila, closed frame = same image")
        return out
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    print(f"  mouth box: x {x0}-{x1}, y {y0}-{y1}")
    pad = 6                                           # mouth ki dark outline (~3-4 px) bhi dhak do
    padx = 12                                         # mouth ke upar wale kone chaude hote hain
    # face ka cream color: mouth ke bilkul left/right (same line) ka pixel
    my = (y0 + y1) // 2
    samples = [px[x, my][:3] for x in (x0 - padx - 3, x0 - padx - 5, x1 + padx + 3, x1 + padx + 5)]
    cream = tuple(sorted(c[i] for c in samples)[len(samples) // 2] for i in range(3)) + (255,)
    # patch 4x bada bana ke chhota karo = smooth kinare (anti-aliasing)
    S = 4
    big = Image.new("L", (w * S, h * S), 0)
    ImageDraw.Draw(big).rounded_rectangle([(x0 - padx) * S, (y0 - pad - 1) * S, (x1 + padx) * S, (y1 + pad) * S],
                                          radius=(x1 - x0) // 3 * S, fill=255)
    mask = big.resize((w, h), Image.LANCZOS)
    out.paste(Image.new("RGBA", out.size, cream), (0, 0), mask)
    # chhoti cute smile (mouth ke upar wale hisse pe)
    d = ImageDraw.Draw(out)
    cx, cy = (x0 + x1) // 2, y0
    sw = int((x1 - x0) * 0.55)
    d.arc([cx - sw, cy - sw // 2, cx + sw, cy + sw // 2 + 2], start=15, end=165,
          fill=(58, 30, 18, 255), width=max(2, (x1 - x0) // 9))
    return out


def make_icon(face: Image.Image, size: int, out: Path) -> None:
    """Yellow circle pe idle face = app icon."""
    icon = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(icon).ellipse([0, 0, size - 1, size - 1], fill=(255, 212, 59, 255))
    f = face.resize((int(size * 0.86), int(size * 0.86)), Image.LANCZOS)
    icon.alpha_composite(f, ((size - f.width) // 2, (size - f.height) // 2 + size // 40))
    icon.save(out, optimize=True)


def main(src_dir: str, out_dir: str) -> None:
    src, out = Path(src_dir), Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    faces = {}
    items = dict(MAPPING)
    items.update({k: v for k, v in OPTIONAL.items() if (src / v).exists()})
    for state, fname in items.items():
        path = src / fname
        if not path.exists():
            sys.exit(f"Missing image: {path}")
        face = fit(remove_black_background(Image.open(path)))
        faces[state] = face
        face.save(out / f"{state}.webp", "WEBP", quality=QUALITY, method=6)
        print(f"{state:16} <- {fname:28} {(out / f'{state}.webp').stat().st_size // 1024} KB")
    closed = close_mouth(faces["speaking"])
    closed.save(out / "speaking-closed.webp", "WEBP", quality=QUALITY, method=6)
    print(f"{'speaking-closed':16} <- (generated)")
    make_icon(faces["idle"], 192, out.parent / "icon-192.png")
    make_icon(faces["idle"], 512, out.parent / "icon-512.png")
    print("icons done")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: python tools/make_faces.py <source_dir> <out_dir>")
    main(sys.argv[1], sys.argv[2])
