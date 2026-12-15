"""卡面排版新舊比較與字級測試（V3.7 文字大小與排版優化）。
用法：python tools/layout_compare.py [舊版 commit]
  需要本機預覽 site（http://localhost:8765，新版）正在執行；舊版會從 git 取出到暫存資料夾並在 8771 埠開啟。
輸出：說明文件/排版優化比較/ 01_簡約_新舊預設.png、02_經典_新舊預設.png、03_最小預設最大.png、檢查結果.json"""
import base64, io, json, subprocess, sys, tempfile, threading, functools, http.server, shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '說明文件' / '排版優化比較'; OUT.mkdir(parents=True, exist_ok=True)
OLD = sys.argv[1] if len(sys.argv) > 1 else '4b52094'   # V3.6 預設（文字大小原型前的「中」＝原設計）
FONT = ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', 26); SMALL = ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', 19)
NEW_URL = 'http://localhost:8765/?test'

tmp = Path(tempfile.mkdtemp(prefix='ty_old_'))
import tarfile
tarfile.open(fileobj=io.BytesIO(subprocess.run(['git', 'archive', '--format=tar', OLD, 'docs'], cwd=ROOT, capture_output=True, check=True).stdout)).extractall(tmp)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8771), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(tmp / 'docs')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
OLD_URL = 'http://127.0.0.1:8771/?test'

def open_page(br, url):
    pg = br.new_page(viewport={'width': 390, 'height': 844})
    pg.goto(url); pg.evaluate("localStorage.setItem('ty.lang.v1', JSON.stringify({ui:'zh-Hant',card:'zh-Hant'}))")
    pg.goto(url); pg.wait_for_function('window.TY_TEST && TY_TEST.count() > 100')
    pg.evaluate('TY_STYLES.preload()'); pg.wait_for_timeout(1500)
    return pg

def render(pg, old, cid, L, st, sz, who, sender):
    a = [cid, L, st, {'title': 'm', 'body': 'm'} if old else sz, who, sender]
    r = pg.evaluate('a => TY_TEST.render(...a)', a)
    im = Image.open(io.BytesIO(base64.b64decode(r[0].split(',')[1]))).convert('RGB')
    return im, r[1], (r[2] if len(r) > 2 else None)

def sheet(name, rows, cols, cell=330):
    """rows: [(標籤, [(PIL 影像, 說明), …])]"""
    ch = int(cell * 4 / 3); W = 250 + cell * cols; H = 50 + (ch + 40) * len(rows)
    im = Image.new('RGB', (W, H), '#f6f5f0'); d = ImageDraw.Draw(im)
    for i, (label, cells) in enumerate(rows):
        y = 50 + i * (ch + 40)
        d.multiline_text((12, y + 20), label, fill='#354840', font=FONT, spacing=6)
        for j, (card, cap) in enumerate(cells):
            im.paste(card.resize((cell - 14, int((cell - 14) * 4 / 3)), Image.LANCZOS), (250 + j * cell + 7, y))
            d.text((250 + j * cell + cell // 2, y + ch - 6), cap, fill='#6b7770', font=SMALL, anchor='ma')
    return im

HEAD = lambda im, cols: im
with sync_playwright() as pw:
    br = pw.chromium.launch(channel='msedge')
    new, old = open_page(br, NEW_URL), open_page(br, OLD_URL)
    four = new.evaluate("TY_TEST.ids('zh-Hant')")
    cases_simple = [
        ('2 行文案\n無收件人署名', 'TY045', 'zh-Hant', '', ''),
        ('3 行（含 16 字長行）\n收件人＋署名', 'TY001', 'zh-Hant', '親愛的你', '一直感謝你的我'),
        ('3 行（含 17 字長行）', 'TY096', 'zh-Hant', '', ''),
        ('4 行文案', 'TY021', 'zh-Hant', '親愛的你', ''),
        ('長標題', 'TY079', 'zh-Hant', '', '我'),
        ('英文最長文案\n收件人＋署名', 'TY106', 'en', 'Dear you', 'Me'),
    ]
    cases_classic = [
        ('陪伴（綠）\n收件人＋署名', 'TY001', 'zh-Hant', '親愛的你', '一直感謝你的我'),
        ('體貼（粉紅）\n4 行文案', 'TY021', 'zh-Hant', '', ''),
        ('鼓勵（藍）\n短標題', 'TY044', 'zh-Hant', '', '我'),
        ('欣賞（黃）\n長文案', 'TY071', 'zh-Hant', '親愛的你', ''),
        ('合作（紫）\n最長文案＋署名', 'TY086', 'zh-Hant', '親愛的你', '小組全體'),
        ('英文（粉紅）\n最長文案', 'TY106', 'en', 'Dear you', 'Me'),
    ]
    log = {}
    for fname, st, cases in [('01_簡約_新舊預設.png', 'simple', cases_simple), ('02_經典_新舊預設.png', 'classic', cases_classic)]:
        rows = []
        for label, cid, L, who, sender in cases:
            a, la, _ = render(old, True, cid, L, st, {}, who, sender)
            b, lb, red = render(new, False, cid, L, st, {}, who, sender)
            rows.append((f'{cid}\n' + label, [(a, f'原本 {la}'), (b, f'新版 {lb}' + ('（縮小）' if red else ''))]))
            log[f'{st}/{cid}/{L}/預設'] = {'old': la, 'new': lb, 'reduced': red}
        im = sheet(fname, rows, 2); d = ImageDraw.Draw(im)
        d.text((250 + 165, 14), '原本（V3.6）', fill='#354840', font=FONT, anchor='ma'); d.text((250 + 495, 14), '新版預設（V3.7）', fill='#354840', font=FONT, anchor='ma')
        im.save(OUT / fname, optimize=True); print('saved', OUT / fname)
    # 最小／預設／最大
    rows = []
    for label, cid, L, st, who, sender in [('簡約 中文', 'TY001', 'zh-Hant', 'simple', '親愛的你', '我'), ('經典 中文', 'TY021', 'zh-Hant', 'classic', '親愛的你', '我'),
                                           ('簡約 英文', 'TY106', 'en', 'simple', '', ''), ('經典 英文', 'TY001', 'en', 'classic', 'Dear you', 'Me')]:
        cells = []
        for cap, sz in [('最小 44/36', {'title': 44, 'body': 36}), ('推薦', {}), ('最大 84/68', {'title': 84, 'body': 68})]:
            im, lay, red = render(new, False, cid, L, st, sz, who, sender)
            cells.append((im, f'{cap} → {lay}' + ('（縮小）' if red else '')))
            log[f'{st}/{cid}/{L}/{cap}'] = {'layout': lay, 'reduced': red}
        rows.append((f'{cid}\n{label}', cells))
    im = sheet('03', rows, 3); im.save(OUT / '03_最小預設最大.png', optimize=True); print('saved', OUT / '03_最小預設最大.png')
    (OUT / '檢查結果.json').write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding='utf-8')
    br.close()
srv.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
