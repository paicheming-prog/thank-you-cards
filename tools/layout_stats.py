"""全卡排版統計：每種風格×語言×收件人署名×字級（最小／推薦／最大），列出放不下而縮小的卡片。
用法：python tools/layout_stats.py（需要本機預覽 site 在 8765）→ 說明文件/排版優化比較/全卡統計.json"""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT = Path(__file__).resolve().parent.parent / '說明文件' / '排版優化比較' / '全卡統計.json'
JS = """async ([st, L, w, s, sz]) => { const red = [], over = [], fs = [], ts = [];
  for (const id of TY_TEST.ids(L)) { const r = await TY_TEST.layout(id, L, st, sz, w, s);
    if (r.reduced) red.push(`${id}:${r.ts}/${r.fs}`); if (r.overflow) over.push(id); fs.push(r.fs); ts.push(r.ts); }
  return { 張數: fs.length, 縮小: red.length, 放不下: over, 內文最小: Math.min(...fs), 標題最小: Math.min(...ts), 例: red.slice(0, 6) }; }"""
with sync_playwright() as pw:
    br = pw.chromium.launch(channel='msedge'); pg = br.new_page(viewport={'width': 390, 'height': 844})
    pg.goto('http://localhost:8765/?test'); pg.evaluate("localStorage.setItem('ty.lang.v1', JSON.stringify({ui:'zh-Hant',card:'zh-Hant'}))")
    pg.goto('http://localhost:8765/?test'); pg.wait_for_function('window.TY_TEST && TY_TEST.count() > 100'); pg.evaluate('TY_STYLES.preload()'); pg.wait_for_timeout(1500)
    out = {}
    for st in ['simple', 'classic']:
        for L in ['zh-Hant', 'en']:
            for w, s in [('', ''), ('親愛的你', '一直感謝你的我')]:
                for nm, sz in [('最小', {'title': 44, 'body': 36}), ('推薦', {}), ('最大', {'title': 84, 'body': 68})]:
                    k = f"{st}/{L}/{'收件署名' if w else '無'}/{nm}"; out[k] = pg.evaluate(JS, [st, L, w, s, sz]); print(k, out[k]['縮小'], out[k]['放不下'], out[k]['內文最小'], out[k]['例'][:3], flush=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8'); br.close()
