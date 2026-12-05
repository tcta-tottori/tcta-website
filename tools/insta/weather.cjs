// 大会当日の天気予報（インスタのストーリーズ 1080×1920）：写真を全面に敷き、時間ごとの天気・気温・雨・風を並べる。
//   node tools/insta/weather.cjs <spec.json> <出力フォルダ>
//   → story-weather.jpg
// spec: { title: "鳥大オープン", date: {m,d,w}, venue, photo: "写真のパス（spec からの相対／絶対）",
//         lat, lon（時間ごとの予報をここで取りに行く。hours を書けば取りに行かない）, from: 8, to: 17,
//         summary: "雨 時々 くもり（所により雷）", pops: [["午前","60%"],["午後","80%"]]（気象庁の府県予報から）,
//         start: 10（試合開始の時刻。グラフに点線を引く）, notes: ["受付 9:00〜／試合開始 10:00"], source: "気象庁 12/6 5時発表・yr.no（ノルウェー気象局）" }
// hours: [{ h: 8, sym: "rain", t: 17.2, mm: 3.8, ws: 8.9, wd: 236 }]
//   sym は yr.no の symbol_code（clearsky / fair / partlycloudy / cloudy / lightrain / rain / heavyrain / …thunder / snow …）
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const [specPath, outDir] = process.argv.slice(2);
if (!specPath || !outDir) { console.error('usage: node tools/insta/weather.cjs <spec.json> <outdir>'); process.exit(1); }
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const specDir = path.dirname(path.resolve(specPath));
fs.mkdirSync(outDir, { recursive: true });
const uri = (p) => {
  const f = path.isAbsolute(p) ? p : fs.existsSync(path.join(specDir, p)) ? path.join(specDir, p) : path.join(ROOT, p);
  const ext = path.extname(f).slice(1).toLowerCase();
  return `data:image/${{ jpg: 'jpeg', jpeg: 'jpeg', png: 'png', webp: 'webp' }[ext] || 'png'};base64,${fs.readFileSync(f).toString('base64')}`;
};
const WEEK = { 日: 'SUN', 月: 'MON', 火: 'TUE', 水: 'WED', 木: 'THU', 金: 'FRI', 土: 'SAT' };
const DIR16 = ['北', '北北東', '北東', '東北東', '東', '東南東', '南東', '南南東', '南', '南南西', '南西', '西南西', '西', '西北西', '北西', '北北西'];

// yr.no（ノルウェー気象局）の時間ごとの予報を取る
async function fetchHours() {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${spec.lat}&lon=${spec.lon}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'tennis-weather-card/1.0' } });
  if (!r.ok) throw new Error('met.no ' + r.status);
  const d = await r.json();
  const y = spec.date.y || new Date().getFullYear();
  const day = `${y}-${String(spec.date.m).padStart(2, '0')}-${String(spec.date.d).padStart(2, '0')}`;
  return d.properties.timeseries.map((t) => {
    const jst = new Date(new Date(t.time).getTime() + 9 * 3600e3).toISOString();
    const i = t.data.instant.details; const n = t.data.next_1_hours || {};
    return { day: jst.slice(0, 10), h: +jst.slice(11, 13), sym: n.summary?.symbol_code || 'cloudy', t: i.air_temperature, mm: n.details?.precipitation_amount ?? 0, ws: i.wind_speed, wd: i.wind_from_direction };
  }).filter((x) => x.day === day && x.h >= (spec.from ?? 8) && x.h <= (spec.to ?? 17));
}

// 天気のアイコン（白の線画）
const icon = (sym) => {
  const s = sym.replace(/_(day|night|polartwilight)$/, '');
  const sun = '<circle cx="50" cy="44" r="16" fill="#fde047"/><g stroke="#fde047" stroke-width="5" stroke-linecap="round">' +
    [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<line x1="50" y1="14" x2="50" y2="22" transform="rotate(${a} 50 44)"/>`).join('') + '</g>';
  const cloud = (dark) => `<path d="M28 70 h46 a14 14 0 0 0 0 -28 a20 20 0 0 0 -38 -4 a13 13 0 0 0 -8 32z" fill="${dark ? '#94a3b8' : '#fff'}"/>`;
  const drops = (n) => Array.from({ length: n }, (_, k) => `<line x1="${36 + k * 12}" y1="78" x2="${31 + k * 12}" y2="92" stroke="#7dd3fc" stroke-width="5" stroke-linecap="round"/>`).join('');
  const bolt = '<path d="M54 70 l-10 14 h9 l-5 14 l16 -20 h-9 l6 -8z" fill="#fde047"/>';
  let g;
  if (/clearsky/.test(s)) g = sun;
  else if (/fair|partlycloudy/.test(s) && !/rain|snow|sleet/.test(s)) g = `<g transform="translate(10 -8) scale(.8)">${sun}</g>${cloud(false)}`;
  else if (/thunder/.test(s)) g = cloud(true) + bolt;
  else if (/heavyrain/.test(s)) g = cloud(true) + drops(4);
  else if (/lightrain|showers/.test(s) && /rain/.test(s)) g = cloud(false) + drops(2);
  else if (/rain/.test(s)) g = cloud(true) + drops(3);
  else if (/snow|sleet/.test(s)) g = cloud(false) + '<g fill="#fff">' + [38, 52, 66].map((x) => `<circle cx="${x}" cy="86" r="4"/>`).join('') + '</g>';
  else if (/fog/.test(s)) g = '<g stroke="#e2e8f0" stroke-width="6" stroke-linecap="round"><line x1="22" y1="44" x2="78" y2="44"/><line x1="16" y1="58" x2="84" y2="58"/><line x1="24" y1="72" x2="76" y2="72"/></g>';
  else g = cloud(false);
  return `<svg viewBox="0 0 100 100" width="84" height="84">${g}</svg>`;
};
const symJa = (sym) => /thunder/.test(sym) ? '雷雨' : /heavyrain/.test(sym) ? '強い雨' : /lightrain/.test(sym) ? '小雨' : /rain|showers/.test(sym) ? '雨' : /snow/.test(sym) ? '雪' : /sleet/.test(sym) ? 'みぞれ' : /clearsky/.test(sym) ? '晴れ' : /fair|partly/.test(sym) ? '晴れ時々くもり' : /fog/.test(sym) ? '霧' : 'くもり';

(async () => {
  const hours = spec.hours || await fetchHours();
  if (!hours.length) { console.error('その日の時間ごとの予報が見つからない'); process.exit(1); }
  const wk = WEEK[spec.date.w] || '';
  const tMax = Math.max(...hours.map((x) => x.t)), tMin = Math.min(...hours.map((x) => x.t));
  // グラフ：上から 時刻・天気のアイコン／気温の折れ線／1時間の雨量の棒／風（向きの矢印と速さ）
  const CW = 1000, CH = 520, PADX = 24, n = hours.length, step = (CW - PADX * 2) / n;
  const cx = (k) => PADX + step * (k + 0.5);
  const T0 = Math.floor(tMin) - 1, T1 = Math.ceil(tMax) + 1;
  const ty = (t) => 300 - (t - T0) / Math.max(1, T1 - T0) * 120;           // 気温 180〜300
  const mmMax = Math.max(3, ...hours.map((x) => x.mm));
  const BASE = 430, BARH = 100;                                              // 雨量 330〜430
  const by = (mm) => BASE - Math.min(1, mm / mmMax) * BARH;
  const startK = spec.start != null ? hours.findIndex((x) => x.h === spec.start) : -1;
  const pts = hours.map((x, k) => `${cx(k).toFixed(1)},${ty(x.t).toFixed(1)}`);
  const chart = `<svg class="chart" viewBox="0 0 ${CW} ${CH}" width="${CW}" height="${CH}">
    <defs><linearGradient id="ta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fb923c" stop-opacity=".45"/><stop offset="1" stop-color="#fb923c" stop-opacity="0"/></linearGradient>
    <linearGradient id="rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#0284c7"/></linearGradient></defs>
    ${hours.map((x, k) => k % 2 ? `<rect x="${cx(k) - step / 2}" y="0" width="${step}" height="${CH}" fill="rgba(255,255,255,.035)"/>` : '').join('')}
    ${startK >= 0 ? `<line x1="${cx(startK) - step / 2}" y1="150" x2="${cx(startK) - step / 2}" y2="${BASE}" stroke="#fde047" stroke-width="3" stroke-dasharray="8 7"/>
      <text x="${cx(startK) - step / 2 + 8}" y="172" fill="#fde047" font-family="Noto Sans JP" font-weight="900" font-size="20">試合開始</text>` : ''}
    ${hours.map((x, k) => `<text x="${cx(k)}" y="34" text-anchor="middle" fill="#fff" font-family="Barlow" font-weight="800" font-size="32">${x.h}<tspan font-size="17" font-family="Noto Sans JP" font-weight="700" fill-opacity=".8">時</tspan></text>
      <g transform="translate(${cx(k) - 34} 46) scale(.68)">${icon(x.sym).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
      <text x="${cx(k)}" y="132" text-anchor="middle" fill="#fff" fill-opacity=".85" font-family="Noto Sans JP" font-weight="700" font-size="16">${symJa(x.sym)}</text>`).join('')}
    <polygon points="${cx(0)},300 ${pts.join(' ')} ${cx(n - 1)},300" fill="url(#ta)"/>
    <polyline points="${pts.join(' ')}" fill="none" stroke="#fb923c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
    ${hours.map((x, k) => `<circle cx="${cx(k)}" cy="${ty(x.t)}" r="7" fill="#0b1220" stroke="#fdba74" stroke-width="4"/>
      <text x="${cx(k)}" y="${ty(x.t) - 16}" text-anchor="middle" fill="#fdba74" font-family="Barlow" font-weight="800" font-size="30">${Math.round(x.t)}°</text>`).join('')}
    <line x1="${PADX}" y1="${BASE}" x2="${CW - PADX}" y2="${BASE}" stroke="rgba(255,255,255,.35)" stroke-width="2"/>
    ${hours.map((x, k) => { const w = step * 0.56; const wet = x.mm >= 0.1; const h = wet ? Math.max(6, BASE - by(x.mm)) : 0;
      return `${wet ? `<rect x="${cx(k) - w / 2}" y="${BASE - h}" width="${w}" height="${h}" rx="6" fill="url(#rb)"/>` : ''}
      <text x="${cx(k)}" y="${BASE - h - 10}" text-anchor="middle" fill="${wet ? '#7dd3fc' : 'rgba(255,255,255,.4)'}" font-family="Barlow" font-weight="800" font-size="${wet ? 26 : 22}">${wet ? Math.round(x.mm * 10) / 10 : 0}</text>`; }).join('')}
    ${hours.map((x, k) => `<g transform="translate(${cx(k)} 462) rotate(${(x.wd + 180) % 360})"><path d="M0 -17 L11 -3 L3.5 -3 L3.5 16 L-3.5 16 L-3.5 -3 L-11 -3z" fill="#fff"/></g>
      <text x="${cx(k)}" y="506" text-anchor="middle" fill="#fff" font-family="Barlow" font-weight="800" font-size="26">${Math.round(x.ws)}<tspan font-size="15" font-weight="700">m/s</tspan></text>`).join('')}
  </svg>`;
  const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@500;700;900&family=Barlow:wght@600;700;800&family=Barlow+Condensed:wght@700;800&display=swap" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;position:relative;overflow:hidden;font-family:'Noto Sans JP';color:#fff;background:#0b1220}
.bg{position:absolute;inset:0;background:url(${uri(spec.photo)}) center/cover}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,12,24,.78) 0%,rgba(6,12,24,.35) 24%,rgba(6,12,24,.30) 40%,rgba(6,12,24,.80) 58%,rgba(6,12,24,.92) 100%)}
.top{position:absolute;left:64px;right:64px;top:120px}
.lbl{display:flex;align-items:center;gap:14px;font:800 26px Barlow;letter-spacing:.32em}.lbl i{width:46px;height:5px;background:#38bdf8}
.ttl{margin-top:22px;font:900 92px/1.12 'Noto Sans JP';text-shadow:0 4px 24px rgba(0,0,0,.4)}
.date{margin-top:26px;display:flex;align-items:center;gap:18px;font:700 34px 'Noto Sans JP'}
.date b{font:800 64px/1 Barlow;letter-spacing:.02em}.date em{font:800 30px Barlow;font-style:normal;background:#38bdf8;color:#06101f;padding:4px 12px;border-radius:6px;letter-spacing:.1em}
.sum{position:absolute;left:52px;right:52px;top:820px;display:flex;gap:16px;align-items:stretch}
.sum .w{flex:1;background:rgba(255,255,255,.12);border:1.5px solid rgba(255,255,255,.25);border-radius:22px;padding:20px 26px;backdrop-filter:blur(6px)}
.sum .w p{font:600 22px 'Noto Sans JP';opacity:.8}.sum .w h3{margin-top:6px;font:900 36px/1.3 'Noto Sans JP'}
.sum .p{width:150px;background:rgba(56,189,248,.18);border:1.5px solid rgba(125,211,252,.5);border-radius:22px;padding:20px 10px;text-align:center}
.sum .p p{font:700 22px 'Noto Sans JP';opacity:.85}.sum .p h3{margin-top:4px;font:800 50px/1 Barlow}.sum .p h3 small{font-size:26px}
.tbl{position:absolute;left:40px;right:40px;top:1092px;background:rgba(8,15,30,.55);border:1.5px solid rgba(255,255,255,.18);border-radius:26px;padding:16px 0 6px;backdrop-filter:blur(8px)}.chart{display:block;margin:0 auto}
.rowlbl{position:absolute;left:44px;top:1046px;font:700 22px 'Noto Sans JP';opacity:.85;display:flex;gap:18px}
.rowlbl span{display:flex;align-items:center;gap:6px}.rowlbl i{width:14px;height:14px;border-radius:50%;display:inline-block}
.notes{position:absolute;left:64px;right:64px;top:1650px}
.notes p{font:900 38px/1.45 'Noto Sans JP'}.notes p+p{font:700 28px/1.45 'Noto Sans JP';opacity:.9}
.src{position:absolute;left:64px;right:300px;bottom:70px;font:600 20px 'Noto Sans JP';opacity:.65;line-height:1.5}
.logo{position:absolute;right:64px;bottom:78px;height:46px;background:#fff;padding:6px 10px;border-radius:6px}
</style></head><body>
<div class="bg"></div><div class="shade"></div>
<div class="top">
  <div class="lbl"><i></i>WEATHER · TOTTORI TENNIS</div>
  <div class="ttl">${spec.title}<br>きょうの天気</div>
  <div class="date"><b>${spec.date.m}.${spec.date.d}</b><em>${wk}</em><span>${spec.venue || ''}</span></div>
</div>
<div class="sum">
  <div class="w"><p>天気</p><h3>${spec.summary || symJa(hours[0].sym)}</h3></div>
  ${(spec.pops || []).map(([k, v]) => `<div class="p"><p>${k}</p><h3>${String(v).replace('%', '')}<small>%</small></h3></div>`).join('')}
</div>
<div class="rowlbl"><span>時間ごとの予報</span><span><i style="background:#fdba74"></i>気温</span><span><i style="background:#7dd3fc"></i>雨量（mm/時）</span><span><i style="background:#fff"></i>風（向き・速さ）</span></div>
<div class="tbl">${chart}</div>
<div class="notes">${(spec.notes || []).map((t) => `<p>${t}</p>`).join('')}</div>
<img class="logo" src="${uri('public/assets/img/logo.png')}">
<div class="src">${spec.source || '予報：yr.no（ノルウェー気象局）'}</div>
</body></html>`;
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await pg.setContent(html, { waitUntil: 'networkidle' });
  await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
  const out = path.join(outDir, 'story-weather.jpg');
  await pg.screenshot({ path: out, type: 'jpeg', quality: 92 });
  await b.close();
  console.log('weather:', hours.length, '時間 →', out);
})();
