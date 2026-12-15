"""卡面文字大小（小／中／大）原型與全卡檢查。
用法：python tools/text_size_proto.py         → 產生示意圖到 說明文件/文字大小原型/
      python tools/text_size_proto.py all     → 另外統計全部卡片在各設定下的字級（中英文、含收件人署名）
需要本機預覽 site（http://localhost:8765）正在執行。"""
import base64, io, json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '說明文件' / '文字大小原型'
OUT.mkdir(parents=True, exist_ok=True)
URL = 'http://localhost:8765/?test'
FONT = ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', 30)

JS_RENDER = "([id, L, st, t, b, who, sender]) => TY_TEST.render(id, L, st, { title: t, body: b }, who, sender)"


def grid(page, rows, cols, name, cell=360):
    """rows: [(標籤, id, lang, style, who, sender)], cols: [(標籤, title, body)]"""
    W = cell * len(cols) + 220; H = int(cell * 4 / 3) * len(rows) + 60
    im = Image.new('RGB', (W, H), '#f6f5f0'); d = ImageDraw.Draw(im)
    for j, (cl, *_rest) in enumerate(cols):
        d.text((220 + j * cell + cell // 2, 30), cl, fill='#354840', font=FONT, anchor='mm')
    for i, (rl, cid, L, st, who, sender) in enumerate(rows):
        y0 = 60 + i * int(cell * 4 / 3)
        d.multiline_text((10, y0 + cell // 2), rl, fill='#354840', font=FONT, spacing=8)
        for j, (_cl, t, b) in enumerate(cols):
            url, _ = page.evaluate(JS_RENDER, [cid, L, st, t, b, who, sender])
            card = Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGB')
            card = card.resize((cell - 16, int((cell - 16) * 4 / 3)), Image.LANCZOS)
            im.paste(card, (220 + j * cell + 8, y0 + 8))
    p = OUT / name; im.save(p, optimize=True); print('saved', p)


with sync_playwright() as pw:
    br = pw.chromium.launch(channel='msedge')
    page = br.new_page(viewport={'width': 390, 'height': 844})
    page.goto(URL)
    page.evaluate("localStorage.setItem('ty.lang.v1', JSON.stringify({ui:'zh-Hant',card:'zh-Hant'}))")
    page.goto(URL); page.wait_for_function('window.TY_TEST && TY_TEST.count() > 100')
    page.evaluate("TY_STYLES.preload()"); page.wait_for_timeout(1500)
    cols = [('全部「小」', 's', 's'), ('全部「中」（原本）', 'm', 'm'), ('全部「大」', 'l', 'l')]
    rows = [('簡約\n中文', 'TY001', 'zh-Hant', 'simple', '', ''),
            ('簡約\n中文\n收件人＋署名', 'TY001', 'zh-Hant', 'simple', '親愛的你', '一直感謝你的我'),
            ('經典\n中文', 'TY001', 'zh-Hant', 'classic', '', ''),
            ('經典\n中文\n收件人＋署名', 'TY001', 'zh-Hant', 'classic', '親愛的你', '一直感謝你的我')]
    grid(page, rows, cols, '01_中文_小中大.png')
    rows = [('簡約\n英文', 'TY001', 'en', 'simple', 'Dear you', 'Me'),
            ('經典\n英文', 'TY001', 'en', 'classic', 'Dear you', 'Me')]
    grid(page, rows, cols, '02_英文_小中大.png')
    cols = [('標題大＋內文中', 'l', 'm'), ('標題中＋內文大', 'm', 'l'), ('標題小＋內文大', 's', 'l')]
    rows = [('簡約\n4 行文案', 'TY021', 'zh-Hant', 'simple', '', ''),
            ('經典\n4 行文案', 'TY021', 'zh-Hant', 'classic', '親愛的你', '我')]
    grid(page, rows, cols, '03_標題內文分開調整.png')

    if 'all' in sys.argv:
        stats = page.evaluate("""async () => {
          const out = {};
          for (const st of ['simple', 'classic']) for (const L of ['zh-Hant', 'en']) for (const b of ['s', 'm', 'l']) {
            const fs = [];
            for (const id of TY_TEST.ids(L)) {
              const [, lay] = await TY_TEST.render(id, L, st, { title: 'l', body: b }, '親愛的你', '一直感謝你的我');
              fs.push(+lay.replace('classic/', '').split('/')[0]); }
            out[`${st}/${L}/內文${b}`] = { 張數: fs.length, 最小: Math.min(...fs), 最大: Math.max(...fs), 平均: +(fs.reduce((a, x) => a + x, 0) / fs.length).toFixed(1) };
          }
          return out; }""")
        for k, v in stats.items(): print(k, v)
        (OUT / '全卡字級統計.json').write_text(json.dumps(stats, ensure_ascii=False, indent=1), encoding='utf-8')
    br.close()
