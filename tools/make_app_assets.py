"""產生 iOS App 圖示與啟動畫面原始圖（app/assets/）。
用法：python tools/make_app_assets.py
App 圖示：直接使用正式 App Icon 母版 brand/app-icon-1024.png（由 tools/make_icons.py 產生，見 CLAUDE.md「正式 App Icon」）。
啟動畫面：米白底＋卡面葉子圖樣＋「謝謝你，真好。」。
"""
import shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SAGE, INK = (130, 171, 163), (53, 71, 63)
FONT = 'C:/Windows/Fonts/NotoSerifTC-VF.ttf'


def quad(p0, p1, p2, n=40):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in (i / n for i in range(n + 1))]


def sprig(d, cx, cy, s, width, color):
    """與卡面相同的葉子圖樣（座標取自 app.js draw()）"""
    T = lambda x, y: (cx + x * s, cy + y * s)
    paths = [[(-85, 22), (0, 38), (86, -43)],
             [(-40, 22), (-80, -42), (-32, -31)], [(-32, -31), (-5, -8), (-40, 22)],
             [(13, 8), (-8, -60), (46, -47)], [(46, -47), (68, -17), (13, 8)],
             [(18, 7), (84, 34), (96, -10)], [(96, -10), (66, -24), (18, 7)]]
    for a, b, c in paths:
        d.line(quad(T(*a), T(*b), T(*c)), fill=color, width=width, joint='curve')
        for x, y in (T(*a), T(*c)):
            r = width / 2
            d.ellipse([x - r, y - r, x + r, y + r], fill=color)


OUT = ROOT / 'app' / 'assets'
OUT.mkdir(parents=True, exist_ok=True)
BG = (246, 245, 240)

# App Store 圖示：正式 App Icon 母版（1024×1024、不透明、不自行加圓角，iOS 會自動裁切）
shutil.copyfile(ROOT / 'brand' / 'app-icon-1024.png', OUT / 'icon-only.png')

# 啟動畫面：2732×2732，米白底，中央為卡片葉子圖樣與「謝謝你，真好。」（與網站頁首同色）
S = 2732
im = Image.new('RGB', (S, S), BG)
d = ImageDraw.Draw(im)
sprig(d, S / 2, S / 2 - 120, 3.2, 14, SAGE)
try:
    f = ImageFont.truetype(FONT, 120)
    try:
        f.set_variation_by_axes([600])
    except Exception:
        pass
    small = ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', 40)
except OSError:
    f = small = ImageFont.load_default()
d.text((S / 2, S / 2 + 130), '謝謝你，真好。', font=f, fill=INK, anchor='mm')
d.text((S / 2, S / 2 + 260), 'W I T H   L O V E   &   G R A T I T U D E', font=small, fill=(99, 126, 115), anchor='mm')
im.save(OUT / 'splash.png')
im.save(OUT / 'splash-dark.png')   # 不做深色版：啟動畫面固定與 App 相同的米白底
print('assets written to', OUT)
