"""
make_faces.py — Hazel ki badi images ko app ke liye chhota aur saaf banata hai.

Kya karta hai (simple words mein):
  1. Har image ka kaala (black) background hatata hai → transparent.
     Trick: "flood fill" — kinaare (border) se shuru karke jitna kaala area judha hua hai
     sirf wahi hatata hai. Isliye Hazel ke andar ke kaale kaan safe rehte hain
     (wo brown outline ke andar band hain, border se jude nahi).
  2. Khaali jagah kaat-ta hai (crop), 360x360 canvas pe beech mein rakhta hai.
  3. WebP format mein save karta hai (PNG se ~20x chhota).
  4. Speaking image se mouth mita ke "speaking-base" banata hai — app uske upar
     SVG mouth (4 shapes) lagati hai jo bolte waqt badalte hain.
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


# In faces se alag-thalag tukde (Zzz, sparkles) hata do — app unhe alag 3D mein udaati hai
ONLY_BODY = {"sleeping"}


def keep_largest(img: Image.Image) -> Image.Image:
    """Sirf sabse bada juda hua hissa (Hazel ka body) rakho, baaki chhote tukde transparent."""
    w, h = img.size
    a = img.getchannel("A").point(lambda v: 255 if v > 40 else 0).load()
    seen = bytearray(w * h)
    best = []
    for y0 in range(h):
        for x0 in range(w):
            if a[x0, y0] and not seen[y0 * w + x0]:
                comp, stack = [], [(x0, y0)]
                seen[y0 * w + x0] = 1
                while stack:
                    x, y = stack.pop()
                    comp.append((x, y))
                    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                        if 0 <= nx < w and 0 <= ny < h and a[nx, ny] and not seen[ny * w + nx]:
                            seen[ny * w + nx] = 1
                            stack.append((nx, ny))
                if len(comp) > len(best):
                    best = comp
    keep = Image.new("L", (w, h), 0)
    kp = keep.load()
    for x, y in best:
        kp[x, y] = 255
    keep = keep.filter(ImageFilter.MaxFilter(5))      # kinare ki halki chamak bhi bache
    out = img.copy()
    out.putalpha(Image.composite(img.getchannel("A"), Image.new("L", (w, h), 0), keep))
    return out


def fit(img: Image.Image) -> Image.Image:
    """Khaali hissa kaato, 360x360 square mein neeche-beech rakho."""
    bbox = img.getchannel("A").point(lambda a: 255 if a > 20 else 0).getbbox()
    img = img.crop(bbox)
    pad = int(max(img.size) * 0.04)
    side = max(img.size) + 2 * pad
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    # neeche align (pair stand pe tike), beech mein left-right
    canvas.paste(img, ((side - img.width) // 2, side - img.height - pad))
    return canvas.resize((SIZE, SIZE), Image.LANCZOS)


def erase_mouth(img: Image.Image) -> Image.Image:
    """Speaking face se mouth poori tarah mita do (cream se bhar do). App upar SVG mouth lagati hai."""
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
    # Mouth ke aas-paas ke area mein har pixel dekho:
    #   cream (face)  → rehne do
    #   blush (gaal)  → rehne do
    #   baaki sab (dark outline, lal andar, jeebh, kinaare ke mix pixels) → cream se badlo
    # Isse poora mouth saaf mit jaata hai, koi tukda nahi bachta.
    is_blush = lambda r, g, b: r > 225 and 140 < g < 215 and b < 215 and r - g > 25
    X0, X1, Y0, Y1 = x0 - 16, x1 + 17, y0 - 10, y1 + 11
    # face ka asli cream: isi area ke saaf (cream) pixels ka median → patch bilkul match karta hai
    cream_pts = [px[x, y][:3] for y in range(Y0, Y1) for x in range(X0, X1) if min(px[x, y][:3]) >= 230]
    cream = tuple(sorted(c[i] for c in cream_pts)[len(cream_pts) // 2] for i in range(3)) + (255,)
    for y in range(Y0, Y1):
        for x in range(X0, X1):
            r, g, b, a = px[x, y]
            inside = x0 - 2 <= x <= x1 + 2 and y0 - 2 <= y <= y1 + 2   # mouth ke andar = sab mitao (jeebh bhi)
            if inside or (min(r, g, b) < 230 and not is_blush(r, g, b)):
                px[x, y] = cream
    # Mouth ka center + size (360px canvas mein) — style.css mein SVG mouth yahin lagta hai
    print(f"  MOUTH center=({(x0 + x1) / 2:.1f}, {(y0 + y1) / 2:.1f}) width={x1 - x0 + 12} (canvas {w})")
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
        clean = remove_black_background(Image.open(path))
        if state in ONLY_BODY:
            clean = keep_largest(clean)
        face = fit(clean)
        faces[state] = face
        face.save(out / f"{state}.webp", "WEBP", quality=QUALITY, method=6)
        print(f"{state:16} <- {fname:28} {(out / f'{state}.webp').stat().st_size // 1024} KB")
    base = erase_mouth(faces["speaking"])
    base.save(out / "speaking-base.webp", "WEBP", quality=QUALITY, method=6)
    print(f"{'speaking-base':16} <- (generated, mouth hata diya)")
    make_icon(faces["idle"], 192, out.parent / "icon-192.png")
    make_icon(faces["idle"], 512, out.parent / "icon-512.png")
    print("icons done")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: python tools/make_faces.py <source_dir> <out_dir>")
    main(sys.argv[1], sys.argv[2])
