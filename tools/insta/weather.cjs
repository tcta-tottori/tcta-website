// 大会当日の会場の天気（インスタのストーリーズ 1080×1920）：写真を全面に敷き、時間ごとの予報をグラフで見せる。
//   node tools/insta/weather.cjs <spec.json> <出力フォルダ>   → story-weather.jpg
//
// spec:
//   title    "鳥大オープン"            大会名            venue  "鳥取大学テニスコート"
//   date     { y, m, d, w: "日" }       photo  背景の写真（spec からの相対／絶対）
//   lat, lon 会場の位置（MET Norway の1時間ごとの予報を取る）
//   jma      "310010"                   気象庁の府県・地点の予報（鳥取県東部＝310010。天気・3時間ごとの気温・最高気温・風の幅）
//   from, to 8, 17                      グラフに出す時刻         start  10（試合開始。グラフに点線）
//   summary  "雨 のち くもり"           大きな一言（省略すると気象庁の天気から作る）
//   sub      "昼前まで雷の所も・西風強め"
//   pops     "80→60%"                   降水確率（気象庁の府県予報から）
//   comment  "冷たい雨と強めの西風。…"  下のひとこと
//   rain     true / false               雨の演出（省略すると雨の予報なら付く）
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
const y = spec.date.y || new Date().getFullYear();
const DAY = `${y}-${String(spec.date.m).padStart(2, '0')}-${String(spec.date.d).padStart(2, '0')}`;
const FROM = spec.from ?? 8, TO = spec.to ?? 17;
const jst = (iso) => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString();

// MET Norway（ノルウェー気象研究所）：1時間ごとの気温・降水量・風
async function fetchMet() {
  const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${spec.lat}&lon=${spec.lon}`, { headers: { 'User-Agent': 'tennis-weather-card/1.0' } });
  if (!r.ok) throw new Error('met.no ' + r.status);
  const d = await r.json();
  return d.properties.timeseries.map((t) => {
    const j = jst(t.time); const i = t.data.instant.details; const n = t.data.next_1_hours || {};
    return { day: j.slice(0, 10), h: +j.slice(11, 13), sym: n.summary?.symbol_code || 'cloudy', t: i.air_temperature, mm: n.details?.precipitation_amount ?? 0, ws: i.wind_speed, wd: i.wind_from_direction };
  }).filter((x) => x.day === DAY && x.h >= FROM && x.h <= TO);
}
// 気象庁：地点の3時間ごとの気温・最高気温、府県の3時間ごとの天気・風（向きと幅）
async function fetchJma() {
  if (!spec.jma) return null;
  const r = await fetch(`https://www.jma.go.jp/bosai/jmatile/data/wdist/VPFD/${spec.jma}.json`);
  if (!r.ok) return null;
  const d = await r.json();
  const p = d.pointTimeSeries, a = d.areaTimeSeries;
  const pt = p.timeDefines.map((t, k) => ({ j: jst(t.dateTime), t: p.temperature[k], max: p.maxTemperature[k] }));
  const ar = a.timeDefines.map((t, k) => ({ j: jst(t.dateTime), w: a.weather[k], wind: a.wind[k] }));
  return {
    office: d.publishingOffice, report: jst(d.reportDateTime), point: p.pointNameJP,
    temps: pt.filter((x) => x.j.startsWith(DAY) && x.t !== '' && x.t != null).map((x) => ({ h: +x.j.slice(11, 13), t: +x.t })),
    max: pt.filter((x) => x.j.startsWith(DAY)).map((x) => x.max).find((v) => v !== '' && v != null),
    area: ar.filter((x) => x.j.startsWith(DAY)).map((x) => ({ h: +x.j.slice(11, 13), w: x.w, dir: x.wind?.direction, range: (x.wind?.range || '').split(' ').map(Number) })),
  };
}

// 天気のアイコン（白の線画）
const iconBody = (sym) => {
  const s = sym.replace(/_(day|night|polartwilight)$/, '');
  const sun = '<circle cx="50" cy="44" r="16" fill="#fde047"/><g stroke="#fde047" stroke-width="5" stroke-linecap="round">' +
    [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<line x1="50" y1="14" x2="50" y2="22" transform="rotate(${a} 50 44)"/>`).join('') + '</g>';
  const cloud = (fill) => `<path d="M28 70 h46 a14 14 0 0 0 0 -28 a20 20 0 0 0 -38 -4 a13 13 0 0 0 -8 32z" fill="${fill}"/>`;
  const outline = '<path d="M28 70 h46 a14 14 0 0 0 0 -28 a20 20 0 0 0 -38 -4 a13 13 0 0 0 -8 32z" fill="none" stroke="#fff" stroke-width="5"/>';
  const drops = (n) => Array.from({ length: n }, (_, k) => `<line x1="${36 + k * 12}" y1="80" x2="${31 + k * 12}" y2="93" stroke="#7dd3fc" stroke-width="5" stroke-linecap="round"/>`).join('');
  const bolt = '<path d="M62 74 l-9 13 h8 l-5 13 l15 -18 h-8 l5 -8z" fill="#fde047"/>';
  if (/clearsky/.test(s)) return sun;
  if (/fair|partlycloudy/.test(s) && !/rain|snow|sleet/.test(s)) return `<g transform="translate(10 -8) scale(.8)">${sun}</g>${cloud('#fff')}`;
  if (/thunder/.test(s)) return outline + drops(2) + bolt;
  if (/heavyrain/.test(s)) return cloud('#94a3b8') + drops(4);
  if (/rain|showers/.test(s)) return outline + drops(/light/.test(s) ? 2 : 3);
  if (/snow|sleet/.test(s)) return outline + '<g fill="#fff">' + [38, 52, 66].map((x) => `<circle cx="${x}" cy="88" r="4"/>`).join('') + '</g>';
  return outline;
};
const icon = (sym, size) => `<svg viewBox="0 0 100 100" width="${size}" height="${size}">${iconBody(sym)}</svg>`;

// なめらかな曲線（Catmull-Rom → ベジェ）
const smooth = (P) => P.map((p, i) => {
  if (!i) return `M${p[0]},${p[1]}`;
  const p0 = P[i - 2] || P[i - 1], p1 = P[i - 1], p3 = P[i + 1] || p;
  return `C${p1[0] + (p[0] - p0[0]) / 6},${p1[1] + (p[1] - p0[1]) / 6} ${p[0] - (p3[0] - p1[0]) / 6},${p[1] - (p3[1] - p1[1]) / 6} ${p[0]},${p[1]}`;
}).join(' ');
// 気温の色（寒い＝青 → 暖かい＝オレンジ）
const tColor = (t) => { const k = Math.max(0, Math.min(1, t / 25)); const c = (a, b) => Math.round(a + (b - a) * k); return `rgb(${c(125, 253)},${c(211, 164)},${c(252, 92)})`; };

(async () => {
  const [met, jma] = await Promise.all([spec.hours ? spec.hours : fetchMet(), fetchJma()]);
  if (!met.length) { console.error('その日の時間ごとの予報が見つからない'); process.exit(1); }
  // 気温：MET の1時間ごとの推移を、気象庁の3時間ごとの気温に合わせて補正する（気象庁の時刻は ◎）
  const jt = (jma?.temps || []).filter((x) => met.some((m) => m.h === x.h) || true);
  const d = jt.map((x) => { const m = met.find((z) => z.h === x.h); return m ? { h: x.h, b: x.t - m.t } : null; }).filter(Boolean);
  const bias = (h) => {
    if (!d.length) return 0;
    if (h <= d[0].h) return d[0].b; if (h >= d[d.length - 1].h) return d[d.length - 1].b;
    for (let k = 0; k < d.length - 1; k++) if (h >= d[k].h && h <= d[k + 1].h) return d[k].b + (d[k + 1].b - d[k].b) * (h - d[k].h) / (d[k + 1].h - d[k].h);
    return 0;
  };
  const hours = met.map((x) => ({ ...x, T: Math.round((x.t + bias(x.h)) * 10) / 10, jmaPt: d.some((j) => j.h === x.h) }));
  const n = hours.length;
  const tHi = Math.round(Math.max(...hours.map((x) => x.T)));
  const tLo = Math.round(Math.min(...hours.map((x) => x.T)));
  const rainy = spec.rain ?? (hours.some((x) => x.mm >= 0.3) || /雨/.test(spec.summary || ''));
  const summary = spec.summary || (jma ? [...new Set(jma.area.filter((a) => a.h >= 6 && a.h < 18).map((a) => a.w))].join(' のち ') : '');
  const mmTop = Math.max(...hours.map((z) => z.mm));
  const mainSym = hours.find((x) => x.mm === mmTop)?.sym || hours[0].sym;

  // ---- グラフの寸法 ----
  const CW = 1000, L = 40, R = 40, step = (CW - L - R) / n, cx = (k) => L + step * (k + 0.5);
  const T_TOP = 80, T_BOT = 210, tMin = Math.floor(Math.min(...hours.map((x) => x.T))) - 1, tMax = Math.ceil(Math.max(...hours.map((x) => x.T))) + 1;
  const ty = (t) => T_BOT - (t - tMin) / Math.max(1, tMax - tMin) * (T_BOT - T_TOP);
  const P = hours.map((x, k) => [cx(k), ty(x.T)]);
  const R_BASE = 380, R_H = 100, mmMax = Math.max(2, mmTop);
  const W_TOP = 450, W_BOT = 560, WMAX = 15, wy = (v) => W_BOT - Math.min(1, v / WMAX) * (W_BOT - W_TOP);
  const wCol = (v) => Math.round(v) >= 10 ? '#fb923c' : Math.round(v) >= 7 ? '#facc15' : '#e5e7eb';
  const startK = spec.start != null ? hours.findIndex((x) => x.h === spec.start) : -1;
  const grad = hours.map((x, k) => `<stop offset="${(k / Math.max(1, n - 1) * 100).toFixed(1)}%" stop-color="${tColor(x.T)}"/>`).join('');
  const bands = (jma?.area || []).filter((a) => a.range.length === 2 && a.range.every((v) => !isNaN(v))).map((a) => {
    const ks = hours.map((x, k) => (x.h >= a.h && x.h < a.h + 3 ? k : -1)).filter((k) => k >= 0); if (!ks.length) return '';
    const x0 = cx(ks[0]) - step / 2 + 3, x1 = cx(ks[ks.length - 1]) + step / 2 - 3;
    return `<rect x="${x0}" y="${wy(a.range[1])}" width="${x1 - x0}" height="${Math.max(6, wy(a.range[0]) - wy(a.range[1]))}" rx="6" fill="rgba(250,204,21,.12)" stroke="rgba(250,204,21,.55)" stroke-width="2" stroke-dasharray="6 5"/>`;
  }).join('');

  const chart = `<svg viewBox="0 0 ${CW} 700" width="${CW}" height="700">
  <defs>
    <linearGradient id="tl" x1="0" y1="0" x2="1" y2="0">${grad}</linearGradient>
    <linearGradient id="ta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fb7185" stop-opacity=".32"/><stop offset="1" stop-color="#fb7185" stop-opacity="0"/></linearGradient>
    <linearGradient id="rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient>
    <linearGradient id="rbw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b8db3"/><stop offset="1" stop-color="#3b6e94"/></linearGradient>
  </defs>
  ${startK >= 0 ? `<rect x="${cx(startK) - step / 2}" y="14" width="${CW - R - (cx(startK) - step / 2)}" height="566" fill="rgba(255,255,255,.04)" rx="10"/>
    <line x1="${cx(startK) - step / 2}" y1="14" x2="${cx(startK) - step / 2}" y2="580" stroke="#fde047" stroke-width="2.5" stroke-dasharray="7 7"/>
    <text x="${cx(startK) - step / 2 + 10}" y="36" fill="#fde047" font-family="Noto Sans JP" font-weight="900" font-size="20">試合開始 ${spec.start}:00</text>` : ''}
  <path d="${smooth(P)} L${cx(n - 1)},${T_BOT + 80} L${cx(0)},${T_BOT + 80}Z" fill="url(#ta)"/>
  <path d="${smooth(P)}" fill="none" stroke="url(#tl)" stroke-width="6" stroke-linecap="round"/>
  ${hours.map((x, k) => `${x.jmaPt ? `<circle cx="${cx(k)}" cy="${ty(x.T)}" r="14" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.5"/>` : ''}
    <circle cx="${cx(k)}" cy="${ty(x.T)}" r="6.5" fill="#fff"/>
    <text x="${cx(k)}" y="${ty(x.T) - 24}" text-anchor="middle" fill="#fff" font-family="Barlow" font-weight="700" font-size="34">${Math.round(x.T)}<tspan font-size="20" dy="-12">°</tspan></text>`).join('')}
  ${hours.map((x, k) => { const wet = x.mm >= 0.1, h = wet ? Math.max(8, x.mm / mmMax * R_H) : 0, w = step * 0.48;
    return `${wet ? `<rect x="${cx(k) - w / 2}" y="${R_BASE - h}" width="${w}" height="${h}" rx="5" fill="url(#${x.mm === mmTop ? 'rb' : 'rbw'})"/>` : ''}
    <text x="${cx(k)}" y="${R_BASE - h - 10}" text-anchor="middle" fill="${wet ? '#e0f2fe' : 'rgba(255,255,255,.35)'}" font-family="Barlow" font-weight="700" font-size="${wet ? 24 : 20}">${wet ? (Math.round(x.mm * 10) / 10).toFixed(1) : '0'}</text>`; }).join('')}
  <line x1="${L - 10}" y1="${R_BASE}" x2="${CW - R + 10}" y2="${R_BASE}" stroke="rgba(255,255,255,.4)" stroke-width="2"/>
  ${hours.map((x, k) => `<circle cx="${cx(k)}" cy="${R_BASE}" r="4" fill="#fff"/>
    <text x="${cx(k)}" y="${R_BASE + 42}" text-anchor="middle" fill="#fff" font-family="Barlow" font-weight="800" font-size="32">${x.h}<tspan font-family="Noto Sans JP" font-weight="700" font-size="17" fill-opacity=".75">時</tspan></text>`).join('')}
  ${bands}
  ${hours.map((x, k) => `<rect x="${cx(k) - 5}" y="${W_TOP}" width="10" height="${W_BOT - W_TOP}" rx="5" fill="rgba(255,255,255,.12)"/>
    <rect x="${cx(k) - 5}" y="${wy(x.ws)}" width="10" height="${W_BOT - wy(x.ws)}" rx="5" fill="${wCol(x.ws)}"/>
    <text x="${cx(k)}" y="${W_BOT + 46}" text-anchor="middle" fill="${Math.round(x.ws) >= 7 ? wCol(x.ws) : '#fff'}" font-family="Barlow" font-weight="800" font-size="38">${Math.round(x.ws)}</text>
    <g transform="translate(${cx(k)} ${W_BOT + 78}) rotate(${(x.wd + 180) % 360})"><path d="M0 -13 L9 -1 L3 -1 L3 12 L-3 12 L-3 -1 L-9 -1z" fill="#fff"/></g>
    <text x="${cx(k)}" y="${W_BOT + 122}" text-anchor="middle" fill="#fff" fill-opacity=".8" font-family="Noto Sans JP" font-weight="700" font-size="18">${DIR16[Math.round(x.wd / 22.5) % 16]}</text>`).join('')}
</svg>`;

  // 雨の演出（細い斜めの筋と、ガラスに付いたしずく）
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rainFx = rainy ? `<svg class="fx" viewBox="0 0 1080 1920" width="1080" height="1920">
    ${Array.from({ length: 140 }, () => { const x = rnd() * 1200 - 60, yy = rnd() * 1920, l = 30 + rnd() * 60; return `<line x1="${x}" y1="${yy}" x2="${x - l * 0.22}" y2="${yy + l}" stroke="#fff" stroke-opacity="${0.08 + rnd() * 0.18}" stroke-width="${1 + rnd() * 1.5}"/>`; }).join('')}
    ${Array.from({ length: 26 }, () => { const x = 640 + rnd() * 440, yy = 260 + rnd() * 380, r = 5 + rnd() * 11; return `<g opacity="${0.5 + rnd() * 0.4}"><circle cx="${x}" cy="${yy}" r="${r}" fill="rgba(255,255,255,.18)" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/><circle cx="${x - r * 0.35}" cy="${yy - r * 0.35}" r="${r * 0.28}" fill="rgba(255,255,255,.85)"/></g>`; }).join('')}
  </svg>` : '';

  const wk = WEEK[spec.date.w] || '';
  const reportStr = jma ? `${+jma.report.slice(5, 7)}/${+jma.report.slice(8, 10)} ${+jma.report.slice(11, 13)}時発表` : '';
  const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@500;700;900&family=Barlow:wght@500;600;700;800&display=swap" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;position:relative;overflow:hidden;font-family:'Noto Sans JP';color:#fff;background:#0b1220}
.bg{position:absolute;inset:0;background:url(${uri(spec.photo)}) center 40%/cover;filter:saturate(.75) brightness(.9)}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,16,28,.82) 0%,rgba(10,16,28,.45) 22%,rgba(10,16,28,.25) 36%,rgba(10,16,28,.70) 40%,rgba(9,14,24,.93) 50%,rgba(8,12,22,.97) 100%)}
.fx{position:absolute;inset:0}
.top{position:absolute;left:64px;right:64px;top:110px}
.lbl{display:flex;align-items:center;gap:12px;font:600 24px Barlow;letter-spacing:.34em;opacity:.9}.lbl i{width:12px;height:12px;background:#d8232a}
.date{margin-top:22px;display:flex;align-items:flex-end;gap:18px}
.date b{font:500 168px/0.86 Barlow;letter-spacing:-.01em}.date span{font:600 42px/1 Barlow;letter-spacing:.14em;padding-bottom:10px;opacity:.9}
.h1{margin-top:34px;font:900 64px/1.2 'Noto Sans JP';text-shadow:0 4px 20px rgba(0,0,0,.35)}
.h2{margin-top:14px;font:500 30px 'Noto Sans JP';opacity:.85}
.sum{position:absolute;left:56px;right:56px;top:790px;display:flex;align-items:center;gap:22px}
.sum .tx{flex:1}.sum h3{font:900 54px/1.15 'Noto Sans JP';letter-spacing:.04em}.sum p{margin-top:8px;font:700 26px 'Noto Sans JP';opacity:.85}
.sum .tp{text-align:right}.sum .tp b{font:600 84px/1 Barlow}.sum .tp .hi{color:#fb7185}.sum .tp .lo{color:#7dd3fc}.sum .tp .sl{color:rgba(255,255,255,.5);margin:0 6px}
.sum .tp p{margin-top:10px;font:700 22px 'Noto Sans JP';opacity:.8;white-space:nowrap}
.leg{position:absolute;left:56px;right:56px;top:968px;display:flex;align-items:center;gap:22px;font:900 24px 'Noto Sans JP';letter-spacing:.12em;white-space:nowrap}
.leg span{display:flex;align-items:center;gap:8px}.leg u{text-decoration:none;font:600 15px Barlow;letter-spacing:.04em;border:1px solid rgba(255,255,255,.4);border-radius:4px;padding:2px 7px;opacity:.85}
.leg .t{color:#fff}.leg .r{color:#7dd3fc}.leg .w{color:#facc15}
.leg .b{font:700 17px 'Noto Sans JP';color:#facc15;letter-spacing:0;margin-left:auto}.leg .b i{width:26px;height:12px;border:2px dashed rgba(250,204,21,.7);background:rgba(250,204,21,.15);border-radius:3px;display:inline-block}
.chart{position:absolute;left:40px;top:1004px}
.cmt{position:absolute;left:64px;right:64px;top:1700px;display:flex;gap:14px;align-items:flex-start;font:700 28px/1.5 'Noto Sans JP';padding-top:20px;border-top:1px solid rgba(255,255,255,.2)}
.cmt i{flex:none;width:12px;height:12px;background:#d8232a;margin-top:16px}
.src{position:absolute;left:64px;right:250px;bottom:28px;font:500 15px/1.6 'Noto Sans JP';opacity:.62}.src b{font-weight:700}
.logo{position:absolute;right:64px;bottom:34px;height:46px;opacity:.9}
</style></head><body>
<div class="bg"></div><div class="shade"></div>${rainFx}
<div class="top">
  <div class="lbl"><i></i>WEATHER FORECAST</div>
  <div class="date"><b>${spec.date.m}.${spec.date.d}</b><span>${wk}</span></div>
  <div class="h1">今日の会場の天気</div>
  <div class="h2">${spec.title}${spec.venue ? `／${spec.venue}` : ''}</div>
</div>
<div class="sum">
  ${icon(mainSym, 110)}
  <div class="tx"><h3>${summary}</h3>${spec.sub ? `<p>${spec.sub}</p>` : ''}</div>
  <div class="tp"><b class="hi">${tHi}°</b><b class="sl">/</b><b class="lo">${tLo}°</b><p>${FROM}〜${TO}時の最高 / 最低</p>${spec.pops ? `<p>降水確率 ${spec.pops}</p>` : ''}</div>
</div>
<div class="leg"><span class="t">気温 ℃<u>${jma ? '気象庁+MET' : 'MET'}</u></span><span class="r">降水量 mm<u>MET</u></span><span class="w">風速 m/s<u>MET</u></span>${jma ? '<span class="b"><i></i>気象庁の風の幅</span>' : ''}</div>
<div class="chart">${chart}</div>
${spec.comment ? `<div class="cmt"><i></i><span>${spec.comment}</span></div>` : ''}
<div class="src"><b>データ取得先</b><br>${jma ? `気象庁（${jma.office} ${reportStr}）：天気・3時間ごとの気温（◎の時刻）・風の幅${spec.pops ? '・降水確率' : ''}<br>` : ''}MET Norway（ノルウェー気象研究所）：1時間ごとの降水量・風速・気温の推移</div>
<img class="logo" src="${uri('public/assets/img/logo-white.png')}">
</body></html>`;
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await pg.setContent(html, { waitUntil: 'networkidle' });
  await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
  const out = path.join(outDir, 'story-weather.jpg');
  await pg.screenshot({ path: out, type: 'jpeg', quality: 92 });
  await b.close();
  console.log('weather:', n, '時間', jma ? `（気象庁 ${reportStr}）` : '', '→', out);
})();
