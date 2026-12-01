"""Art-style treatments (Zack, 2026-11-27: "find our own art style and strictly stay to that as a style sheet"; "the art needs to be
more subtle"). A draft image (AI, a render or a code drawing) is only a starting composition: a fixed treatment repaints it in one
of three candidate Learn Retro styles, with a fixed palette, a dark value range and one shared texture, so nothing comes out loud.

  ../.venv/bin/python tools/style_treat.py <draft.png> <out_dir> [name]
writes <name>-screenprint.png, <name>-inkwash.png, <name>-diorama.png at 1920x1080.
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

W, H = 1920, 1080
RNG = np.random.default_rng(7)

def hexc(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255

def load(path):
    im = Image.open(path).convert('RGB').resize((W, H), Image.LANCZOS)
    return np.asarray(im, np.float32) / 255

def lum(a): return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722

def menu_shade(x0=0.30, x1=0.55, floor=0.35):
    """the left part, where the menu sits, is held darker (a soft ramp, not a hard edge)"""
    x = np.linspace(0, 1, W)[None, :]
    return np.clip(floor + (1 - floor) * (x - x0) / (x1 - x0), floor, 1) * np.ones((H, 1))

def grain(a, amt=0.035, blotch=0.06):
    n = RNG.normal(0, amt, (H, W, 1)).astype(np.float32)
    low = nd.gaussian_filter(RNG.normal(0, 1, (H // 8, W // 8)).astype(np.float32), 6)
    low = np.asarray(Image.fromarray(((low - low.min()) / (np.ptp(low) + 1e-6) * 255).astype(np.uint8)).resize((W, H), Image.BILINEAR), np.float32) / 255
    return np.clip(a * (1 - blotch / 2 + blotch * low[..., None]) + n, 0, 1)

def save(a, path): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(path, optimize=True)

def screen(period, angle):
    """a halftone dot screen: 0..1 per pixel"""
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    c, s = np.cos(angle), np.sin(angle)
    u, v = (x * c - y * s) * 2 * np.pi / period, (x * s + y * c) * 2 * np.pi / period
    return (np.cos(u) + np.cos(v)) / 4 + 0.5

# A. Screenprint: four inks on dark stock, the steps between them made of halftone dots, the lightest ink slightly off register.
def screenprint(src):
    L = nd.gaussian_filter(lum(src), 1.6)
    L = np.clip((L - 0.04) / 0.8, 0, 1) ** 1.15 * menu_shade()
    inks = [hexc('#16110e'), hexc('#3a2616'), hexc('#7d5a2e'), hexc('#c9ad7e')]
    n = len(inks) - 1
    def layer(Lx):
        t = Lx * n; b = np.floor(t).clip(0, n - 1); f = t - b
        return (b + (f > screen(6.5, np.radians(22))).astype(np.float32)).clip(0, n).astype(int)
    idx = layer(L)
    out = np.stack(inks)[idx]
    # the top ink printed off register by a couple of pixels
    top = layer(np.roll(L, (2, 3), axis=(0, 1))) == n
    out[top] = inks[n]; out[(idx == n) & ~top] = inks[n - 1]
    # the one accent: the very brightest spots in a muted brand orange
    hot = L > np.quantile(L, 0.996); out[hot] = hexc('#c8643a')
    return grain(out, 0.03, 0.10)

# B. Ink and wash: a dark sepia wash for the tones, fine ink lines from the shapes' edges, one muted gold where the light is.
def inkwash(src):
    L = nd.gaussian_filter(lum(src), 2.2)
    # even exposure: the scene's general light (not one bright lamp) sets the level, so dark and bright drafts land in the same range
    L = np.clip(L / max(0.12, float(np.quantile(L, 0.96))) * 0.62, 0, 1)
    L = np.clip((L - 0.02) / 0.9, 0, 1) ** 1.05 * menu_shade(0.28, 0.5, 0.45)
    stops = [(0, '#0d0a08'), (0.35, '#2a1f17'), (0.7, '#5c4936'), (1, '#9c8466')]
    xs = [s for s, _ in stops]; cs = np.stack([hexc(c) for _, c in stops])
    wash = np.stack([np.interp(L, xs, cs[:, k]) for k in range(3)], -1)
    E = np.hypot(nd.sobel(nd.gaussian_filter(lum(src), 1.4), 0), nd.sobel(nd.gaussian_filter(lum(src), 1.4), 1))
    ink = np.clip((E - np.quantile(E, 0.86)) / (np.quantile(E, 0.985) - np.quantile(E, 0.86) + 1e-6), 0, 1) * 0.55 * menu_shade(0.25, 0.5, 0.3)
    out = wash * (1 - ink[..., None]) + hexc('#070504') * ink[..., None]
    glowm = nd.gaussian_filter((L > np.quantile(L, 0.97)).astype(np.float32), 14)
    out = out * (1 - 0.45 * glowm[..., None]) + hexc('#b08240') * 0.45 * glowm[..., None]
    return grain(out, 0.028, 0.16)

# C. Matte diorama: the light broken into a few soft tonal bands with smooth steps between them, the main forms kept as faint lines,
# muted color: flat and calm, like the duel boards.
def diorama(src):
    L = nd.gaussian_filter(lum(src), 4.5)
    L = np.clip((L - 0.03) / 0.85, 0, 1) ** 1.2 * menu_shade(0.3, 0.55, 0.4)
    n = 6; t = L * n; b = np.floor(t); f = t - b
    f = np.clip((f - 0.35) / 0.3, 0, 1); f = f * f * (3 - 2 * f)       # each band flat, with a short smooth step to the next
    Lq = np.clip((b + f) / n, 0, 1)
    stops = [(0, '#120e0c'), (0.25, '#2a1e16'), (0.5, '#4e3822'), (0.75, '#86663c'), (1, '#c4a878')]
    xs = [s_ for s_, _ in stops]; cs = np.stack([hexc(c) for _, c in stops])
    out = np.stack([np.interp(Lq, xs, cs[:, k]) for k in range(3)], -1)
    G = nd.gaussian_filter(lum(src), 2.5); E = np.hypot(nd.sobel(G, 0), nd.sobel(G, 1))
    line = np.clip((E - np.quantile(E, 0.9)) / (np.quantile(E, 0.99) - np.quantile(E, 0.9) + 1e-6), 0, 1) * 0.22 * menu_shade(0.3, 0.55, 0.2)
    out = out * (1 - line[..., None]) + hexc('#d8c09a') * line[..., None] * 0.6 + out * line[..., None] * 0.4
    y = np.linspace(0, 1, H)[:, None, None]; out = out * (0.92 + 0.12 * (1 - y))
    return grain(out, 0.02, 0.07)

if __name__ == '__main__':
    # tools/style_treat.py <draft.png> <out_dir> [name]        all three styles for one draft
    # tools/style_treat.py --inkwash <drafts_dir> <out_dir>     the house style (ink and wash) for every draft in a folder
    if sys.argv[1] == '--inkwash':
        src_dir, out = sys.argv[2], sys.argv[3]; os.makedirs(out, exist_ok=True)
        for fn in sorted(os.listdir(src_dir)):
            if fn.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
                save(inkwash(load(os.path.join(src_dir, fn))), os.path.join(out, os.path.splitext(fn)[0] + '.png')); print('wrote', fn)
        sys.exit(0)
    src, out = sys.argv[1], sys.argv[2]; name = sys.argv[3] if len(sys.argv) > 3 else 'vault'
    os.makedirs(out, exist_ok=True); s = load(src)
    for f in (screenprint, inkwash, diorama):
        save(f(s), os.path.join(out, f'{name}-{f.__name__}.png')); print('wrote', f.__name__)
