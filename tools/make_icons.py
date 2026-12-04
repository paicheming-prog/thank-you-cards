"""正式 App Icon（粉彩微笑愛心卡片，使用者 2026-12-04 指定）→ 產生網站、PWA、iOS 所有圖示與分享預覽圖。
需要 Pillow：python -m pip install pillow
用法：python tools/make_icons.py

原始圖：brand/app-icon-source.png（使用者提供的原圖，勿修改、勿替換；更換圖示須先取得使用者同意）
處理方式（不重繪、不改色、不加字）：
  1. 去掉原圖外圍白邊與邊框光邊，取置中正方形（只裁背景，不拉伸）。
  2. 原圖已有圓角：把四個角的白色區域，用相鄰的同色背景補滿，讓背景填滿整個正方形（圓角交給 iOS／Android 自動處理）。
  3. 等比例縮放（原圖為正方形，不會變形），輸出不透明 PNG（無 Alpha）。
輸出：
  brand/app-icon-1024.png        處理後母版（1024，App Store 用同一張）
  docs/icons/icon-1024.png       App Store 上架 1024×1024（無 Alpha）
  docs/icons/icon-512.png        PWA 512
  docs/icons/icon-192.png        Android／PWA 192
  docs/icons/apple-touch-icon.png  180（iPhone 加入主畫面）
  docs/icons/favicon-32.png、favicon-16.png、docs/favicon.ico  瀏覽器分頁圖示
  docs/icons/maskable-512.png    Android maskable（圖案縮在 80% 安全範圍內，背景延伸）
  docs/icons/og.png              分享網址預覽圖（1200×630，圖示加圓角只為了好看）
  app/assets/icon-only.png、app/ios/.../AppIcon-512@2x.png（有 App 專案時，1024 無 Alpha）
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'brand' / 'app-icon-source.png'
OUT = ROOT / 'docs' / 'icons'
INK, PAGE = (53, 71, 63), (246, 245, 240)
FONT = 'C:/Windows/Fonts/NotoSerifTC-VF.ttf'


def master():
    """去白邊 + 補滿圓角外的白色區域 → 1024×1024 不透明正方形"""
    im = Image.open(SRC).convert('RGB')
    white = Image.new('RGB', im.size, (255, 255, 255))
    box = ImageChops.difference(im, white).convert('L').point(lambda v: 255 if v > 12 else 0).getbbox()
    # 往內收 6px 去掉原圖邊框的淡色光邊；圖示本體不一定是正方形 → 取置中正方形（裁掉的是背景，不拉伸變形）
    x0, y0, x1, y1 = box[0] + 6, box[1] + 6, box[2] - 6, box[3] - 6
    side = min(x1 - x0, y1 - y0)
    x0 += (x1 - x0 - side) // 2; y0 += (y1 - y0 - side) // 2
    im = im.crop((x0, y0, x0 + side, y0 + side))
    W, H = im.size
    # 白色區域（每個色版都 >236），只取從四個角連出去的那一塊（避免動到卡片本身的淺色）
    r, g, b = im.split()
    th = lambda c: c.point(lambda v: 255 if v > 236 else 0)
    m = ImageChops.multiply(ImageChops.multiply(th(r), th(g)), th(b))
    for p in ((0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)):
        if m.getpixel(p) == 255:
            ImageDraw.floodfill(m, p, 128)
    corner = m.point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MaxFilter(9))   # 含反鋸齒邊緣
    # 由每個角落像素往中心方向走，取第一個圖示背景色（再多走 4px，避開邊緣混色）
    px, mk = im.load(), corner.load()
    out = im.copy(); po = out.load()
    cx, cy = W / 2, H / 2
    for y in range(H):
        for x in range(W):
            if not mk[x, y]:
                continue
            dx, dy = cx - x, cy - y
            n = (dx * dx + dy * dy) ** .5
            dx, dy = dx / n, dy / n
            t = 1
            while mk[int(x + dx * t), int(y + dy * t)]:
                t += 1
            t += 4
            po[x, y] = px[int(x + dx * t), int(y + dy * t)]
    # 只在補上的角落做柔化，與原本背景漸層自然銜接
    soft = out.filter(ImageFilter.GaussianBlur(10))
    out = Image.composite(soft, out, corner.filter(ImageFilter.GaussianBlur(3)))
    return out.resize((1024, 1024), Image.LANCZOS)


def scaled(im, size):
    return im.resize((size, size), Image.LANCZOS)


def maskable(im, size=512, scale=0.78):
    """Android maskable：整張圖縮到 78%（落在 80% 安全圓內），外圈用邊緣背景色延伸"""
    inner = scaled(im, round(size * scale))
    pad = (size - inner.width) // 2
    # 背景：取圖示四角（背景）顏色做雙線性漸層，與原圖背景一致
    k = 24
    corners = Image.new('RGB', (2, 2))
    for (x, y), (sx, sy) in zip(((0, 0), (1, 0), (0, 1), (1, 1)), ((k, k), (1023 - k, k), (k, 1023 - k), (1023 - k, 1023 - k))):
        corners.putpixel((x, y), im.getpixel((sx, sy)))
    canvas = corners.resize((size, size), Image.BILINEAR)
    # 貼上時邊緣 6% 漸淡，不留接縫
    w = inner.width; f = int(w * 0.06)
    m = Image.new('L', (w, w), 0)
    ImageDraw.Draw(m).rectangle([f, f, w - f, w - f], fill=255)
    canvas.paste(inner, (pad, pad), m.filter(ImageFilter.GaussianBlur(f / 2)))
    return canvas


def rounded(im, size, radius_ratio=0.225):
    im = scaled(im, size).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4, size * 4], radius=int(size * 4 * radius_ratio), fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    M = master()
    M.save(ROOT / 'brand' / 'app-icon-1024.png')
    M.save(OUT / 'icon-1024.png')
    for s, name in ((512, 'icon-512.png'), (192, 'icon-192.png'), (180, 'apple-touch-icon.png'),
                    (32, 'favicon-32.png'), (16, 'favicon-16.png')):
        scaled(M, s).save(OUT / name)
    scaled(M, 48).save(ROOT / 'docs' / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
    maskable(M).save(OUT / 'maskable-512.png')
    # 分享網址時的預覽圖（LINE / Facebook）：版面同舊版，只換圖示
    og = Image.new('RGB', (1200, 630), PAGE)
    ic = rounded(M, 420)
    og.paste(ic, (90, 105), ic)
    d = ImageDraw.Draw(og)
    try:
        f1 = ImageFont.truetype(FONT, 76); f2 = ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', 34)
    except OSError:
        f1 = f2 = ImageFont.load_default()
    d.text((580, 250), '謝謝你，真好。', font=f1, fill=INK)
    d.text((584, 370), '把那些沒說出口的感謝，', font=f2, fill=(99, 126, 115))
    d.text((584, 420), '送給重要的人。', font=f2, fill=(99, 126, 115))
    og.save(OUT / 'og.png')
    # iOS App（ios-app 分支才有）
    for p in (ROOT / 'app' / 'assets' / 'icon-only.png',
              ROOT / 'app' / 'ios' / 'App' / 'App' / 'Assets.xcassets' / 'AppIcon.appiconset' / 'AppIcon-512@2x.png'):
        if p.parent.exists():
            M.save(p); print('iOS', p.relative_to(ROOT))
    print('icons written to', OUT)


if __name__ == '__main__':
    main()
