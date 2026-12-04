"""新舊版面截圖比較（用 Windows 內建 Edge 無頭模式截圖）

  python tools/compare_layout.py            → 說明文件/版面比較/{390,430,1100}_比較.png
  python tools/compare_layout.py live       → 新版改用正式網址截圖

需要：python -m pip install playwright pillow（使用 Windows 內建 Edge，不需另外下載瀏覽器）
左：archive/v2.0（ChatGPT 原始設計基準）　右：docs/（目前版本）
修改任何 CSS / 版面 / 卡面繪圖後都要跑一次，確認沒有偏離原始設計。
"""
import subprocess, sys, tempfile, time, socket, shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '說明文件' / '版面比較'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
WIDTHS = [(390, 844), (430, 932), (1100, 900)]
PORT = 8766
LIVE = 'https://paicheming-prog.github.io/thank-you-cards/'


def shot(url, w, h, out):
    """Playwright + 已安裝的 Edge：精確的手機寬度（390/430）與 2 倍解析度"""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(channel='msedge')
        pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2 if w < 700 else 1,
                        is_mobile=w < 700, has_touch=w < 700, service_workers='block')
        # V3.5 起有首次語言選擇畫面：比較時直接以繁體中文（介面與卡片）開啟
        pg.add_init_script("localStorage.setItem('ty.lang.v1', JSON.stringify({ui:'zh-Hant',card:'zh-Hant'}))")
        pg.goto(url, wait_until='networkidle')
        pg.evaluate('document.fonts.ready')
        pg.wait_for_timeout(800)
        pg.screenshot(path=str(out), full_page=True)
        b.close()


def label(img, text):
    f = ImageFont.truetype('C:/Windows/Fonts/msjhbd.ttc', 22)
    bar = Image.new('RGB', (img.width, 44), (53, 71, 63))
    ImageDraw.Draw(bar).text((12, 8), text, font=f, fill='white')
    out = Image.new('RGB', (img.width, img.height + 44), 'white')
    out.paste(bar, (0, 0)); out.paste(img, (0, 44))
    return out


def main():
    live = len(sys.argv) > 1 and sys.argv[1] == 'live'
    OUT.mkdir(parents=True, exist_ok=True)
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--directory', str(ROOT)],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                socket.create_connection(('127.0.0.1', PORT), 0.2).close(); break
            except OSError:
                time.sleep(0.1)
        tmp = Path(tempfile.mkdtemp())
        for w, h in WIDTHS:
            a, b = tmp / f'old{w}.png', tmp / f'new{w}.png'
            shot(f'http://127.0.0.1:{PORT}/archive/v2.0/index.html', w, h, a)
            shot(LIVE if live else f'http://127.0.0.1:{PORT}/docs/index.html', w, h, b)
            A = label(Image.open(a).convert('RGB'), f'原始 V2.0（{w}px）')
            B = label(Image.open(b).convert('RGB'), f'目前版本（{w}px）')
            gap = 24
            C = Image.new('RGB', (A.width + B.width + gap, max(A.height, B.height)), (200, 200, 200))
            C.paste(A, (0, 0)); C.paste(B, (A.width + gap, 0))
            C.save(OUT / f'{w}_比較.png')
            B.save(OUT / f'{w}_目前版本.png')
            print('saved', OUT / f'{w}_比較.png')
    finally:
        srv.terminate()


if __name__ == '__main__':
    main()
