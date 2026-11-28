// ライブスコアの記録（点の流れ）。YouTube などに試合の動画を載せるとき、スコアの動きをこのデータから取り出せるように残す。
//
//   ・ライブスコアで点が入るたびに（saveScoreState）、その時刻とその時点のスコア・サーブ・取った側を 1 行ずつ足す
//   ・取り消し（1 つ前に戻す）のときは、最後の行を消す（動画に合わせるのは最終的な点の流れだけ）
//   ・端末の中（localStorage）に貯め、数秒おきと試合終了のときにデータベース（/api/livelogs、2 か月保管）へ送る
//   ・日付・大会名・クラス（種目）・回戦・コート・選手名・所属・結果も一緒に送る
//   ・テストモードの大会は送らない（Cloudflare に保存しない決まり）
import { db, type LiveScore } from '../../db/database';
import { buildScoreString, type ScoreState } from './liveScoreEngine';

/** 点の流れの 1 行 */
export interface LiveLogPoint {
  /** その点が入った時刻（UTC のミリ秒） */
  t: number;
  /** セットごとのゲーム数 [[p1, p2], …]（末尾が進行中のセット） */
  sets: [number, number][];
  /** 現在のゲームのポイント（0,1,2,3=40,4=AD。タイブレーク中は実点数） */
  p1: number;
  p2: number;
  tb?: boolean;
  stb?: boolean;
  /** サーブ側 */
  server: 1 | 2;
  /** この点を取った側（最初の行は null） */
  by: 1 | 2 | null;
  /** 試合が終わった行 */
  end?: 1 | 2;
  /** このポイントの内容（任意。サービスエース・アンフォーストエラーなど。POINT_KINDS） */
  kind?: PointKind;
}

/** ポイントの内容（任意で付ける）。by … そのポイントを決めた側（取った側 win／落とした側 lose） */
export const POINT_KINDS = [
  { key: 'ace', label: 'サービスエース', by: 'win' },
  { key: 'df', label: 'ダブルフォルト', by: 'lose' },
  { key: 'winner', label: 'ウィナー', by: 'win' },
  { key: 'ue', label: 'アンフォーストエラー', by: 'lose' },
  { key: 'fe', label: 'フォースドエラー', by: 'lose' },
] as const;
export type PointKind = typeof POINT_KINDS[number]['key'];
export const pointKindLabel = (k?: string) => POINT_KINDS.find((x) => x.key === k)?.label ?? '';

interface Stored { id: string; startedAt: number; timeline: LiveLogPoint[] }

const keyOf = (live: LiveScore) => `tcta-livelog:${live.tournamentId}:${live.eventId}:${live.matchId}:${live.startedAt}`;

/** データベースの記録の id（英数字と . _ : - だけ） */
export function liveLogId(live: LiveScore, catalogId?: string): string {
  return `${catalogId || live.tournamentId}:${live.matchId}:${live.startedAt}`.replace(/[^A-Za-z0-9._:-]/g, '_').slice(0, 160);
}

function load(live: LiveScore): Stored {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(live)) || 'null') as Stored | null;
    if (v && Array.isArray(v.timeline)) return v;
  } catch { /* 読めなければ新しく */ }
  return { id: '', startedAt: live.startedAt, timeline: [] };
}
function store(live: LiveScore, v: Stored) {
  try { localStorage.setItem(keyOf(live), JSON.stringify(v)); } catch { /* 容量オーバーなどは諦める（データベースには送る） */ }
}

const rowOf = (s: Pick<ScoreState, 'sets' | 'p1Points' | 'p2Points' | 'isTiebreak' | 'isSuperTiebreak' | 'server' | 'lastPointBy' | 'status' | 'winner'>, t: number, first = false): LiveLogPoint => ({
  t,
  sets: s.sets.map((x) => [x.p1, x.p2] as [number, number]),
  p1: s.p1Points, p2: s.p2Points,
  ...(s.isTiebreak ? { tb: true } : {}),
  ...(s.isSuperTiebreak ? { stb: true } : {}),
  server: s.server,
  by: first ? null : s.lastPointBy,
  ...(s.status === 'finished' && s.winner ? { end: s.winner } : {}),
});
/** スコアだけを比べる鍵（時刻は除く） */
const sig = (r: LiveLogPoint) => JSON.stringify([r.sets, r.p1, r.p2, !!r.tb, !!r.stb, r.end ?? 0]);

const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** 1 点ごとに呼ぶ（liveScoreApi.saveScoreState から） */
export function recordLivePoint(live: LiveScore, next: ScoreState): void {
  const v = load(live);
  const now = Date.now();
  // 最初の行：試合開始の時点（0-0）
  if (v.timeline.length === 0) v.timeline.push(rowOf(live, live.startedAt || now, true));
  const row = rowOf(next, now);
  const s = sig(row);
  const last = v.timeline[v.timeline.length - 1];
  const prev = v.timeline[v.timeline.length - 2];
  if (prev && sig(prev) === s) v.timeline.pop();          // 取り消し：1 つ前と同じスコアに戻った
  else if (last && sig(last) === s) return;                // 同じスコアの保存（ルール・コートの変更など）は足さない
  else v.timeline.push(row);
  store(live, v);
  scheduleUpload({ ...live, ...next }, next.status === 'finished' ? 0 : 4000);
}

/** 直前のポイント（最後の行。点の入っていない最初の行なら null） */
export function lastLivePoint(live: LiveScore): LiveLogPoint | null {
  const v = load(live);
  const last = v.timeline[v.timeline.length - 1];
  return last && last.by ? last : null;
}

/** 直前のポイントに内容を付ける（null で外す）。数秒後にデータベースへ送る */
export function tagLastLivePoint(live: LiveScore, kind: PointKind | null): void {
  const v = load(live);
  const last = v.timeline[v.timeline.length - 1];
  if (!last || !last.by) return;
  if (kind) last.kind = kind; else delete last.kind;
  store(live, v);
  scheduleUpload(live, 3000);
}

/** データベースへ送る（ms 後。連続した点はまとめて送る） */
export function scheduleUpload(live: LiveScore, ms = 4000): void {
  const k = keyOf(live);
  const old = timers.get(k);
  if (old) clearTimeout(old);
  timers.set(k, setTimeout(() => { timers.delete(k); void uploadLiveLog(live); }, ms));
}

/** 日付 'YYYY-MM-DD'（大会の日付が無ければ試合開始の日） */
function isoDate(d: string | undefined, fallback: number): string {
  const m = String(d ?? '').match(/(\d{4})\D(\d{1,2})\D(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  const x = new Date(fallback);
  // 端末の大会の日付は「11/29」のように年が無いので、試合開始の年を当てる（年をまたぐ大会は 1 つ前の年）
  const md = String(d ?? '').match(/^(\d{1,2})\/(\d{1,2})$/);
  if (md) {
    let y = x.getFullYear();
    if (Number(md[1]) - (x.getMonth() + 1) > 6) y -= 1;
    return `${y}-${md[1].padStart(2, '0')}-${md[2].padStart(2, '0')}`;
  }
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

export async function uploadLiveLog(live: LiveScore): Promise<void> {
  const t = await db.tournaments.where('tournamentId').equals(live.tournamentId).first();
  if (t?.isTest) return; // テストモードは送らない
  const v = load(live);
  if (v.timeline.length === 0) return;
  const id = liveLogId(live, t?.catalogId);
  const finished = live.status === 'finished';
  const body = {
    date: isoDate(t?.date, live.startedAt),
    tournamentName: t?.name ?? '',
    eventName: live.eventName,
    roundName: live.roundName,
    courtName: live.courtName,
    player1: live.player1Name, player2: live.player2Name,
    player1Affiliation: live.player1Affiliation, player2Affiliation: live.player2Affiliation,
    status: finished ? 'finished' : 'live',
    winner: live.winner,
    score: buildScoreString(live, live.config),
    startedAt: live.startedAt,
    finishedAt: finished ? v.timeline[v.timeline.length - 1]?.t ?? Date.now() : null,
    timeline: v.timeline,
  };
  try {
    const r = await fetch(`/api/livelogs/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
    if (r.ok && !v.id) store(live, { ...v, id });
  } catch { /* 電波が無いときは次の点で送り直す */ }
}

// ---------------------------------------------------------------------------
// 記録を読む（運営画面の「ライブスコア記録」）
// ---------------------------------------------------------------------------

export interface LiveLogSummary {
  id: string; date: string; tournament_name: string; event_name: string; round_name: string; court_name: string;
  player1: string; player2: string; player1_affiliation: string; player2_affiliation: string;
  status: 'live' | 'finished'; winner: 1 | 2 | null; score: string; started_at: number; finished_at: number | null; points: number; updated_at: number;
}
export interface LiveLogFull extends LiveLogSummary { timeline: LiveLogPoint[] }

export async function fetchLiveLogs(): Promise<{ keepDays: number; logs: LiveLogSummary[] }> {
  const r = await fetch('/api/livelogs', { credentials: 'same-origin', cache: 'no-store' });
  if (!r.ok) throw new Error(r.status === 401 ? '役員ログインが必要です' : `読めませんでした（${r.status}）`);
  return r.json();
}
export async function fetchLiveLog(id: string): Promise<LiveLogFull> {
  const r = await fetch(`/api/livelogs/${encodeURIComponent(id)}`, { credentials: 'same-origin', cache: 'no-store' });
  if (!r.ok) throw new Error(r.status === 404 ? '記録がありません（保管は 2 か月です）' : `読めませんでした（${r.status}）`);
  return r.json();
}
export async function deleteLiveLog(id: string): Promise<void> {
  const r = await fetch(`/api/livelogs/${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'same-origin' });
  if (!r.ok) throw new Error(`消せませんでした（${r.status}）`);
}

/** ポイントの表記（0/15/30/40/AD。タイブレーク中は数字のまま） */
export function pointText(p: LiveLogPoint, side: 1 | 2): string {
  const mine = side === 1 ? p.p1 : p.p2, theirs = side === 1 ? p.p2 : p.p1;
  if (p.tb || p.stb) return String(mine);
  if (mine >= 3 && theirs >= 3) return mine > theirs ? 'AD' : '40';
  return ['0', '15', '30', '40', 'AD'][Math.min(mine, 4)];
}
