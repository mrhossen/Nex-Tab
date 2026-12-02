"""Measures text contrast from the images tests/e2e/audit.spec.ts saves. Usage: python3 scripts/contrast.py <folder>"""
import glob, os, sys
import numpy as np
from PIL import Image

INK = {'light': ((20, 22, 27), .68), 'dark': ((244, 245, 248), .70)}  # --glass-muted in core.css

def lin(c):
    c = c / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

def lum(rgb):
    r, g, b = lin(rgb[..., 0]), lin(rgb[..., 1]), lin(rgb[..., 2])
    return .2126 * r + .7152 * g + .0722 * b

worst = []
for f in sorted(glob.glob(os.path.join(sys.argv[1], '*.png'))):
    name = os.path.basename(f)[:-4]
    scheme = name.split('-')[0]
    px = np.asarray(Image.open(f).convert('RGB')).astype(float).reshape(-1, 3)
    ink, a = INK[scheme]
    if name.endswith('-names'):
        a = 1.0  # bookmark names sit on the wallpaper, so Glass draws them in full ink (core.css)
    fg = px * (1 - a) + np.array(ink) * a  # the muted text color blended over each pixel behind it
    lb, lf = lum(px), lum(fg)
    ratio = (np.maximum(lb, lf) + .05) / (np.minimum(lb, lf) + .05)
    worst.append((float(np.percentile(ratio, 5)), name))
worst.sort()
for r, n in worst[:12]:
    print(f'{r:5.2f}  {n}')
print(f'checked {len(worst)} areas; lowest {worst[0][0]:.2f}')
