"""產生 iOS App 圖示與啟動畫面原始圖（app/assets/），沿用 make_icons.py 的網站圖示設計。
用法：python tools/make_app_assets.py  → 再到 app/ 執行 npm run assets（產生 Xcode 需要的各尺寸）
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
src = (ROOT / 'tools' / 'make_icons.py').read_text(encoding='utf-8')
exec(src.split('\nicon(192)')[0])   # 只載入圖示繪製函式（icon、sprig、色碼），不重寫網站圖示

OUT = ROOT / 'app' / 'assets'
OUT.mkdir(parents=True, exist_ok=True)
BG = (246, 245, 240)

# App Store 圖示：1024×1024、不透明、不自行加圓角（iOS 會自動裁切）
icon(1024).convert('RGB').save(OUT / 'icon-only.png')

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
