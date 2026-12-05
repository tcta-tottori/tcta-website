// 協会インスタ（フィード 1080×1350・ストーリーズ 1080×1920）の画像を、投稿の種類ごとの型で作る。
//   node tools/insta/render.cjs <spec.json> <出力フォルダ>
// 種類（spec.type）と見た目の決まりは tools/insta/README.md を参照。
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const [specPath, outDir] = process.argv.slice(2);
if (!specPath || !outDir) { console.error('usage: node tools/insta/render.cjs <spec.json> <outdir>'); process.exit(1); }
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const specDir = path.dirname(path.resolve(specPath));
fs.mkdirSync(outDir, { recursive: true });

const uri = (p) => {
  if (!p) return '';
  const f = path.isAbsolute(p) ? p : fs.existsSync(path.join(specDir, p)) ? path.join(specDir, p) : path.join(ROOT, p);
  const ext = path.extname(f).slice(1).toLowerCase();
  const mime = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', webp: 'webp', svg: 'svg+xml' }[ext] || 'png';
  return `data:image/${mime};base64,${fs.readFileSync(f).toString('base64')}`;
};
const br = (s = '') => String(s).replace(/\n/g, '<br>');
const LOGO = uri('public/assets/img/logo.png');
const LOGO_W = uri(fs.existsSync(path.join(ROOT, 'public/assets/img/logo-white.png')) ? 'public/assets/img/logo-white.png' : 'public/assets/img/logo.png');
const WEEK = { 日: 'SUN', 月: 'MON', 火: 'TUE', 水: 'WED', 木: 'THU', 金: 'FRI', 土: 'SAT' };

// ── 種類ごとの色と英字ラベル ──────────────────────────────
const THEME = {
  entry:  { word: 'ENTRY',  bg: '#ffffff', ink: '#111', accent: '#d8232a', bar: '#111', barInk: '#fff', sub: '#f87171', logo: LOGO },
  draw:   { word: 'DRAW',   bg: '#0b1f3a', ink: '#fff', accent: '#38bdf8', bar: '#0b1f3a', barInk: '#fff', sub: '#7dd3fc', logo: LOGO_W },
  update: { word: 'UPDATE', bg: '#facc15', ink: '#111', accent: '#111', bar: '#111', barInk: '#facc15', sub: '#facc15', logo: LOGO },
  result: { word: 'RESULT', bg: '#0a0a0a', ink: '#fff', accent: '#d4a63a', bar: '#0a0a0a', barInk: '#fff', sub: '#e8c56a', logo: LOGO_W },
  alert:  { word: 'NOTICE', bg: '#ea580c', ink: '#fff', accent: '#fff', bar: '#ea580c', barInk: '#fff', sub: '#fed7aa', logo: LOGO_W },
  info:   { word: 'INFO',   bg: '#e7f0ee', ink: '#0f2f2b', accent: '#0f766e', bar: '#0f766e', barInk: '#fff', sub: '#99f6e4', logo: LOGO },
  video:  { word: 'VIDEO',  bg: '#18181b', ink: '#fff', accent: '#ef4444', bar: '#18181b', barInk: '#fff', sub: '#fca5a5', logo: LOGO_W },
};
const T = THEME[spec.type];
if (!T) { console.error('unknown type: ' + spec.type + ' (' + Object.keys(THEME).join('/') + ')'); process.exit(1); }

const FONTS = `<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@500;700;900&family=Barlow:wght@600;700;800&family=Barlow+Condensed:wght@800&display=swap" rel="stylesheet">`;
const BASE = `${FONTS}<style>*{box-sizing:border-box;margin:0;padding:0}body{width:1080px;height:1350px;font-family:'Noto Sans JP',sans-serif;position:relative;overflow:hidden}
.pg{position:absolute;top:36px;right:40px;padding:6px 16px;font:700 26px Barlow,sans-serif;z-index:5}
.lbl{display:flex;align-items:center;gap:18px;font:700 26px Barlow,sans-serif;letter-spacing:.3em}
.lbl i{width:60px;height:4px;display:block}
.logo{position:absolute;right:62px;bottom:44px;height:56px;z-index:5}
.cta{position:absolute;left:66px;bottom:52px;font:700 28px 'Noto Sans JP';z-index:5}
</style>`;

const slides = spec.slides || [];
const N = 1 + slides.length;
const pageNo = (i, color, bg) => N > 1 ? `<div class="pg" style="color:${color};background:${bg}">${i} / ${N}</div>` : '';
const d = spec.date || {};
const dateChip = (color, ring) => d.m ? `<div style="display:inline-flex;align-items:center;gap:22px;border:3px solid ${ring};padding:10px 26px;color:${color}">
  <b style="font:800 54px/1 Barlow">${d.m}.${d.d}</b><span style="font:700 26px Barlow;letter-spacing:.2em">${WEEK[d.w] || ''}</span>
  ${spec.venue ? `<span style="width:2px;height:40px;background:${ring}"></span><span style="font:700 30px 'Noto Sans JP'">${spec.venue}</span>` : ''}</div>` : '';
const rowsHtml = (rows, dot, line, keyc) => (rows || []).map(([a, b]) => `<div style="display:flex;gap:30px;padding:16px 14px;border-bottom:1px solid ${line};align-items:center"><span style="width:14px;height:14px;background:${dot};flex:none"></span><span style="width:${spec.keyWidth || 160}px;white-space:nowrap;color:${keyc};flex:none">${a}</span><b style="font-weight:700;line-height:1.35">${br(b)}</b></div>`).join('');
const titleBlock = (ink, labelInk, accent, top = 120) => `<div style="position:absolute;left:66px;top:${top}px;right:66px">
  <div class="lbl" style="color:${labelInk}"><i style="background:${accent}"></i>${T.word} · TOTTORI TENNIS</div>
  ${spec.year ? `<p style="margin-top:34px;font:700 40px 'Noto Sans JP';color:${ink}">${spec.year}</p>` : ''}
  <p style="margin-top:8px;font:900 ${spec.titleSize || 72}px/1.25 'Noto Sans JP';color:${ink}">${br(spec.title)}</p>
</div>`;

// ── 表紙（フィード一覧に出る1枚目） ─────────────────────────
const COVER = {
  // 受付開始・締切：白地＋赤い斜めの日付帯（これまでの型）
  entry: () => `<div style="position:absolute;inset:0;background:linear-gradient(160deg,#fff 0 55%,#f7f7f8 55%)"></div>
${pageNo(1, '#111', '#fff;border:1px solid #e5e7eb')}
${titleBlock('#111', '#333', T.accent)}
<div style="position:absolute;left:66px;top:${spec.title && spec.title.includes('\n') ? 480 : 400}px;display:inline-flex;align-items:center;gap:50px;background:#111;color:#fff;padding:14px 34px;font:900 40px 'Noto Sans JP';letter-spacing:.3em">${spec.headline}<span style="letter-spacing:0">→</span></div>
<div style="position:absolute;left:0;right:0;top:640px;height:250px;background:#d8232a;transform:skewY(-2deg)"></div>
<div style="position:absolute;left:66px;top:660px;color:#fff;display:flex;align-items:center;gap:40px">
  <div style="border:3px solid #fff;width:150px;height:150px;display:grid;place-items:center;text-align:center;font:900 38px/1.1 'Noto Sans JP'">${spec.dateLabel || '開催日'}<br><span style="font:700 18px Barlow;letter-spacing:.2em">${spec.dateLabelEn || 'DATE'}</span></div>
  <div><p style="font:700 34px 'Noto Sans JP'">${d.y || ''}</p><p style="font:900 150px/1 Barlow,sans-serif">${d.m}<span style="font:900 64px 'Noto Sans JP'">月</span>${d.d}<span style="font:900 64px 'Noto Sans JP'">日</span><span style="font:900 58px 'Noto Sans JP';background:#fff;color:#d8232a;padding:0 10px;margin-left:16px;vertical-align:28px">${d.w}</span></p></div>
</div>
<div style="position:absolute;left:52px;right:52px;top:960px;font:500 30px 'Noto Sans JP';color:#111">${rowsHtml(spec.rows, '#d8232a', '#ddd', '#555')}</div>
<p class="cta" style="color:#111">${spec.cta || ''}</p><img class="logo" src="${T.logo}">`,

  // ドロー発表：紺地＋トーナメント線のモチーフ＋大きな「DRAW」
  draw: () => {
    const br8 = Array.from({ length: 8 }, (_, i) => i);
    const svg = `<svg width="520" height="760" viewBox="0 0 520 760" style="position:absolute;right:-30px;top:300px;opacity:.9" fill="none" stroke="#38bdf8" stroke-width="4">
      ${br8.map((i) => `<path d="M0 ${40 + i * 90}h120"/>`).join('')}
      ${[0, 1, 2, 3].map((i) => `<path d="M120 ${40 + i * 180}v90M120 ${85 + i * 180}h120"/>`).join('')}
      ${[0, 1].map((i) => `<path d="M240 ${85 + i * 360}v180M240 ${175 + i * 360}h120"/>`).join('')}
      <path d="M360 175v360M360 355h160" stroke="#fff" stroke-width="6"/></svg>`;
    return `<div style="position:absolute;inset:0;background:#0b1f3a"></div>
<div style="position:absolute;left:-20px;bottom:150px;font:800 330px/0.8 'Barlow Condensed';color:transparent;-webkit-text-stroke:3px rgba(125,211,252,.35);letter-spacing:.02em">DRAW</div>
${svg}
${pageNo(1, '#fff', 'rgba(255,255,255,.12)')}
${titleBlock('#fff', '#7dd3fc', '#38bdf8')}
<div style="position:absolute;left:66px;top:${spec.title && spec.title.includes('\n') ? 500 : 420}px">
  <div style="display:inline-block;background:#38bdf8;color:#0b1f3a;padding:14px 34px;font:900 56px 'Noto Sans JP';letter-spacing:.15em">${spec.headline || 'ドロー発表'}</div>
  <div style="margin-top:34px">${dateChip('#fff', 'rgba(255,255,255,.6)')}</div>
  <div style="margin-top:34px;font:700 32px/1.7 'Noto Sans JP';color:#e0f2fe;max-width:600px">${br(spec.body || '')}</div>
</div>
<p class="cta" style="color:#fff">${spec.cta || 'スワイプでドロー ▶'}</p><img class="logo" src="${T.logo}">`;
  },

  // 改訂・訂正・変更：黄色地＋黒の警告ストライプ＋大きな見出し＋変更点
  update: () => {
    const stripe = (top) => `<div style="position:absolute;left:0;right:0;top:${top}px;height:64px;background:repeating-linear-gradient(-45deg,#111 0 34px,#facc15 34px 68px)"></div>`;
    return `<div style="position:absolute;inset:0;background:#facc15"></div>${stripe(0)}${stripe(1286)}
${pageNo(1, '#facc15', '#111;top:92px')}
${titleBlock('#111', '#111', '#111', 150)}
<div style="position:absolute;left:66px;top:${spec.title && spec.title.includes('\n') ? 520 : 440}px;right:66px">
  <div style="display:inline-block;background:#111;color:#facc15;padding:16px 40px;font:900 76px 'Noto Sans JP';letter-spacing:.12em">${spec.headline || '改訂'}</div>
  ${d.m ? `<div style="margin-top:30px">${dateChip('#111', '#111')}</div>` : ''}
  <div style="margin-top:36px;background:#fff;border:4px solid #111;padding:26px 34px">
    <p style="font:900 30px 'Noto Sans JP';color:#111;letter-spacing:.1em">変更点</p>
    ${(spec.changes || []).map((c) => `<p style="margin-top:14px;font:700 32px/1.5 'Noto Sans JP';color:#111;display:flex;gap:16px"><span style="flex:none">■</span><span>${br(c)}</span></p>`).join('')}
  </div>
</div>
<p class="cta" style="color:#111;bottom:96px">${spec.cta || ''}</p><img class="logo" src="${T.logo}" style="bottom:90px">`;
  },

  // 結果：黒地＋金。上半分に優勝者の写真、下に「RESULT」と優勝者
  result: () => `<div style="position:absolute;inset:0;background:#0a0a0a"></div>
${spec.photo ? `<div style="position:absolute;left:0;right:0;top:0;height:720px;background:url(${uri(spec.photo)}) center/cover"></div><div style="position:absolute;left:0;right:0;top:420px;height:300px;background:linear-gradient(transparent,#0a0a0a)"></div>` : ''}
<div style="position:absolute;inset:26px;border:2px solid #d4a63a;pointer-events:none"></div>
${pageNo(1, '#0a0a0a', '#d4a63a')}
<div style="position:absolute;left:66px;right:66px;top:${spec.photo ? 600 : 140}px">
  <div style="font:800 150px/0.9 'Barlow Condensed';color:#d4a63a;letter-spacing:.04em">RESULT</div>
  ${spec.year ? `<p style="margin-top:24px;font:700 34px 'Noto Sans JP';color:#e8c56a">${spec.year}</p>` : ''}
  <p style="margin-top:6px;font:900 ${spec.titleSize || 60}px/1.25 'Noto Sans JP';color:#fff">${br(spec.title)}</p>
  ${d.m ? `<div style="margin-top:24px">${dateChip('#fff', '#d4a63a')}</div>` : ''}
  <div style="margin-top:26px">${(spec.champions || []).map(([e, n]) => `<div style="display:flex;gap:24px;align-items:baseline;padding:10px 0;border-bottom:1px solid rgba(212,166,58,.35)"><span style="font:900 26px 'Noto Sans JP';color:#0a0a0a;background:#d4a63a;padding:2px 12px;flex:none">優勝</span><span style="font:700 28px 'Noto Sans JP';color:#e8c56a;flex:none">${e}</span><b style="font:900 32px 'Noto Sans JP';color:#fff">${br(n)}</b></div>`).join('')}</div>
</div>
<p class="cta" style="color:#e8c56a">${spec.cta || ''}</p><img class="logo" src="${T.logo}">`,

  // 中止・延期・時間変更など急ぎの知らせ：オレンジ地＋大きな「!」の円＋特大見出し
  alert: () => `<div style="position:absolute;inset:0;background:#ea580c"></div>
<div style="position:absolute;right:-140px;top:-140px;width:620px;height:620px;border-radius:50%;background:#c2410c"></div>
<div style="position:absolute;right:70px;top:110px;width:220px;height:220px;border-radius:50%;background:#fff;color:#ea580c;display:grid;place-items:center;font:800 190px/1 Barlow">!</div>
${pageNo(1, '#ea580c', '#fff')}
<div style="position:absolute;left:66px;top:120px;right:66px">
  <div class="lbl" style="color:#fed7aa"><i style="background:#fff"></i>${T.word} · TOTTORI TENNIS</div>
  <p style="margin-top:34px;font:700 36px/1.4 'Noto Sans JP';color:#fff;max-width:640px">${br(spec.title)}</p>
  <p style="margin-top:40px;font:900 ${spec.headlineSize || 104}px/1.2 'Noto Sans JP';color:#fff">${br(spec.headline)}</p>
</div>
<div style="position:absolute;left:52px;right:52px;top:${spec.cardTop || 800}px;background:#fff;color:#111;padding:24px 34px;font:500 34px 'Noto Sans JP'">
  ${spec.body ? `<p style="font:700 32px/1.6 'Noto Sans JP';padding:10px 14px">${br(spec.body)}</p>` : ''}
  ${rowsHtml(spec.rows, '#ea580c', '#eee', '#666')}
</div>
<p class="cta" style="color:#fff">${spec.cta || ''}</p><img class="logo" src="${T.logo}">`,

  // 一般のお知らせ・落とし物など：淡い緑地＋角丸のカード（他の型は角ばっているので形で区別）
  info: () => `<div style="position:absolute;inset:0;background:#e7f0ee"></div>
<div style="position:absolute;left:-120px;bottom:-160px;width:560px;height:560px;border-radius:50%;border:70px solid #cfe3df"></div>
${pageNo(1, '#fff', '#0f766e;border-radius:999px')}
<div style="position:absolute;left:66px;top:120px;right:66px">
  <div class="lbl" style="color:#0f766e"><i style="background:#0f766e;border-radius:4px"></i>${T.word} · TOTTORI TENNIS</div>
  ${spec.tag ? `<div style="margin-top:34px;display:inline-block;background:#0f766e;color:#fff;border-radius:999px;padding:10px 34px;font:900 38px 'Noto Sans JP';letter-spacing:.15em">${spec.tag}</div>` : ''}
  <p style="margin-top:30px;font:900 ${spec.headlineSize || 80}px/1.25 'Noto Sans JP';color:#0f2f2b">${br(spec.headline)}</p>
  ${spec.title ? `<p style="margin-top:20px;font:700 34px/1.4 'Noto Sans JP';color:#33615a">${br(spec.title)}</p>` : ''}
</div>
${spec.photo ? `<img src="${uri(spec.photo)}" style="position:absolute;right:66px;top:${spec.photoTop || 120}px;width:300px;height:300px;object-fit:cover;border-radius:40px;border:8px solid #fff;box-shadow:0 10px 30px rgba(0,0,0,.12)">` : ''}
<div style="position:absolute;left:52px;right:52px;top:${spec.cardTop || 760}px;background:#fff;border-radius:36px;padding:26px 38px;font:500 34px 'Noto Sans JP';color:#0f2f2b;box-shadow:0 10px 30px rgba(15,47,43,.08)">
  ${spec.body ? `<p style="font:700 32px/1.6 'Noto Sans JP';padding:10px 14px">${br(spec.body)}</p>` : ''}
  ${rowsHtml(spec.rows, '#0f766e;border-radius:50%', '#e5ece9', '#5b7a75')}
</div>
<p class="cta" style="color:#0f766e">${spec.cta || ''}</p><img class="logo" src="${T.logo}">`,

  // 動画公開：濃いグレー地＋16:9 のサムネイルと赤い再生ボタン
  video: () => `<div style="position:absolute;inset:0;background:#18181b"></div>
<div style="position:absolute;left:0;right:0;top:0;height:12px;background:#ef4444"></div>
${pageNo(1, '#fff', '#ef4444')}
${titleBlock('#fff', '#fca5a5', '#ef4444')}
<div style="position:absolute;left:66px;right:66px;top:${spec.title && spec.title.includes('\n') ? 500 : 420}px;aspect-ratio:16/9;background:#000 ${spec.photo ? `url(${uri(spec.photo)}) center/cover` : ''};border-radius:18px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.6)">
  <div style="position:absolute;inset:0;background:rgba(0,0,0,.25)"></div>
  <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:170px;height:120px;border-radius:30px;background:#ef4444;display:grid;place-items:center"><div style="width:0;height:0;border-left:56px solid #fff;border-top:34px solid transparent;border-bottom:34px solid transparent;margin-left:12px"></div></div>
</div>
<div style="position:absolute;left:66px;right:66px;top:${(spec.title && spec.title.includes('\n') ? 500 : 420) + 590}px">
  <div style="display:inline-block;background:#ef4444;color:#fff;padding:10px 30px;font:900 44px 'Noto Sans JP';letter-spacing:.15em">${spec.headline || '動画公開'}</div>
  <p style="margin-top:20px;font:700 30px/1.6 'Noto Sans JP';color:#e4e4e7">${br(spec.body || '')}</p>
</div>
<img class="logo" src="${T.logo}">`,
};

// ── 2枚目以降（ドロー・結果表など）：上の帯の色だけ種類に合わせる ──
const slide = (s, k) => `<div style="position:absolute;inset:0;background:#fff"></div>
${pageNo(k + 2, '#111', '#fff;border:1px solid #e5e7eb')}
<div style="position:absolute;left:0;top:0;right:0;height:210px;background:${T.bar};color:${T.barInk};padding:56px 60px 0">
  <div class="lbl" style="font-size:22px;color:${T.sub}"><i style="width:44px;background:${T.type === 'update' ? '#facc15' : T.accent === '#fff' ? '#fff' : T.accent}"></i>${T.word} ${k + 1}</div>
  <p style="margin-top:14px;font:900 56px 'Noto Sans JP'">${s.title}</p>
</div>
<div style="position:absolute;left:0;right:0;top:210px;height:8px;background:${spec.type === 'update' ? '#facc15' : spec.type === 'entry' ? '#d8232a' : T.accent === '#fff' ? '#ea580c' : T.accent}"></div>
${s.sub ? `<p style="position:absolute;left:60px;top:244px;font:700 28px 'Noto Sans JP';color:${spec.type === 'update' ? '#a16207' : spec.type === 'entry' ? '#d8232a' : spec.type === 'draw' ? '#0369a1' : spec.type === 'result' ? '#a07a1f' : spec.type === 'info' ? '#0f766e' : spec.type === 'alert' ? '#ea580c' : '#ef4444'}">${s.sub}</p>` : ''}
<div style="position:absolute;left:30px;right:30px;top:${s.sub ? 300 : 250}px;bottom:120px;display:flex;align-items:center;justify-content:center"><img src="${uri(s.image)}" style="max-width:100%;max-height:100%;object-fit:contain"></div>
<p style="position:absolute;left:60px;bottom:48px;font:500 24px 'Noto Sans JP';color:#555">${spec.footer || ''}</p>
<img src="${LOGO}" style="position:absolute;right:60px;bottom:38px;height:46px">`;

// ── ストーリーズ：フィードの各ページを種類の色の台紙に載せる ──
const story = (img, i) => `${FONTS}<style>*{margin:0;padding:0;box-sizing:border-box}body{width:1080px;height:1920px;background:${{ entry: '#111', alert: '#9a3412', draw: '#071629', result: '#000' }[spec.type] || T.bg};font-family:'Noto Sans JP';color:${['update', 'info'].includes(spec.type) ? '#111' : '#fff'};position:relative;overflow:hidden}</style>
<div style="position:absolute;left:0;right:0;top:0;height:12px;background:${spec.type === 'entry' ? '#d8232a' : spec.type === 'update' ? '#111' : T.accent}"></div>
<div style="position:absolute;left:60px;top:150px;right:60px">
  <div style="display:flex;align-items:center;gap:14px;font:700 26px Barlow;letter-spacing:.3em;opacity:.85"><span style="width:50px;height:4px;background:currentColor"></span>${T.word} ${N > 1 ? `${i + 1}/${N}` : ''}</div>
  <p style="margin-top:14px;font:900 50px/1.3 'Noto Sans JP'">${br(spec.storyTitle || spec.title.replace(/\n/g, ''))}</p>
</div>
<img src="${img}" style="position:absolute;left:40px;top:${1920 / 2 - 1350 * 1000 / 1080 / 2 + 40}px;width:1000px;border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.35)">
${(spec.storyNote || []).map((t, j) => `<p style="position:absolute;left:0;right:0;bottom:${170 - j * 60}px;text-align:center;font:700 ${j ? 28 : 34}px 'Noto Sans JP';opacity:${j ? .8 : 1}">${t}</p>`).join('')}`;

(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  const shoot = async (html, file, h) => {
    await pg.setViewportSize({ width: 1080, height: h });
    await pg.setContent(`<!doctype html><html><head><meta charset="utf-8"></head><body>${html}</body></html>`, { waitUntil: 'networkidle' });
    await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(250);
    await pg.screenshot({ path: file, type: 'jpeg', quality: 92 });
  };
  const feeds = [];
  const pages = [BASE + COVER[spec.type](), ...slides.map((s, k) => BASE + slide(s, k))];
  for (let i = 0; i < pages.length; i++) {
    const f = path.join(outDir, `feed-${String(i + 1).padStart(2, '0')}.jpg`);
    await shoot(pages[i], f, 1350); feeds.push(f);
  }
  if (spec.story !== false) {
    for (let i = 0; i < feeds.length; i++) {
      const img = 'data:image/jpeg;base64,' + fs.readFileSync(feeds[i]).toString('base64');
      await shoot(story(img, i), path.join(outDir, `story-${String(i + 1).padStart(2, '0')}.jpg`), 1920);
    }
  }
  await b.close();
  console.log(`${spec.type}: feed ${feeds.length} / story ${spec.story === false ? 0 : feeds.length} → ${outDir}`);
})();
