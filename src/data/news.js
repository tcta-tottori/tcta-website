// トップページ「お知らせ」。内容は EmDash の「お知らせ」コレクション（src/lib/cms.js が読む）。
//
// ■ 並び
//   新しいものから順に出す。トップページは上から4件だけを出し、
//   5件目があるときは「まだ続きがある」ことが分かるよう薄く重ねて見せる。
//   VIEW ALL を押すと全件が別画面で開く。
//
// ■ 出す期間
//   日付が見た時点から3ヶ月以内のものだけを出す（VIEW ALL の中も、上部の赤い帯も同じ）。
//   古いものは管理画面に残っていても表には出ないので、消して回らなくてよい。
//   先の日付（予告として先に書いたもの）はそのまま出る。
//   また、NEWS_FROM（2026-10-01）より前のものは出さない（2026年9月までのお知らせは表示しない）。
//
// ■ 分類（管理画面の選択肢）
//   '大会'     … 要項公開、エントリー受付、ドロー発表
//   '結果'     … 大会結果の掲載
//   'ジュニア' … ジュニア向け大会・教室の案内
//   'お知らせ' … 登録案内、役員名簿、規約改定、コート利用連絡
//   ラベルは表には出さないが、あとで絞り込みを付けるときのために残してある。
//
// ■ NEW の付き方
//   日付から1週間（その日を含めて7日間。日本時間の日付で数える）のものに、赤いバッジの NEW が自動で付く。
//   8日目の 0:00（日本時間）に自動で外れる（ページの保存もその時刻で切らす。src/lib/cms.js）。
//   手で付け外しはしない（消し忘れが必ず起きるため）。
//
// ■ 書くときの約束
//   このサイトに載っていないものは、お知らせにも書かない。
//   （例：大会結果は大会のページに入れてから「結果を掲載しました」と書く。先に書かないこと）
//   リンク先は必ずサイト内の実在するページにする（例：event-r8-enetopia.html）。

import { EXTRA_NEWS } from './official-extra.js';
/** トップページに出す件数（スマホ・タブレット）。次の1件は薄く重ねて「続きがある」ことだけ見せ、全部は VIEW ALL の中に出る。
 *  ヘッダーに区画の見出しが出るようになったので、スクロールしても迷わないぶん多めに出す */
export const NEWS_VISIBLE = 5;
/** PC（1024px 以上）でトップページに出す件数（NEWS_VISIBLE より多いぶんはスマホ・タブレットでは隠す .news-pc） */
export const NEWS_VISIBLE_PC = 5;

/** NEW を付ける期間（日）。日付の日を1日目として NEW_DAYS 日目まで */
const NEW_DAYS = 7;

/** お知らせを出す期間（ヶ月）。日付がこれより前のものは表に出ない */
const NEWS_MONTHS = 3;

/** これより前の日付のお知らせは、期間に関係なく出さない（新しいサイトの公開に合わせて、2026年9月までの分は出さないことにした） */
const NEWS_FROM = '2026-10-01';

/** 見た時点から NEWS_MONTHS ヶ月前の日付（'2026-07-22' の形）。これより前のお知らせは出さない */
export function newsCutoff(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth() - NEWS_MONTHS, now.getDate());
  // 月末の日付からの引き算で月をまたいだとき（5/31 → 2/31 = 3/3）は、その月の末日に丸める
  if (d.getDate() !== now.getDate()) d.setDate(0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 移行時に付けた slug（20261004-16）の末尾の番号。それ以外は 0 */
const seedNo = (n) => (/^\d{8}-\d{2}$/.test(n.slug) ? Number(n.slug.slice(9)) : 0);

/** 管理画面の分類 → コードで使うキー */
export const CATEGORY_KEY = { '大会': 'tournament', '結果': 'result', 'ジュニア': 'junior', 'お知らせ': 'info' };

/**
 * お知らせの種類（行のバッジと、全件表示の絞り込みのボタン）。並びはボタンの順。
 * 管理画面の分類（大会／結果／ジュニア／お知らせ）だけでは「要項かドローか」が分からないので、
 * 行き先のページと題名から見分ける（newsKind）。上から順に当てはめ、最初に当たったもの。
 */
export const NEWS_KINDS = [
  { key: 'outline', label: '要項' },
  { key: 'draw', label: 'ドロー' },
  { key: 'result', label: '結果' },
  { key: 'entry', label: '受付' },
  { key: 'survey', label: 'アンケート' },
  { key: 'event', label: 'イベント' },
  { key: 'cancel', label: '中止・延期' },
  { key: 'change', label: '時間変更' },
  { key: 'lost', label: '落とし物' },
  { key: 'junior', label: 'ジュニア' },
  { key: 'tournament', label: '大会' },
  { key: 'info', label: 'お知らせ' },
];
export const NEWS_KIND_LABEL = Object.fromEntries(NEWS_KINDS.map((k) => [k.key, k.label]));

/**
 * お知らせ1件の種類。
 *   落とし物   … 行き先が notice-lost…、題名に「落とし物」「忘れ物」（重要の帯に出すものでも、こちらを優先）
 *   時間変更   … 題名に「遅らせ」「繰り下げ」「開始時刻」「時間変更」（重要の帯に出すものでも、中止・延期ではなくこちら）
 *   中止・延期 … 重要（目立たせる）のもの、題名に「中止」「延期」
 *   アンケート … 行き先が survey.html、題名に「アンケート」
 *   結果       … 行き先が result-…／#result、題名に「結果」
 *   ドロー     … 行き先が draw-…、題名に「ドロー」
 *   受付       … 題名に「受付を締め切」「受付終了」など（受付のお知らせ）
 *   要項       … 行き先が outline-…／#entry、題名に「要項」「申込」「受付をはじめ」
 *   イベント   … 行き先がテニス祭りなどイベントのページ（tennis-day…）
 *   ジュニア・大会・お知らせ … 上のどれにも当たらないとき、管理画面の分類のまま
 */
export function newsKind({ title = '', href = '', category = 'info', important = false }) {
  const t = String(title);
  const h = String(href);
  if (/^notice-lost/.test(h) || /落とし物|忘れ物/.test(t)) return 'lost';
  if (/遅らせ|繰り下げ|開始時刻|時間変更/.test(t) && !/中止|延期/.test(t)) return 'change';
  if (important || /中止|延期/.test(t)) return 'cancel';
  if (/^survey/.test(h) || /アンケート/.test(t)) return 'survey';
  if (/^result-|#result/.test(h) || /結果/.test(t)) return 'result';
  if (/^draw-/.test(h) || /ドロー/.test(t)) return 'draw';
  if (/受付を締め切|受付終了|締め切りました/.test(t)) return 'entry';
  if (/^outline-|#entry/.test(h) || /要項|申込|受付をはじめ/.test(t)) return 'outline';
  if (/^tennis-day/.test(h)) return 'event';
  return ['junior', 'tournament'].includes(category) ? category : 'info';
}

/**
 * EmDash の行から、ページが使う形に組み立てる。
 *   NEWS           … 新しい順、見た時点から3ヶ月以内のもの。{ date: '2026.10.12', category, title, href, important }
 *   IMPORTANT_NEWS … 全ページ上部の帯に出す重要なお知らせ（中止・延期など）
 */
export function buildNews(rows, now = new Date()) {
  const cutoff = [newsCutoff(now), NEWS_FROM].sort().pop(); // 3ヶ月前と NEWS_FROM の新しいほう
  // 公式サイトに先に載ったお知らせ（official-extra.js）。同じ日付・同じ題名の行が管理画面にあれば足さない
  const key = (n) => `${String(n.date).slice(0, 10)}|${n.title}`;
  const known = new Set(rows.map(key));
  const NEWS = [...rows, ...EXTRA_NEWS.filter((n) => !known.has(key(n)))]
    .filter((n) => n.title && n.date)
    .filter((n) => String(n.date).slice(0, 10) >= cutoff)
    .map((n) => ({
      slug: n.slug,
      date: String(n.date).slice(0, 10).replace(/-/g, '.'),
      category: CATEGORY_KEY[n.category] ?? 'info',
      title: n.title,
      // 上部の赤い帯に出す短い文（要点だけ）。無ければ題名をそのまま出す
      short: n.short || '',
      href: n.href || 'index.html',
      important: !!n.important,
      kind: '', // 下で newsKind が入れる
      // 作った時刻。管理画面の行は Date、official-extra.js の行は '2026-11-02T19:15:00+09:00' の形で書ける（無ければ 0）
      createdAt: n.createdAt instanceof Date ? n.createdAt.getTime() : (Date.parse(n.createdAt ?? '') || 0),
    }))
    // 新しい日付が先。同じ日付は、移行時のもの（slug が 20261004-16 の形）は末尾の番号が大きいほど新しく、
    // 管理画面で作ったもの・official-extra.js で時刻（createdAt）を書いたものは、あとから作ったものが先。
    .sort((a, b) => b.date.localeCompare(a.date) || seedNo(b) - seedNo(a) || b.createdAt - a.createdAt || b.slug.localeCompare(a.slug));
  for (const n of NEWS) {
    n.kind = newsKind(n);
    // 結果のお知らせは、大会のページ（要項・ドローなども並ぶ）ではなく、結果だけのページ（result-○○.html）へ
    const m = n.kind === 'result' && String(n.href).match(/^event-([a-z0-9-]+)\.html(?:#result)?$/);
    if (m) n.href = `result-${m[1]}.html`;
  }
  return { NEWS, IMPORTANT_NEWS: NEWS.filter((n) => n.important) };
}

/** '2026.08.03' → { day: '08.03', year: '2026' }（左端の日付表示用） */
export function newsDate(date) {
  const [year, m, d] = date.split('.');
  return { day: `${m}.${d}`, year };
}

/** 日本時間（UTC+9） */
const JST_OFFSET = 9 * 60 * 60 * 1000;
/** NEW が外れる時刻（UTC のミリ秒）：日付の NEW_DAYS 日後の 0:00（日本時間） */
const newUntil = (date) => {
  const [y, m, d] = String(date).split(/[.-]/).map(Number);
  return Date.UTC(y, m - 1, d + NEW_DAYS) - JST_OFFSET;
};

/**
 * NEW を付けるか。日付の日から NEW_DAYS 日間（日本時間の日付で数える。Cloudflare 上でも端末でも同じ）。
 * 先の日付（予告として先に書いたもの）も NEW として扱う。
 */
export function isNew(date, now = Date.now()) {
  return Number(now) < newUntil(date);
}

/** NEW が次に外れるまでの秒数（無ければ null）。ページの保存をその時刻で切らすのに使う（src/lib/cms.js） */
export function secondsToNextNewChange(news, now = Date.now()) {
  let next = Infinity;
  for (const n of news) {
    const at = newUntil(n.date);
    if (at > now && at < next) next = at;
  }
  return Number.isFinite(next) ? Math.ceil((next - now) / 1000) : null;
}
