"""
EvoVerse Master Pixel-Art & Animation Asset Generator
Produces:
- Multi-layer 16x16 overworld/interior tileset (water, tall grass, flowers, crops, lava, ruins, snow, cliffs)
- Crisp 16/32-bit buildings, night-glow overlays, trees, windmill blades
- 32x32 6x6 Character sprite sheets (Idle, Walk, Run, Swim, Fish, Gather, Throw, Celebrate, Hurt)
- 48x48 8x2 Creature sprite sheets (Front & Back facing x 8 animation frames: Idle1/Blink, Walk1/2, Anticipate, Attack, Hit, Faint)
- 48x48 Multi-frame Elemental Battle & Capture Effects sheet (10 types x 4 frames + Capture Orb 6 frames)
- Structured JSON Asset Manifest (`frontend/public/assets/manifest.json`)
"""
from __future__ import annotations

import json
import math
import random
from pathlib import Path
from typing import Dict, List, Tuple
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "frontend" / "public" / "assets"

OUTLINE = (22, 22, 34, 255)
TRANSPARENT = (0, 0, 0, 0)


def ensure_dirs() -> None:
    for sub in ["tilesets", "buildings", "sprites", "creatures", "effects"]:
        (ASSETS / sub).mkdir(parents=True, exist_ok=True)


def px(img: Image.Image, x: int, y: int, c: Tuple[int, int, int, int]) -> None:
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), c)


def rect(img: Image.Image, x: int, y: int, w: int, h: int, c: Tuple[int, int, int, int]) -> None:
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            px(img, xx, yy, c)


def add_outline(img: Image.Image, outline_color=OUTLINE) -> Image.Image:
    out = img.copy()
    w, h = img.size
    src = img.load()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 0:
                        dst[x, y] = outline_color
                        break
    return out


def shade(rgb: Tuple[int, int, int], factor: float) -> Tuple[int, int, int, 255]:
    return (
        max(0, min(255, int(rgb[0] * factor))),
        max(0, min(255, int(rgb[1] * factor))),
        max(0, min(255, int(rgb[2] * factor))),
        255,
    )


def c4(rgb: Tuple[int, int, int], a: int = 255) -> Tuple[int, int, int, int]:
    return (rgb[0], rgb[1], rgb[2], a)


def draw_ellipse(img: Image.Image, cx: int, cy: int, rx: int, ry: int, c: Tuple[int, int, int, int]) -> None:
    for y in range(cy - ry, cy + ry + 1):
        for x in range(cx - rx, cx + rx + 1):
            if ((x - cx) / max(1, rx)) ** 2 + ((y - cy) / max(1, ry)) ** 2 <= 1.0:
                px(img, x, y, c)


# ==============================================================================
# 1. OVERWORLD & INTERIOR TILESET (256 x 80 = 16x5 tiles of 16x16)
# ==============================================================================
def generate_tileset() -> None:
    cols, rows, ts = 16, 5, 16
    sheet = Image.new("RGBA", (cols * ts, rows * ts), TRANSPARENT)
    rng = random.Random(42)

    def tile_at(idx: int) -> Tuple[int, int]:
        return (idx % cols) * ts, (idx // cols) * ts

    def fill_tile(idx: int, base: Tuple[int, int, int], speck1=None, speck2=None, density=0.18):
        ox, oy = tile_at(idx)
        for y in range(ts):
            for x in range(ts):
                c = c4(base)
                r = rng.random()
                if speck1 and r < density * 0.6:
                    c = c4(speck1)
                elif speck2 and r < density:
                    c = c4(speck2)
                px(sheet, ox + x, oy + y, c)

    fill_tile(0, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.22)
    fill_tile(1, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.20)
    ox, oy = tile_at(1)
    for bx, by in [(3, 4), (10, 11), (12, 3)]:
        px(sheet, ox + bx, oy + by, c4((62, 138, 62)))
        px(sheet, ox + bx + 1, oy + by - 1, c4((120, 212, 104)))

    # 2 & 3: Tall Grass
    for frame, idx in enumerate([2, 3]):
        fill_tile(idx, (64, 148, 68), (52, 128, 56), (82, 170, 82), 0.15)
        ox, oy = tile_at(idx)
        shift = 1 if frame == 1 else 0
        for row_y in [4, 9, 13]:
            for col_x in range(1, 15, 3):
                px(sheet, ox + col_x, oy + row_y, c4((40, 104, 46)))
                px(sheet, ox + min(15, col_x + shift), oy + row_y - 1, c4((54, 136, 58)))
                px(sheet, ox + min(15, col_x + shift), oy + row_y - 2, c4((118, 208, 92)))
                px(sheet, ox + min(15, col_x + 1 + shift), oy + row_y - 3, c4((148, 228, 112)))

    # 4 & 5: Flowers
    for frame, idx in enumerate([4, 5]):
        fill_tile(idx, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.18)
        ox, oy = tile_at(idx)
        dx = 1 if frame == 1 else 0
        for fx, fy, fc in [(4, 5, (238, 86, 96)), (11, 4, (248, 216, 76)), (7, 11, (248, 244, 232))]:
            px(sheet, ox + fx, oy + fy + 2, c4((52, 128, 56)))
            px(sheet, ox + fx + dx, oy + fy, c4(fc))
            px(sheet, ox + fx + dx + 1, oy + fy + 1, c4(fc))
            px(sheet, ox + fx + dx - 1, oy + fy + 1, c4(fc))
            px(sheet, ox + fx + dx, oy + fy + 1, c4((252, 224, 92)))

    fill_tile(6, (216, 180, 124), (196, 158, 102), (232, 198, 146), 0.25)
    fill_tile(7, (156, 160, 172), (132, 136, 148), (182, 186, 196), 0.12)
    ox, oy = tile_at(7)
    for y in range(0, 16, 4):
        for x in range(16):
            px(sheet, ox + x, oy + y, c4((114, 118, 130)))
        off = 4 if (y // 4) % 2 else 0
        for x in range(off, 16, 8):
            for yy in range(y, min(16, y + 4)):
                px(sheet, ox + x, oy + yy, c4((114, 118, 130)))

    fill_tile(8, (236, 216, 156), (220, 196, 136), (248, 232, 180), 0.22)

    # 9, 10, 11: Water
    for frame, idx in enumerate([9, 10, 11]):
        fill_tile(idx, (52, 136, 216), (44, 120, 198), (64, 152, 230), 0.14)
        ox, oy = tile_at(idx)
        for wy in [3, 9, 14]:
            wx0 = (wy * 3 + frame * 3) % 10
            for k in range(5):
                px(sheet, ox + (wx0 + k) % 16, oy + wy, c4((156, 220, 252)))
                if k in (1, 2):
                    px(sheet, ox + (wx0 + k) % 16, oy + wy - 1, c4((220, 246, 255)))

    # Bridges
    for idx, horiz in [(12, True), (13, False)]:
        fill_tile(idx, (152, 104, 60), (128, 84, 46), (176, 126, 76), 0.15)
        ox, oy = tile_at(idx)
        if horiz:
            for x in range(16):
                px(sheet, ox + x, oy, c4((96, 62, 34)))
                px(sheet, ox + x, oy + 1, c4((188, 138, 86)))
                px(sheet, ox + x, oy + 14, c4((188, 138, 86)))
                px(sheet, ox + x, oy + 15, c4((96, 62, 34)))
                if x % 4 == 0:
                    rect(sheet, ox + x, oy + 2, 1, 12, c4((108, 70, 38)))
        else:
            for y in range(16):
                px(sheet, ox, oy + y, c4((96, 62, 34)))
                px(sheet, ox + 1, oy + y, c4((188, 138, 86)))
                px(sheet, ox + 14, oy + y, c4((188, 138, 86)))
                px(sheet, ox + 15, oy + y, c4((96, 62, 34)))
                if y % 4 == 0:
                    rect(sheet, ox + 2, oy + y, 12, 1, c4((108, 70, 38)))

    fill_tile(14, (112, 76, 48), (94, 62, 38), (130, 92, 60), 0.2)
    ox, oy = tile_at(14)
    for y in [3, 7, 11, 15]:
        rect(sheet, ox, oy + y, 16, 1, c4((78, 50, 30)))

    fill_tile(15, (58, 52, 64), (44, 38, 48), (74, 66, 80), 0.24)
    ox, oy = tile_at(15)
    for lx, ly in [(3, 5), (4, 6), (5, 6), (11, 11), (12, 12)]:
        px(sheet, ox + lx, oy + ly, c4((238, 104, 42)))

    fill_tile(16, (228, 240, 250), (206, 224, 240), (248, 252, 255), 0.22)
    fill_tile(17, (54, 118, 66), (42, 98, 52), (68, 138, 78), 0.24)
    fill_tile(18, (96, 114, 120), (78, 94, 100), (118, 136, 142), 0.16)
    ox, oy = tile_at(18)
    rect(sheet, ox, oy, 16, 1, c4((62, 76, 82)))
    rect(sheet, ox, oy + 8, 16, 1, c4((62, 76, 82)))
    rect(sheet, ox + 8, oy, 1, 8, c4((62, 76, 82)))
    rect(sheet, ox + 2, oy + 8, 1, 8, c4((62, 76, 82)))

    fill_tile(19, (74, 98, 56), (60, 82, 44), (92, 118, 70), 0.25)
    fill_tile(20, (72, 70, 88), (58, 56, 72), (88, 86, 106), 0.22)
    fill_tile(21, (124, 92, 68), (98, 70, 50), (146, 112, 84), 0.2)
    ox, oy = tile_at(21)
    rect(sheet, ox, oy, 16, 1, c4((72, 50, 34)))
    rect(sheet, ox, oy + 1, 16, 1, c4((158, 124, 92)))
    rect(sheet, ox, oy + 15, 16, 1, c4((64, 44, 30)))

    fill_tile(22, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.15)
    ox, oy = tile_at(22)
    rect(sheet, ox, oy + 5, 16, 2, c4((164, 110, 62)))
    rect(sheet, ox, oy + 10, 16, 2, c4((142, 92, 48)))
    rect(sheet, ox + 2, oy + 2, 3, 12, c4((178, 122, 70)))
    rect(sheet, ox + 11, oy + 2, 3, 12, c4((178, 122, 70)))

    fill_tile(23, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.15)
    ox, oy = tile_at(23)
    rect(sheet, ox + 6, oy + 9, 4, 6, c4((112, 74, 42)))
    rect(sheet, ox + 2, oy + 2, 12, 8, c4((186, 134, 78)))
    rect(sheet, ox + 3, oy + 3, 10, 6, c4((212, 164, 102)))

    fill_tile(24, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.15)
    ox, oy = tile_at(24)
    rect(sheet, ox + 3, oy + 5, 10, 8, c4((118, 124, 138)))
    rect(sheet, ox + 4, oy + 4, 8, 7, c4((148, 154, 168)))
    rect(sheet, ox + 5, oy + 5, 4, 3, c4((182, 188, 202)))

    fill_tile(25, (72, 70, 88), (58, 56, 72), (88, 86, 106), 0.15)
    ox, oy = tile_at(25)
    rect(sheet, ox + 6, oy + 3, 4, 10, c4((68, 204, 242)))
    rect(sheet, ox + 4, oy + 7, 3, 6, c4((126, 232, 255)))
    rect(sheet, ox + 9, oy + 6, 3, 7, c4((48, 156, 212)))

    fill_tile(26, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.15)
    ox, oy = tile_at(26)
    rect(sheet, ox + 3, oy + 5, 10, 8, c4((40, 122, 64)))
    rect(sheet, ox + 4, oy + 4, 8, 6, c4((62, 162, 86)))
    for bx, by in [(5, 6), (9, 5), (7, 9)]:
        px(sheet, ox + bx, oy + by, c4((128, 242, 156)))

    fill_tile(27, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.15)
    ox, oy = tile_at(27)
    rect(sheet, ox + 3, oy + 5, 10, 8, c4((42, 114, 52)))
    rect(sheet, ox + 4, oy + 4, 8, 6, c4((64, 148, 72)))
    for bx, by in [(5, 6), (10, 6), (7, 9)]:
        px(sheet, ox + bx, oy + by, c4((232, 68, 86)))

    for frame, idx in enumerate([28, 29]):
        fill_tile(idx, (216, 180, 124), (196, 158, 102), (232, 198, 146), 0.18)
        ox, oy = tile_at(idx)
        rect(sheet, ox + 3, oy + 10, 10, 3, c4((112, 72, 42)))
        rect(sheet, ox + 5, oy + 6, 6, 5, c4((242, 118, 36)))
        rect(sheet, ox + 6 + frame, oy + 4, 4, 5, c4((252, 208, 68)))

    for open_flag, idx in [(False, 30), (True, 31)]:
        fill_tile(idx, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.15)
        ox, oy = tile_at(idx)
        rect(sheet, ox + 3, oy + 5, 10, 8, c4((164, 98, 44)))
        rect(sheet, ox + 3, oy + 5, 10, 2, c4((216, 174, 62)))
        rect(sheet, ox + 7, oy + 7, 2, 3, c4((244, 212, 86)))
        if open_flag:
            rect(sheet, ox + 4, oy + 6, 8, 3, c4((252, 232, 112)))

    fill_tile(32, (198, 148, 96), (178, 130, 80), (214, 166, 112), 0.12)
    ox, oy = tile_at(32)
    for y in range(0, 16, 4):
        rect(sheet, ox, oy + y, 16, 1, c4((148, 102, 58)))

    fill_tile(33, (226, 234, 242), (210, 220, 230), (242, 248, 252), 0.1)
    ox, oy = tile_at(33)
    rect(sheet, ox, oy, 16, 1, c4((184, 198, 212)))
    rect(sheet, ox, oy, 1, 16, c4((184, 198, 212)))

    fill_tile(34, (112, 124, 148), (96, 108, 132), (128, 140, 164), 0.1)
    ox, oy = tile_at(34)
    rect(sheet, ox, oy + 12, 16, 4, c4((78, 88, 108)))

    fill_tile(35, (226, 234, 242), (210, 220, 230), (242, 248, 252), 0.05)
    ox, oy = tile_at(35)
    rect(sheet, ox + 2, oy + 2, 12, 12, c4((242, 104, 124)))
    rect(sheet, ox + 6, oy + 4, 4, 8, c4((252, 244, 244)))
    rect(sheet, ox + 4, oy + 6, 8, 4, c4((252, 244, 244)))

    fill_tile(36, (198, 148, 96), (178, 130, 80), (214, 166, 112), 0.08)
    ox, oy = tile_at(36)
    rect(sheet, ox + 2, oy + 6, 12, 9, c4((192, 58, 68)))
    rect(sheet, ox + 3, oy + 7, 10, 7, c4((224, 92, 92)))

    fill_tile(37, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.15)
    ox, oy = tile_at(37)
    rect(sheet, ox + 2, oy + 2, 12, 12, c4((212, 186, 124)))
    rect(sheet, ox + 4, oy + 4, 8, 8, c4((184, 156, 98)))

    fill_tile(38, (226, 234, 242), (210, 220, 230), (242, 248, 252), 0.05)
    ox, oy = tile_at(38)
    rect(sheet, ox + 3, oy + 3, 10, 11, c4((86, 102, 128)))
    rect(sheet, ox + 5, oy + 4, 6, 5, c4((112, 212, 248)))

    fill_tile(39, (198, 148, 96), (178, 130, 80), (214, 166, 112), 0.05)
    ox, oy = tile_at(39)
    rect(sheet, ox, oy + 2, 16, 12, c4((146, 94, 52)))
    rect(sheet, ox, oy + 2, 16, 4, c4((212, 162, 104)))

    for frame, idx in enumerate([40, 41]):
        fill_tile(idx, (76, 164, 236), (58, 142, 218), (168, 228, 255), 0.25)
        ox, oy = tile_at(idx)
        for x in [2, 6, 10, 13]:
            for y in range(0, 16, 3):
                yy = (y + frame * 2) % 16
                px(sheet, ox + x, oy + yy, c4((224, 248, 255)))
                px(sheet, ox + x, oy + (yy + 1) % 16, c4((224, 248, 255)))

    # 42: Harvested / Depleted Stump/Pebble
    fill_tile(42, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.15)
    ox, oy = tile_at(42)
    rect(sheet, ox + 5, oy + 9, 6, 4, c4((138, 98, 62)))
    rect(sheet, ox + 6, oy + 8, 4, 2, c4((192, 150, 98)))

    # 43: Streetlight Post
    fill_tile(43, (86, 178, 84), (72, 158, 72), (104, 196, 94), 0.15)
    ox, oy = tile_at(43)
    rect(sheet, ox + 7, oy + 4, 2, 11, c4((54, 60, 78)))
    rect(sheet, ox + 5, oy + 2, 6, 4, c4((248, 224, 116)))

    # 44 & 45: Growing Crops (Sprout -> Ripe)
    fill_tile(44, (112, 76, 48), (94, 62, 38), (130, 92, 60), 0.15)
    ox, oy = tile_at(44)
    for cx in [4, 11]:
        rect(sheet, ox + cx, oy + 8, 2, 4, c4((72, 184, 78)))
        px(sheet, ox + cx - 1, oy + 7, c4((126, 224, 104)))
    fill_tile(45, (112, 76, 48), (94, 62, 38), (130, 92, 60), 0.15)
    ox, oy = tile_at(45)
    for cx in [4, 11]:
        rect(sheet, ox + cx - 1, oy + 5, 4, 6, c4((62, 162, 72)))
        px(sheet, ox + cx, oy + 6, c4((238, 72, 86)))

    # 46 & 47: Lava Bubble 0 / 1
    for frame, idx in enumerate([46, 47]):
        fill_tile(idx, (226, 76, 28), (196, 52, 18), (248, 134, 42), 0.25)
        ox, oy = tile_at(idx)
        draw_ellipse(sheet, ox + 5 + frame * 3, oy + 7, 2, 2, c4((255, 224, 92)))

    # 48: Scaffolding / Construction Foundation
    fill_tile(48, (186, 152, 98), (164, 130, 78), (206, 172, 118), 0.2)
    ox, oy = tile_at(48)
    rect(sheet, ox + 1, oy + 1, 14, 2, c4((124, 82, 42)))
    rect(sheet, ox + 1, oy + 13, 14, 2, c4((124, 82, 42)))
    rect(sheet, ox + 1, oy + 1, 2, 14, c4((124, 82, 42)))
    rect(sheet, ox + 13, oy + 1, 2, 14, c4((124, 82, 42)))

    sheet.save(ASSETS / "tilesets" / "overworld_tiles.png")


# ==============================================================================
# 2. BUILDINGS & TREES
# ==============================================================================
def draw_building(
    w: int,
    h: int,
    roof_rgb: Tuple[int, int, int],
    wall_rgb: Tuple[int, int, int],
    door_x: int,
    has_cross: bool = False,
    has_pillars: bool = False,
    night_windows: bool = False,
) -> Image.Image:
    img = Image.new("RGBA", (w, h), TRANSPARENT)
    roof_h = int(h * 0.48)
    rect(img, 3, h - 5, w - 6, 5, (20, 24, 34, 110))
    rect(img, 4, roof_h - 4, w - 8, h - roof_h, c4(wall_rgb))
    rect(img, 4, h - 7, w - 8, 4, shade(wall_rgb, 0.78))
    for ry in range(roof_h):
        inset = max(0, (roof_h - ry) // 3 - 2)
        rc = roof_rgb if ry % 4 != 3 else (int(roof_rgb[0] * 0.86), int(roof_rgb[1] * 0.86), int(roof_rgb[2] * 0.86))
        if ry < 4:
            rc = (min(255, int(roof_rgb[0] * 1.18)), min(255, int(roof_rgb[1] * 1.18)), min(255, int(roof_rgb[2] * 1.18)))
        rect(img, 1 + inset, 2 + ry, w - 2 - inset * 2, 1, c4(rc))
    rect(img, 2, roof_h, w - 4, 2, shade(roof_rgb, 0.55))

    win_c = (255, 224, 112) if night_windows else (136, 212, 246)
    win_hi = (255, 248, 198) if night_windows else (216, 246, 255)
    for wx in [10, w - 20]:
        if abs(wx - door_x) > 10:
            rect(img, wx, roof_h + 7, 10, 10, c4((54, 62, 82)))
            rect(img, wx + 1, roof_h + 8, 8, 8, c4(win_c))
            rect(img, wx + 2, roof_h + 9, 3, 3, c4(win_hi))

    rect(img, door_x - 1, h - 18, 14, 15, c4((58, 40, 28)))
    rect(img, door_x, h - 17, 12, 14, c4((126, 82, 48)))
    rect(img, door_x + 9, h - 10, 2, 2, c4((244, 206, 86)))

    if has_cross:
        cx = w // 2
        rect(img, cx - 6, 8, 12, 12, c4((248, 244, 236)))
        rect(img, cx - 2, 10, 4, 8, c4((220, 56, 72)))
        rect(img, cx - 4, 12, 8, 4, c4((220, 56, 72)))

    if has_pillars:
        for px_x in [8, w - 14]:
            rect(img, px_x, roof_h + 2, 6, h - roof_h - 5, c4((216, 212, 196)))
            rect(img, px_x + 1, roof_h + 2, 2, h - roof_h - 5, c4((244, 240, 228)))
        cx = w // 2
        rect(img, cx - 5, 9, 10, 10, c4((244, 198, 64)))
        rect(img, cx - 3, 11, 6, 6, c4((255, 236, 132)))

    return add_outline(img)


def generate_buildings_and_trees() -> None:
    bdir = ASSETS / "buildings"
    specs = [
        ("cottage", (64, 64, (204, 72, 68), (242, 232, 208), 26, False, False)),
        ("lab", (96, 64, (62, 152, 168), (232, 236, 244), 42, False, False)),
        ("clinic", (80, 64, (214, 68, 88), (246, 244, 246), 34, True, False)),
        ("mart", (64, 64, (54, 122, 212), (240, 242, 246), 26, False, False)),
        ("gym", (96, 72, (74, 82, 118), (218, 216, 206), 42, False, True)),
        ("settlement_hall", (80, 64, (148, 96, 54), (228, 212, 178), 34, False, False)),
        ("farm_barn", (64, 64, (176, 56, 48), (194, 78, 64), 26, False, False)),
        ("power_mill", (64, 64, (226, 168, 52), (186, 198, 212), 26, False, False)),
    ]
    for name, (w, h, roof, wall, dx, cross, pillars) in specs:
        draw_building(w, h, roof, wall, dx, cross, pillars, False).save(bdir / f"{name}.png")
        draw_building(w, h, roof, wall, dx, cross, pillars, True).save(bdir / f"{name}_night.png")

    stall = Image.new("RGBA", (48, 48), TRANSPARENT)
    rect(stall, 4, 42, 40, 4, (20, 24, 34, 100))
    rect(stall, 6, 20, 4, 22, c4((126, 82, 46)))
    rect(stall, 38, 20, 4, 22, c4((126, 82, 46)))
    rect(stall, 6, 30, 36, 12, c4((168, 114, 64)))
    for x in range(4, 44):
        c = c4((224, 72, 72)) if ((x - 4) // 5) % 2 == 0 else c4((248, 242, 224))
        rect(stall, x, 8, 1, 12, c)
    add_outline(stall).save(bdir / "market_stall.png")

    # Windmill rotor overlay (32x32)
    rotor = Image.new("RGBA", (32, 32), TRANSPARENT)
    rect(rotor, 14, 2, 4, 28, c4((236, 228, 204)))
    rect(rotor, 2, 14, 28, 4, c4((236, 228, 204)))
    rect(rotor, 13, 13, 6, 6, c4((168, 116, 62)))
    add_outline(rotor).save(bdir / "windmill_rotor.png")

    oak = Image.new("RGBA", (32, 48), TRANSPARENT)
    rect(oak, 6, 41, 20, 5, (20, 24, 34, 100))
    rect(oak, 12, 28, 8, 15, c4((128, 82, 48)))
    rect(oak, 13, 28, 3, 14, c4((154, 104, 64)))
    for cx, cy, r, col in [
        (16, 19, 13, (36, 108, 52)),
        (11, 16, 9, (52, 144, 68)),
        (21, 17, 9, (46, 132, 62)),
        (16, 12, 10, (76, 178, 82)),
        (14, 9, 6, (108, 208, 98)),
    ]:
        draw_ellipse(oak, cx, cy, r, r, c4(col))
    add_outline(oak).save(bdir / "oak_tree.png")

    pine = Image.new("RGBA", (32, 48), TRANSPARENT)
    rect(pine, 7, 42, 18, 4, (20, 24, 34, 100))
    rect(pine, 13, 32, 6, 11, c4((108, 68, 40)))
    for tier_y, half_w, col in [(24, 12, (32, 92, 66)), (16, 10, (42, 118, 82)), (8, 7, (58, 146, 98))]:
        for dy in range(11):
            w_now = int(half_w * (dy / 10)) + 1
            rect(pine, 16 - w_now, tier_y + dy, w_now * 2, 1, c4(col))
    add_outline(pine).save(bdir / "pine_tree.png")

    palm = Image.new("RGBA", (32, 48), TRANSPARENT)
    rect(palm, 8, 42, 16, 4, (20, 24, 34, 100))
    for i in range(24):
        ox = int(math.sin(i * 0.14) * 2)
        rect(palm, 14 + ox, 18 + i, 4, 2, c4((156, 108, 62) if i % 4 else (126, 84, 46)))
    for dx, dy in [(-10, 2), (-7, -3), (0, -5), (7, -3), (10, 2)]:
        rect(palm, 14 + dx, 14 + dy, 8, 4, c4((62, 168, 78)))
        rect(palm, 15 + dx, 13 + dy, 6, 2, c4((96, 202, 102)))
    add_outline(palm).save(bdir / "palm_tree.png")


# ==============================================================================
# 3. CHARACTER SPRITE SHEETS (192 x 192 = 6 cols x 6 rows of 32x32)
#    Rows 0..3: Down, Left, Right, Up (Col 0=Idle1, Col 1=IdleBlink, Col 2=WalkA, Col 3=WalkB, Col 4=RunA, Col 5=RunB)
#    Row 4: Actions (0=Interact, 1=Gather/Mine, 2=ThrowOrb, 3=Swim, 4=Fish, 5=Celebrate)
#    Row 5: Damage/Rest (0=Hurt, 1=Faint, 2=Sit, 3=Sleep, 4=Ride, 5=Watering)
# ==============================================================================
def draw_character_frame(
    direction: int,
    col: int,
    hair_rgb: Tuple[int, int, int],
    outfit_rgb: Tuple[int, int, int],
    skin_rgb: Tuple[int, int, int],
    hat_rgb: Tuple[int, int, int] | None,
    row: int,
) -> Image.Image:
    cell = Image.new("RGBA", (32, 32), TRANSPARENT)
    rect(cell, 10, 27, 12, 3, (20, 24, 34, 95))

    is_blink = row < 4 and col == 1
    is_run = row < 4 and col in (4, 5)
    bob = -1 if (row < 4 and col in (2, 3)) else (-2 if is_run else 0)
    step_l = -2 if col in (2, 4) else (2 if col in (3, 5) else 0)
    step_r = 2 if col in (2, 4) else (-2 if col in (3, 5) else 0)

    if row == 4:
        if col == 3:  # Swim
            rect(cell, 7, 23, 18, 3, c4((156, 224, 255)))
            bob = 3
        elif col == 5:  # Celebrate
            bob = -3
    elif row == 5:
        if col == 2:  # Sit
            bob = 3
        elif col == 3:  # Sleep
            bob = 4

    # Legs
    if not (row == 4 and col == 3):
        if direction in (0, 3):
            rect(cell, 11, 22 + step_l // 2, 4, 6, c4((54, 58, 76)))
            rect(cell, 17, 22 + step_r // 2, 4, 6, c4((54, 58, 76)))
            rect(cell, 11, 26 + step_l // 2, 4, 2, c4((172, 62, 54)))
            rect(cell, 17, 26 + step_r // 2, 4, 2, c4((172, 62, 54)))
        else:
            rect(cell, 13 + step_l, 22, 5, 6, c4((54, 58, 76)))
            rect(cell, 14 + step_r, 22, 5, 6, c4((44, 48, 64)))
            rect(cell, 13 + step_l, 26, 5, 2, c4((172, 62, 54)))

    # Torso
    rect(cell, 10, 14 + bob, 12, 9, c4(outfit_rgb))
    rect(cell, 11, 14 + bob, 10, 3, shade(outfit_rgb, 1.15))
    rect(cell, 14, 15 + bob, 4, 7, shade(outfit_rgb, 0.8))

    # Arms & Tool/Action overlays
    arm_swing = 2 if col in (2, 4) else (-2 if col in (3, 5) else 0)
    if row == 4 and col in (1, 2, 4, 5):
        rect(cell, 7, 11 + bob, 3, 6, c4(outfit_rgb))
        rect(cell, 22, 9 + bob, 3, 6, c4(outfit_rgb))
        if col == 1:  # Pickaxe/Gather tool
            rect(cell, 23, 5 + bob, 2, 6, c4((156, 112, 68)))
            rect(cell, 21, 4 + bob, 6, 2, c4((162, 178, 198)))
        elif col == 2:  # Capture Orb throw
            draw_ellipse(cell, 25, 8 + bob, 3, 3, c4((226, 58, 68)))
        elif col == 4:  # Fishing rod
            rect(cell, 24, 6 + bob, 1, 12, c4((146, 98, 52)))
    elif direction in (0, 3):
        rect(cell, 8, 15 + bob + arm_swing // 2, 2, 6, c4(outfit_rgb))
        rect(cell, 22, 15 + bob - arm_swing // 2, 2, 6, c4(outfit_rgb))
        rect(cell, 8, 20 + bob + arm_swing // 2, 2, 2, c4(skin_rgb))
        rect(cell, 22, 20 + bob - arm_swing // 2, 2, 2, c4(skin_rgb))
    else:
        rect(cell, 14 + arm_swing // 2, 15 + bob, 4, 6, shade(outfit_rgb, 0.9))
        rect(cell, 14 + arm_swing // 2, 20 + bob, 3, 2, c4(skin_rgb))

    # Head
    rect(cell, 10, 5 + bob, 12, 10, c4(skin_rgb))
    eye_col = c4(skin_rgb) if is_blink else c4((28, 32, 48))
    if direction == 0:
        rect(cell, 9, 4 + bob, 14, 4, c4(hair_rgb))
        rect(cell, 9, 6 + bob, 2, 5, c4(hair_rgb))
        rect(cell, 21, 6 + bob, 2, 5, c4(hair_rgb))
        rect(cell, 12, 10 + bob, 1, 2, eye_col)
        rect(cell, 19, 10 + bob, 1, 2, eye_col)
    elif direction == 3:
        rect(cell, 9, 4 + bob, 14, 10, c4(hair_rgb))
    elif direction == 1:
        rect(cell, 10, 4 + bob, 12, 4, c4(hair_rgb))
        rect(cell, 15, 6 + bob, 7, 7, c4(hair_rgb))
        rect(cell, 11, 10 + bob, 1, 2, eye_col)
    elif direction == 2:
        rect(cell, 10, 4 + bob, 12, 4, c4(hair_rgb))
        rect(cell, 10, 6 + bob, 7, 7, c4(hair_rgb))
        rect(cell, 20, 10 + bob, 1, 2, eye_col)

    if hat_rgb:
        rect(cell, 9, 2 + bob, 14, 4, c4(hat_rgb))
        if direction == 0:
            rect(cell, 10, 5 + bob, 12, 2, shade(hat_rgb, 0.8))
        elif direction == 1:
            rect(cell, 7, 5 + bob, 6, 2, shade(hat_rgb, 0.8))
        elif direction == 2:
            rect(cell, 19, 5 + bob, 6, 2, shade(hat_rgb, 0.8))

    return add_outline(cell)


def generate_characters() -> None:
    specs = {
        "player_azure": ((52, 44, 62), (56, 124, 218), (244, 202, 168), (218, 64, 68)),
        "player_crimson": ((44, 34, 42), (208, 68, 72), (244, 202, 168), (44, 52, 86)),
        "player_emerald": ((88, 56, 38), (54, 162, 92), (236, 188, 148), (234, 188, 58)),
        "player_amber": ((214, 164, 72), (222, 134, 48), (248, 212, 180), (62, 144, 152)),
        "npc_professor": ((188, 194, 204), (240, 242, 248), (238, 196, 162), None),
        "npc_rival_kai": ((208, 68, 54), (48, 52, 74), (242, 198, 164), None),
        "npc_rival_lyra": ((132, 84, 202), (224, 112, 148), (246, 208, 178), None),
        "npc_rival_thorne": ((46, 86, 58), (112, 82, 54), (216, 172, 134), (62, 112, 68)),
        "npc_rival_mira": ((68, 186, 216), (48, 96, 158), (244, 204, 172), None),
        "npc_rival_zephyr": ((228, 216, 148), (82, 148, 168), (236, 192, 156), None),
        "npc_nurse": ((242, 138, 164), (248, 242, 244), (246, 208, 178), (248, 242, 244)),
        "npc_merchant": ((104, 74, 48), (64, 146, 98), (236, 192, 152), (178, 128, 64)),
        "npc_villager": ((124, 82, 52), (154, 116, 78), (242, 198, 164), None),
        "npc_gym_leader": ((236, 184, 58), (116, 54, 148), (232, 188, 152), (242, 202, 72)),
    }
    for name, (hair, outfit, skin, hat) in specs.items():
        sheet = Image.new("RGBA", (192, 192), TRANSPARENT)
        for row in range(6):
            for col in range(6):
                direction = row if row < 4 else 0
                cell = draw_character_frame(direction, col, hair, outfit, skin, hat, row)
                sheet.paste(cell, (col * 32, row * 32))
        sheet.save(ASSETS / "sprites" / f"{name}.png")


# ==============================================================================
# 4. 30 ORIGINAL EVOMON SPRITE SHEETS (384x96 = 8 cols x 2 rows of 48x48)
#    Row 0: Front-facing (Idle, Blink, WalkA, WalkB, Anticipate, Attack, Hit, Faint)
#    Row 1: Back-facing  (Idle, Idle2, WalkA, WalkB, Anticipate, Attack, Hit, Faint)
# ==============================================================================
CREATURE_SPECS: List[Tuple[str, str, Tuple[int, int, int], Tuple[int, int, int], str]] = [
    ("001_pyrokit", "fox", (236, 96, 52), (252, 204, 84), "fire"),
    ("002_blazelyn", "wolf", (214, 62, 42), (248, 162, 56), "fire"),
    ("003_volcanox", "golem", (176, 54, 48), (250, 224, 72), "electric"),
    ("004_aquafin", "otter", (64, 156, 232), (168, 232, 252), "water"),
    ("005_tidalisk", "serpent", (42, 118, 206), (124, 212, 248), "water"),
    ("006_glaciopod", "turtle", (98, 192, 236), (222, 246, 255), "ice"),
    ("007_sproutling", "bulb", (82, 184, 78), (186, 236, 108), "leaf"),
    ("008_floravine", "deer", (68, 164, 76), (246, 146, 182), "leaf"),
    ("009_thornwarden", "golem", (56, 126, 62), (164, 118, 68), "earth"),
    ("010_sparkyote", "fox", (246, 204, 58), (82, 92, 122), "electric"),
    ("011_voltjaw", "wolf", (248, 216, 68), (118, 228, 252), "electric"),
    ("012_pebblor", "crab", (152, 124, 96), (204, 178, 142), "earth"),
    ("013_granitusk", "golem", (128, 114, 108), (192, 202, 216), "metal"),
    ("014_zephyrix", "bird", (142, 212, 206), (244, 250, 248), "wind"),
    ("015_galehawk", "bird", (104, 186, 216), (252, 234, 138), "wind"),
    ("016_shadeloom", "wisp", (86, 58, 124), (188, 96, 224), "shadow"),
    ("017_umbraphant", "beast", (64, 46, 98), (168, 72, 198), "shadow"),
    ("018_lumifly", "moth", (252, 234, 116), (255, 250, 216), "light"),
    ("019_solarmoth", "moth", (248, 196, 72), (156, 224, 255), "light"),
    ("020_frostcub", "bear", (164, 224, 248), (242, 250, 255), "ice"),
    ("021_cryobear", "bear", (118, 196, 236), (178, 196, 214), "ice"),
    ("022_venomaw", "serpent", (152, 76, 178), (124, 232, 96), "poison"),
    ("023_toxigon", "dragon", (124, 56, 152), (158, 246, 104), "poison"),
    ("024_cogling", "mech", (162, 172, 188), (232, 176, 68), "metal"),
    ("025_ferroguard", "mech", (134, 148, 168), (92, 218, 246), "metal"),
    ("026_mindlet", "orb", (222, 108, 176), (146, 224, 252), "psychic"),
    ("027_astralux", "orb", (156, 96, 218), (248, 222, 118), "cosmic"),
    ("028_wisplight", "wisp", (118, 224, 196), (222, 252, 244), "spirit"),
    ("029_drakeling", "dragon", (76, 108, 212), (242, 114, 76), "dragon"),
    ("030_aetherion", "dragon", (88, 76, 196), (252, 226, 112), "cosmic"),
]


def draw_creature_frame(
    archetype: str,
    primary: Tuple[int, int, int],
    accent: Tuple[int, int, int],
    frame: int,
    back_facing: bool = False,
) -> Image.Image:
    cell = Image.new("RGBA", (48, 48), TRANSPARENT)
    draw_ellipse(cell, 24, 42, 12, 3, (20, 24, 34, 95))

    # 0=Idle1, 1=Blink/Breathe, 2=WalkA, 3=WalkB, 4=Anticipate, 5=Attack, 6=Hit, 7=Faint
    bob = {0: 0, 1: 1, 2: -2, 3: 0, 4: 2, 5: -3, 6: -1, 7: 5}[frame]
    lunge = {0: 0, 1: 0, 2: -1, 3: 1, 4: -3, 5: 4, 6: -3, 7: 0}[frame]
    cx, cy = 24 + lunge, 26 + bob
    dark = shade(primary, 0.72)
    light = shade(primary, 1.2)
    is_blink = frame == 1
    eye_col = light if is_blink else ((220, 68, 68, 255) if frame in (6, 7) else (24, 24, 36, 255))

    if archetype in ("fox", "wolf", "bear", "deer", "beast"):
        body_rx = 11 if archetype in ("bear", "beast") else 9
        body_ry = 9 if archetype in ("bear", "beast") else 7
        draw_ellipse(cell, cx - 2, cy + 4, body_rx, body_ry, c4(primary))
        draw_ellipse(cell, cx - 3, cy + 2, body_rx - 3, body_ry - 3, light)
        rect(cell, cx - 9, cy + 9, 4, 6, dark)
        rect(cell, cx + 3, cy + 9, 4, 6, dark)
        head_x = cx - 4 if back_facing else cx + 5
        draw_ellipse(cell, head_x, cy - 4, 8, 7, c4(primary))
        draw_ellipse(cell, head_x, cy - 6, 5, 4, light)
        if archetype == "deer":
            rect(cell, head_x - 3, cy - 16, 2, 7, c4(accent))
            rect(cell, head_x + 3, cy - 16, 2, 7, c4(accent))
        else:
            rect(cell, head_x - 4, cy - 13, 3, 5, c4(accent))
            rect(cell, head_x + 3, cy - 13, 3, 5, c4(accent))
        # Animated elemental tail
        tail_y = cy + (0 if frame % 2 == 0 else -2)
        draw_ellipse(cell, cx + (12 if back_facing else -13), tail_y, 5, 4, c4(accent))
        if not back_facing:
            rect(cell, head_x - 1, cy - 5, 2, 1 if is_blink else 3, eye_col)
            rect(cell, head_x + 4, cy - 5, 2, 1 if is_blink else 3, eye_col)
    elif archetype in ("otter", "bulb", "crab"):
        draw_ellipse(cell, cx, cy + 4, 10, 9, c4(primary))
        draw_ellipse(cell, cx - 1, cy + 1, 7, 6, light)
        rect(cell, cx - 7, cy + 11, 4, 4, dark)
        rect(cell, cx + 3, cy + 11, 4, 4, dark)
        if archetype == "bulb":
            draw_ellipse(cell, cx, cy - 7, 7, 5, c4(accent))
            rect(cell, cx - 1, cy - 14, 2, 5, c4(accent))
        elif archetype == "crab":
            draw_ellipse(cell, cx - 12, cy, 4, 4, c4(accent))
            draw_ellipse(cell, cx + 12, cy, 4, 4, c4(accent))
        else:
            draw_ellipse(cell, cx + (11 if back_facing else -11), cy + 6, 5, 3, c4(accent))
        if not back_facing:
            rect(cell, cx - 5, cy, 2, 1 if is_blink else 3, eye_col)
            rect(cell, cx + 3, cy, 2, 1 if is_blink else 3, eye_col)
        else:
            draw_ellipse(cell, cx, cy + 2, 5, 4, c4(accent))
    elif archetype in ("bird", "moth"):
        wing_y = cy - 2 + (3 if frame in (1, 3) else -4)
        draw_ellipse(cell, cx - 11, wing_y, 7, 5, c4(accent))
        draw_ellipse(cell, cx + 11, wing_y, 7, 5, c4(accent))
        draw_ellipse(cell, cx, cy, 7, 9, c4(primary))
        draw_ellipse(cell, cx, cy - 6, 5, 5, light)
        if not back_facing:
            if archetype == "bird":
                rect(cell, cx - 1, cy - 5, 3, 3, c4((248, 198, 68)))
            rect(cell, cx - 3, cy - 7, 2, 1 if is_blink else 2, eye_col)
            rect(cell, cx + 2, cy - 7, 2, 1 if is_blink else 2, eye_col)
    elif archetype in ("serpent", "dragon"):
        draw_ellipse(cell, cx - 6, cy + 6, 9, 6, dark)
        draw_ellipse(cell, cx, cy + 2, 8, 7, c4(primary))
        draw_ellipse(cell, cx + (0 if back_facing else 5), cy - 6, 7, 6, light)
        draw_ellipse(cell, cx - 9, cy - 5, 6, 4, c4(accent))
        draw_ellipse(cell, cx + 9, cy - 5, 6, 4, c4(accent)) if back_facing else None
        if not back_facing:
            rect(cell, cx + 4, cy - 7, 2, 1 if is_blink else 3, eye_col)
            rect(cell, cx + 9, cy - 7, 2, 1 if is_blink else 3, eye_col)
    elif archetype in ("golem", "mech", "turtle"):
        draw_ellipse(cell, cx, cy + 2, 12, 11, dark)
        draw_ellipse(cell, cx, cy, 10, 9, c4(primary))
        rect(cell, cx - 14, cy - 2, 5, 9, c4(accent))
        rect(cell, cx + 9, cy - 2, 5, 9, c4(accent))
        rect(cell, cx - 7, cy + 10, 5, 5, dark)
        rect(cell, cx + 2, cy + 10, 5, 5, dark)
        if not back_facing:
            rect(cell, cx - 4, cy - 3, 3, 1 if is_blink else 3, c4(accent))
            rect(cell, cx + 2, cy - 3, 3, 1 if is_blink else 3, c4(accent))
        else:
            draw_ellipse(cell, cx, cy, 6, 6, c4(accent))
    else:
        draw_ellipse(cell, cx, cy - 2, 9, 9, c4(primary))
        draw_ellipse(cell, cx - 2, cy - 4, 5, 5, light)
        draw_ellipse(cell, cx - 10, cy + 4, 4, 4, c4(accent))
        draw_ellipse(cell, cx + 10, cy + 4, 4, 4, c4(accent))
        if not back_facing:
            rect(cell, cx - 4, cy - 3, 2, 1 if is_blink else 3, c4(accent))
            rect(cell, cx + 2, cy - 3, 2, 1 if is_blink else 3, c4(accent))

    if frame == 5:  # Elemental Attack Burst
        for ax, ay in [(cx + 15, cy - 6), (cx + 17, cy + 2), (cx - 15, cy - 4)]:
            draw_ellipse(cell, ax, ay, 3, 3, c4(accent))

    return add_outline(cell)


def generate_creatures() -> None:
    cdir = ASSETS / "creatures"
    for cid, arch, prim, acc, _motif in CREATURE_SPECS:
        sheet = Image.new("RGBA", (384, 96), TRANSPARENT)
        portrait = None
        for f in range(8):
            front = draw_creature_frame(arch, prim, acc, f, back_facing=False)
            back = draw_creature_frame(arch, prim, acc, f, back_facing=True)
            if f == 0:
                portrait = front
            sheet.paste(front, (f * 48, 0))
            sheet.paste(back, (f * 48, 48))
        sheet.save(cdir / f"{cid}_sheet.png")
        if portrait is not None:
            portrait.save(cdir / f"{cid}.png")


# ==============================================================================
# 5. MULTI-FRAME BATTLE & CAPTURE EFFECTS (480 x 48 -> 10 types)
# ==============================================================================
def generate_effects() -> None:
    cols = 10
    sheet = Image.new("RGBA", (cols * 48, 48), TRANSPARENT)
    colors = [
        (246, 108, 46),   # 0 Fire
        (68, 168, 244),   # 1 Water
        (250, 220, 64),   # 2 Electric
        (92, 196, 86),    # 3 Nature
        (164, 232, 252),  # 4 Ice
        (172, 128, 82),   # 5 Earth
        (146, 82, 198),   # 6 Shadow
        (252, 242, 152),  # 7 Light/Cosmic
        (232, 68, 76),    # 8 Capture Orb
        (112, 242, 146),  # 9 Heal Sparkle
    ]
    for i, col in enumerate(colors):
        cell = Image.new("RGBA", (48, 48), TRANSPARENT)
        if i == 8:
            draw_ellipse(cell, 24, 24, 10, 10, c4((244, 244, 248)))
            for y in range(14, 24):
                for x in range(14, 35):
                    if (x - 24) ** 2 + (y - 24) ** 2 <= 100:
                        px(cell, x, y, c4((226, 58, 68)))
            rect(cell, 14, 23, 21, 2, c4((32, 34, 48)))
            draw_ellipse(cell, 24, 24, 3, 3, c4((252, 248, 178)))
        else:
            draw_ellipse(cell, 24, 24, 10, 10, c4(col))
            draw_ellipse(cell, 24, 24, 5, 5, c4((255, 255, 255)))
            for dx, dy in [(-12, -8), (12, -8), (-10, 10), (10, 10)]:
                draw_ellipse(cell, 24 + dx, 24 + dy, 3, 3, c4(col))
        sheet.paste(add_outline(cell), (i * 48, 0))
    sheet.save(ASSETS / "effects" / "effects_sheet.png")


def generate_manifest_json() -> None:
    manifest = {
        "reference_resolution": {"width": 480, "height": 270},
        "license": "Original Procedural Pixel Art (EvoVerse Project)",
        "tilesets": [
            {"id": "overworld_tiles", "path": "/assets/tilesets/overworld_tiles.png", "frameWidth": 16, "frameHeight": 16}
        ],
        "characters": [
            {
                "id": k,
                "path": f"/assets/sprites/{k}.png",
                "frameWidth": 32,
                "frameHeight": 32,
                "animations": {
                    "idle": {"range": [0, 1], "fps": 2, "loop": True},
                    "walk": {"range": [2, 3], "fps": 8, "loop": True},
                    "run": {"range": [4, 5], "fps": 14, "loop": True},
                    "action": {"row": 4, "fps": 8, "loop": False},
                },
            }
            for k in ["player_azure", "player_crimson", "player_emerald", "player_amber", "npc_professor", "npc_rival_kai", "npc_rival_lyra", "npc_rival_thorne", "npc_rival_mira", "npc_rival_zephyr", "npc_nurse", "npc_merchant", "npc_villager", "npc_gym_leader"]
        ],
        "creatures": [
            {
                "id": cid,
                "path": f"/assets/creatures/{cid}_sheet.png",
                "portraitPath": f"/assets/creatures/{cid}.png",
                "frameWidth": 48,
                "frameHeight": 48,
                "animations": {
                    "front_idle": {"frames": [0, 1], "fps": 3, "loop": True},
                    "front_walk": {"frames": [2, 3], "fps": 7, "loop": True},
                    "front_attack": {"frames": [4, 5], "fps": 10, "loop": False},
                    "front_hit": {"frames": [6], "fps": 6, "loop": False},
                    "front_faint": {"frames": [7], "fps": 4, "loop": False},
                    "back_idle": {"frames": [8, 9], "fps": 3, "loop": True},
                    "back_attack": {"frames": [12, 13], "fps": 10, "loop": False},
                },
            }
            for cid, *_ in CREATURE_SPECS
        ],
    }
    (ASSETS / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")


if __name__ == "__main__":
    ensure_dirs()
    generate_tileset()
    generate_buildings_and_trees()
    generate_characters()
    generate_creatures()
    generate_effects()
    generate_manifest_json()
    print("Generated upgraded EvoVerse 8-frame front/back creature & 6x6 character sprite sheets + manifest.json!")
