"""Classic 卡片原型輸出：用真實卡片文案，以 docs/card-styles.js 繪製，輸出到 說明文件/Classic原型/
用法：python tools/classic_proto.py
"""
import subprocess, sys, time, socket, base64
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '說明文件' / 'Classic原型'
PORT = 8768
# (卡片編號, 語言, 收件人, 署名, 檔名)
CASES = [
    ('TY007', 'zh-Hant', '', '', '01_陪伴'), ('TY105', 'zh-Hant', '', '', '02_體貼'), ('TY053', 'zh-Hant', '', '', '03_鼓勵'),
    ('TY158', 'zh-Hant', '', '', '04_欣賞'), ('TY089', 'zh-Hant', '', '', '05_合作'),
    ('TY007', 'en', '', '', '06_presence_en'), ('TY105', 'en', '', '', '07_thoughtfulness_en'), ('TY053', 'en', '', '', '08_encouragement_en'),
    ('TY158', 'en', '', '', '09_appreciation_en'), ('TY089', 'en', '', '', '10_teamwork_en'),
    # 收件人／署名、最長文案測試
    ('TY018', 'zh-Hant', '親愛的媽媽', '永遠愛你的小寶', '11_陪伴_最長中文_收件人署名'), ('TY021', 'zh-Hant', '親愛的你', '我', '12_體貼_18字行'),
    ('TY106', 'en', 'Dear Sam', 'With love, Alex', '13_thoughtfulness_longest_en_to_from'), ('TY091', 'en', '', '', '14_teamwork_longest_en'),
]


THEMES = {'陪伴': 'presence', '體貼': 'thoughtfulness', '鼓勵': 'encouragement', '欣賞': 'appreciation', '合作': 'teamwork'}
def lang_theme(pg, cid):
    return THEMES[pg.evaluate('id => cards.find(c => c.id === id).category', cid)]


def overlap(png, theme):
    """自動檢查：主文字區（標籤與右下藝術字除外）的文字像素，是否落在背景的彩色圖形上。回傳壓到圖形的像素數"""
    from PIL import ImageChops, ImageFilter
    bg = Image.open(ROOT / 'docs' / 'classic' / f'{theme}.jpg').convert('RGB')
    im = Image.open(png).convert('RGB')
    diff = ImageChops.difference(im, bg).convert('L').point(lambda v: 255 if v > 60 else 0)
    soft = bg.filter(ImageFilter.BoxBlur(8)); cream = soft.getpixel((540, 760))
    n = 0; dp, sp = diff.load(), soft.load()
    for y in range(280, 1150, 2):          # 文字群組可能的範圍（不含右下藝術字）
        for x in range(0, 1080, 2):
            if y > 1110 and x > 600: continue
            if dp[x, y] and sum(abs(a - b) for a, b in zip(sp[x, y], cream)) > 60: n += 1
    return n


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--directory', str(ROOT)],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try: socket.create_connection(('127.0.0.1', PORT), 0.2).close(); break
            except OSError: time.sleep(0.1)
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            b = p.chromium.launch(channel='msedge')
            pg = b.new_page(viewport={'width': 1080, 'height': 1440})
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(f'http://127.0.0.1:{PORT}/tools/classic_proto.html', wait_until='networkidle')
            pg.evaluate('document.fonts.ready')
            if len(sys.argv) > 1 and sys.argv[1] == 'all':     # 全部卡片 × 中英文：只回報字級與是否壓到圖形
                import json, collections
                ids = [c['id'] for c in json.loads((ROOT / 'docs' / 'cards.json').read_text(encoding='utf-8'))['cards'] if c.get('enabled', True)]
                tmp = Path(__import__('tempfile').gettempdir()) / 'ty_classic_tmp.png'; bad = []; sizes = collections.Counter()
                for cid in ids:
                    for lang, who, sender, ts, bs, ws, ss in [(l, w, s, ts, bs, ws, ss) for (l, w, s) in (('zh-Hant', '親愛的媽媽', '永遠愛你的小寶'), ('en', 'Dear Sam', 'With love, Alex'))
                                                      for (ts, bs, ws, ss) in ((None, None, None, None), (84, 68, 56, 56), (84, 36, 56, 56), (48, 44, 24, 24))]:
                        info = pg.evaluate('([a,b,c,d,e,f,g,h]) => render(a,b,c,d,e,f,g,h)', [cid, lang, who, sender, ts, bs, ws, ss])
                        tmp.write_bytes(base64.b64decode(pg.evaluate("document.getElementById('c').toDataURL('image/png')").split(',')[1]))
                        n = overlap(tmp, lang_theme(pg, cid)); sizes[(lang, int(info.split('px')[0]))] += 1
                        if n or 'OVERFLOW' in info: bad.append((cid, lang, ts, bs, ws, ss, info, n)); (OUT / f'壓到圖形_{cid}_{lang}_{ts}_{bs}.png').write_bytes(tmp.read_bytes())
                tmp.unlink()
                print('卡片數', len(ids), '壓到圖形', len(bad), bad[:20]); print('字級分布', sorted(sizes.items()))
                b.close(); return
            for cid, lang, who, sender, name in CASES:
                info = pg.evaluate('([a,b,c,d]) => render(a,b,c,d)', [cid, lang, who, sender])
                data = pg.evaluate("document.getElementById('c').toDataURL('image/png')")
                (OUT / f'{name}.png').write_bytes(base64.b64decode(data.split(',')[1]))
                print(name, cid, lang, info, '| 文字壓到圖形：', overlap(OUT / f'{name}.png', lang_theme(pg, cid)))
            b.close()
            if errs: print('ERRORS', errs)
    finally:
        srv.terminate()
    # 總覽圖：上排中文五款、下排英文五款
    f = ImageFont.truetype('C:/Windows/Fonts/msjhbd.ttc', 26)
    W, H = 432, 576
    sheet = Image.new('RGB', (W * 5 + 60, (H + 50) * 2 + 10), (236, 233, 226))
    d = ImageDraw.Draw(sheet)
    for row, names in enumerate((['01_陪伴', '02_體貼', '03_鼓勵', '04_欣賞', '05_合作'],
                                 ['06_presence_en', '07_thoughtfulness_en', '08_encouragement_en', '09_appreciation_en', '10_teamwork_en'])):
        for i, n in enumerate(names):
            x, y = 10 + i * (W + 10), 10 + row * (H + 50)
            sheet.paste(Image.open(OUT / f'{n}.png').resize((W, H), Image.LANCZOS), (x, y + 40))
            d.text((x, y + 4), n.split('_', 1)[1], font=f, fill=(53, 71, 63))
    sheet.save(OUT / '00_總覽.png')
    print('saved', OUT)


if __name__ == '__main__':
    main()
