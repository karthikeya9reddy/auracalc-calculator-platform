"""Render the Eclipse frequency studies locally with Python, NumPy and Pillow.
The generated WebP files are runtime assets. No renderer ships to the browser.
"""
from pathlib import Path

import numpy as np
from PIL import Image

ASSETS = Path(__file__).resolve().parents[1] / "web" / "eclipse"


def normalize(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True).clip(1e-8)


def render(p, q):
    # Sample a closed curve winding p times around the axis and q times around
    # the tube. A local orthonormal frame sweeps a fluted section along it.
    t = np.linspace(0, 2 * np.pi, 7000, endpoint=False)
    a = np.linspace(0, 2 * np.pi, 320, endpoint=False)[None, :]
    radius = 1.38 + 0.59 * np.cos(q*t)
    center = np.stack([radius*np.cos(p*t), radius*np.sin(p*t), 0.87*np.sin(q*t)], axis=1)
    tangent = normalize(np.roll(center, -1, axis=0) - np.roll(center, 1, axis=0))
    radial = normalize(np.cross(tangent, [0, 0, 1]))
    up = np.cross(radial, tangent)
    # Fixed orthographic camera, with depth increasing toward the viewer.
    view = normalize(np.array([0.28, -0.64, 0.84]))
    right = normalize(np.cross([0, 0, 1], view))
    vertical = np.cross(view, right)
    camera = np.stack([right, vertical, view]).T
    width, height = 1440, 1200
    background = [18, 24, 29]
    pixels = np.zeros((height, width, 3), dtype=np.uint8) + background
    depth = np.full((height, width), -np.inf)
    for first in range(0, len(t), 70):
        sl = slice(first, first + 70)
        phase = 29*a + 3*t[sl, None]
        normal = radial[sl, None]*np.cos(a)[:, :, None] + up[sl, None]*np.sin(a)[:, :, None]
        cross = up[sl, None]*np.cos(a)[:, :, None] - radial[sl, None]*np.sin(a)[:, :, None]
        pos = (center[sl, None] + normal*(0.205 + 0.005*np.cos(phase))[:, :, None]) @ camera
        n = normalize(normal + 0.54*np.sin(phase)[:, :, None]*cross) @ camera
        x, y, z = pos.transpose(2, 0, 1)
        nx, ny, nz = n.transpose(2, 0, 1)
        # Two long studio lights reflected by the ridges, plus copper grazing light.
        reflection = n*2*nz[:, :, None] - [0, 0, 1]
        rx, ry, rz = reflection.transpose(2, 0, 1)
        sky = np.exp(-((ry-.53)/.35)**2)
        strip = np.exp(-((rx+.61)/.18)**2)
        rim = (1-nz.clip(0, 1))**3
        warm = ((-x*.3+0.43).clip(0,1))**2
        base = np.array([36, 50, 57]) + warm[:, :, None]*[36, 0, -13]
        light_color = np.array([117, 188, 207]) + warm[:, :, None]*[121, -35, -108]
        color = (base*(.55+.45*(ny+1)/2)[:, :, None] +
                 sky[:, :, None]*light_color + strip[:, :, None]*[88, 77, 68] +
                 rim[:, :, None]*[82, 91, 96])
        ix = (width/2+x*303).astype(int)
        iy = (height/2-y*303).astype(int)
        valid = (nz > 0) & (ix>=0) & (ix<width) & (iy>=0) & (iy<height)
        ix, iy, z = ix[valid], iy[valid], z[valid]
        color = color[valid].clip(0,255).astype(np.uint8)
        np.maximum.at(depth, (iy, ix), z)
        visible = z >= depth[iy, ix]
        pixels[iy[visible], ix[visible]] = color[visible]
    Image.fromarray(pixels.astype(np.uint8)).resize((960,800), Image.Resampling.LANCZOS).save(
        ASSETS / f"harmonic-{p}-{q}.webp", quality=81, method=6)


if __name__ == "__main__":
    ASSETS.mkdir(parents=True, exist_ok=True)
    for ratio in [(2, 3), (2, 5), (3, 4)]:
        render(*ratio)

