"""產生手機主畫面 App 圖示（docs/icons/）。需要 Pillow：python -m pip install pillow
用法：python tools/make_icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs' / 'icons'
OUT.mkdir(parents=True, exist_ok=True)
SAGE, PAPER, INK = (130, 171, 163), (244, 242, 233), (53, 71, 63)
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


def icon(size, maskable=False, rounded=False):
    S = 1024
    im = Image.new('RGBA', (S, S), SAGE + (255,))
    d = ImageDraw.Draw(im)
    inset = 150 if maskable else 92
    d.rounded_rectangle([inset, inset, S - inset, S - inset], radius=70, fill=PAPER)
    k = (S - 2 * inset) / (S - 184)
    sprig(d, S / 2, S / 2 - 150 * k, 2.6 * k, int(16 * k), SAGE)
    try:
        f = ImageFont.truetype(FONT, int(300 * k))
        try:
            f.set_variation_by_axes([600])
        except Exception:
            pass
    except OSError:
        f = ImageFont.truetype('C:/Windows/Fonts/mingliu.ttc', int(300 * k))
    d.text((S / 2, S / 2 + 150 * k), '謝', font=f, fill=INK, anchor='mm')
    if rounded:
        m = Image.new('L', (S, S), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, S, S], radius=220, fill=255)
        im.putalpha(m)
    return im.resize((size, size), Image.LANCZOS)


icon(192).save(OUT / 'icon-192.png')
icon(512).save(OUT / 'icon-512.png')
icon(512, maskable=True).save(OUT / 'maskable-512.png')
icon(180).convert('RGB').save(OUT / 'apple-touch-icon.png')
# 分享網址時的預覽圖（LINE / Facebook）
og = Image.new('RGB', (1200, 630), (246, 245, 240))
og.paste(icon(420).convert('RGB'), (90, 105))
d = ImageDraw.Draw(og)
try:
    f1 = ImageFont.truetype(FONT, 76); f2 = ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', 34)
except OSError:
    f1 = f2 = ImageFont.load_default()
d.text((580, 250), '謝謝你，真好。', font=f1, fill=INK)
d.text((584, 370), '把那些沒說出口的感謝，', font=f2, fill=(99, 126, 115))
d.text((584, 420), '送給重要的人。', font=f2, fill=(99, 126, 115))
og.save(OUT / 'og.png')
print('icons written to', OUT)
