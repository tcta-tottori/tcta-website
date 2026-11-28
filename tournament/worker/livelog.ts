// ライブスコアの記録（D1）。YouTube などに試合の動画を載せるとき、スコアの動きを後から取り出せるように残す。
//
//   GET    /api/livelogs            … 記録の一覧（点の流れは除く。新しい順）
//   GET    /api/livelogs/<id>       … 記録 1 件（点の流れ timeline を含む）
//   PUT    /api/livelogs/<id>       … 記録を置く（同じ id は上書き。運営端末のライブスコアが試合中に数秒おき・終了時に送る）
//   DELETE /api/livelogs/<id>       … 記録を消す
//
// 保管は 2 か月（最後に書いた日から 60 日）。古いものは一覧を読むとき・書くときに消す。
// 役員ログイン（または送信用の鍵）が要る。
import type { Env } from './index';
import { caller } from './data';

const KEEP_DAYS = 60;
const ID_RE = /^[A-Za-z0-9._:-]{1,160}$/;
const MAX_BODY = 1_500_000; // 1 試合の点の流れ（数百点）が十分入る大きさ

let ready: Promise<void> | null = null;
function ensureSchema(db: D1Database): Promise<void> {
  ready ??= db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS live_logs (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL DEFAULT '',
      tournament_name TEXT NOT NULL DEFAULT '',
      event_name TEXT NOT NULL DEFAULT '',
      round_name TEXT NOT NULL DEFAULT '',
      court_name TEXT NOT NULL DEFAULT '',
      player1 TEXT NOT NULL DEFAULT '',
      player2 TEXT NOT NULL DEFAULT '',
      player1_affiliation TEXT NOT NULL DEFAULT '',
      player2_affiliation TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'live',
      winner INTEGER,
      score TEXT NOT NULL DEFAULT '',
      started_at INTEGER NOT NULL DEFAULT 0,
      finished_at INTEGER,
      points INTEGER NOT NULL DEFAULT 0,
      timeline TEXT NOT NULL DEFAULT '[]',
      updated_at INTEGER NOT NULL DEFAULT 0
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS live_logs_updated ON live_logs (updated_at)`),
  ]).then(() => undefined).catch((e) => { ready = null; throw e; });
  return ready;
}

/** 2 か月を過ぎた記録を消す */
async function purge(db: D1Database): Promise<void> {
  await db.prepare('DELETE FROM live_logs WHERE updated_at < ?').bind(Date.now() - KEEP_DAYS * 86_400_000).run();
}

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export async function handleLiveLogs(request: Request, env: Env, url: URL): Promise<Response> {
  if (!env.DATA) return json({ error: 'データベース（DATA）が設定されていません' }, 503);
  const write = request.method !== 'GET' && request.method !== 'HEAD';
  if (!(await caller(request, env, url, write))) return json({ error: '役員ログインが必要です' }, 401);
  const db = env.DATA;
  await ensureSchema(db);

  const rest = url.pathname.replace(/^\/api\/livelogs\/?/, '');
  const id = rest ? decodeURIComponent(rest) : '';
  if (id && !ID_RE.test(id)) return json({ error: 'id が不正です' }, 400);

  if (!id && request.method === 'GET') {
    await purge(db);
    const r = await db.prepare(`SELECT id, date, tournament_name, event_name, round_name, court_name, player1, player2, player1_affiliation, player2_affiliation,
      status, winner, score, started_at, finished_at, points, updated_at FROM live_logs ORDER BY started_at DESC LIMIT 500`).all();
    return json({ keepDays: KEEP_DAYS, logs: r.results ?? [] });
  }
  if (id && request.method === 'GET') {
    const row = await db.prepare('SELECT * FROM live_logs WHERE id = ?').bind(id).first<Record<string, unknown>>();
    if (!row) return json({ error: '記録がありません（保管は 2 か月です）' }, 404);
    let timeline: unknown = [];
    try { timeline = JSON.parse(String(row.timeline ?? '[]')); } catch { /* 壊れていれば空 */ }
    return json({ ...row, timeline });
  }
  if (id && request.method === 'PUT') {
    const text = await request.text();
    if (text.length > MAX_BODY) return json({ error: '大きすぎます' }, 413);
    let b: Record<string, unknown>;
    try { b = JSON.parse(text); } catch { return json({ error: 'JSON が読めません' }, 400); }
    const timeline = Array.isArray(b.timeline) ? b.timeline.slice(0, 5000) : [];
    const now = Date.now();
    await db.prepare(`INSERT INTO live_logs (id, date, tournament_name, event_name, round_name, court_name, player1, player2, player1_affiliation, player2_affiliation,
        status, winner, score, started_at, finished_at, points, timeline, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET date = excluded.date, tournament_name = excluded.tournament_name, event_name = excluded.event_name,
        round_name = excluded.round_name, court_name = excluded.court_name, player1 = excluded.player1, player2 = excluded.player2,
        player1_affiliation = excluded.player1_affiliation, player2_affiliation = excluded.player2_affiliation, status = excluded.status,
        winner = excluded.winner, score = excluded.score, started_at = excluded.started_at, finished_at = excluded.finished_at,
        points = excluded.points, timeline = excluded.timeline, updated_at = excluded.updated_at`)
      .bind(id, str(b.date, 10), str(b.tournamentName), str(b.eventName), str(b.roundName, 40), str(b.courtName, 20),
        str(b.player1), str(b.player2), str(b.player1Affiliation), str(b.player2Affiliation),
        b.status === 'finished' ? 'finished' : 'live', num(b.winner), str(b.score, 80), num(b.startedAt) ?? now, num(b.finishedAt),
        timeline.length, JSON.stringify(timeline), now)
      .run();
    if (Math.random() < 0.05) await purge(db);
    return json({ ok: true, id, points: timeline.length });
  }
  if (id && request.method === 'DELETE') {
    await db.prepare('DELETE FROM live_logs WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  return json({ error: 'この呼び方には対応していません' }, 405);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
