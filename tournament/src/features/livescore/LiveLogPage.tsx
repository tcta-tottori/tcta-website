// ライブスコアの記録（/live-logs）。点の流れを 2 か月保管し、YouTube などに試合の動画を載せるとき、スコアの動きを取り出す。
//   ・一覧：日付・大会名・クラス・回戦・選手名・結果（新しい順。文字で絞り込める）
//   ・試合を選ぶと点の流れ：時刻・動画の経過・セット（ゲーム数）・ポイント・取った側・サーブ
//   ・「動画の開始時刻」を入れると、各点が動画の何分何秒かが出る（書き出しにも入る）
//   ・CSV（Excel で開ける）・JSON で書き出す
import { useEffect, useMemo, useState } from 'react';
import { Download, Loader2, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { POINT_KINDS, deleteLiveLog, fetchLiveLog, fetchLiveLogs, pointKindLabel, pointText, type LiveLogFull, type LiveLogPoint, type LiveLogSummary } from './liveLog';
import { siteConfirm } from '../../components/site/siteConfirm';

const hms = (t: number) => new Date(t).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const dur = (ms: number) => {
  if (!Number.isFinite(ms)) return '';
  const neg = ms < 0, s = Math.floor(Math.abs(ms) / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return `${neg ? '-' : ''}${h > 0 ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(x).padStart(2, '0')}`;
};
const setsText = (p: LiveLogPoint) => p.sets.map(([a, b]) => `${a}-${b}`).join(' ');
const nameOf = (l: LiveLogSummary, side: 1 | 2) => (side === 1 ? l.player1 : l.player2);
/** 内容を決めた側（エース・ウィナーは取った側、ダブルフォルト・エラーは落とした側） */
const maker = (p: LiveLogPoint): 1 | 2 | null => {
  const k = POINT_KINDS.find((x) => x.key === p.kind);
  if (!k || !p.by) return null;
  return k.by === 'win' ? p.by : p.by === 1 ? 2 : 1;
};

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const cell = (v: unknown) => { const s = String(v ?? ''); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const fileBase = (l: LiveLogSummary) => `${l.date}_${l.event_name}_${l.player1.split(/\s*\/\s*/)[0]}-${l.player2.split(/\s*\/\s*/)[0]}`.replace(/[\\/:*?"<>|\s]+/g, '_');

export default function LiveLogPage() {
  const [list, setList] = useState<{ keepDays: number; logs: LiveLogSummary[] } | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<LiveLogFull | null>(null);
  const [loading, setLoading] = useState('');
  /** 動画の開始時刻（HH:MM:SS。空なら試合開始を 0:00 とする） */
  const [videoStart, setVideoStart] = useState('');

  const load = async () => {
    setErr('');
    try { setList(await fetchLiveLogs()); } catch (e) { setErr((e as Error).message); }
  };
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, []);

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return (list?.logs ?? []).filter((l) => !k || [l.date, l.tournament_name, l.event_name, l.round_name, l.player1, l.player2, l.player1_affiliation, l.player2_affiliation].some((x) => String(x).toLowerCase().includes(k)));
  }, [list, q]);

  const open = async (id: string) => {
    setLoading(id); setErr('');
    try { const l = await fetchLiveLog(id); setSel(l); setVideoStart(''); } catch (e) { setErr((e as Error).message); } finally { setLoading(''); }
  };

  /** 動画の 0:00 にあたる時刻（UTC ミリ秒） */
  const zero = useMemo(() => {
    if (!sel) return 0;
    const m = videoStart.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return sel.timeline[0]?.t ?? sel.started_at;
    const d = new Date(sel.timeline[0]?.t ?? sel.started_at);
    d.setHours(Number(m[1]), Number(m[2]), Number(m[3] ?? 0), 0);
    return d.getTime();
  }, [sel, videoStart]);

  const exportCsv = (l: LiveLogFull) => {
    const maxSets = Math.max(1, ...l.timeline.map((p) => p.sets.length));
    const head = ['日付', '大会名', 'クラス', '回戦', '選手1', '選手2', '番号', '時刻', '動画の経過(秒)', '動画の経過', '試合の経過(秒)',
      ...Array.from({ length: maxSets }, (_, i) => `第${i + 1}セット`), 'ポイント(選手1)', 'ポイント(選手2)', 'タイブレーク', '取った側', 'サーブ', '内容', '内容を決めた側', '試合終了'];
    const start = l.timeline[0]?.t ?? l.started_at;
    const rows = l.timeline.map((p, i) => [l.date, l.tournament_name, l.event_name, l.round_name, l.player1, l.player2, i, hms(p.t),
      Math.round((p.t - zero) / 1000), dur(p.t - zero), Math.round((p.t - start) / 1000),
      ...Array.from({ length: maxSets }, (_, k) => (p.sets[k] ? `${p.sets[k][0]}-${p.sets[k][1]}` : '')),
      pointText(p, 1), pointText(p, 2), p.stb ? 'STB' : p.tb ? 'TB' : '', p.by ? nameOf(l, p.by) : '', nameOf(l, p.server), pointKindLabel(p.kind), maker(p) ? nameOf(l, maker(p)!) : '', p.end ? `${nameOf(l, p.end)} の勝ち` : '']);
    download(`${fileBase(l)}.csv`, 'text/csv;charset=utf-8', '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n');
  };
  const exportJson = (l: LiveLogFull) => {
    const out = { ...l, videoStart: videoStart || null, timeline: l.timeline.map((p) => ({ ...p, videoSec: Math.round((p.t - zero) / 1000) })) };
    download(`${fileBase(l)}.json`, 'application/json', JSON.stringify(out, null, 2));
  };
  const remove = async (l: LiveLogSummary) => {
    if (!(await siteConfirm({ title: '記録を消す', message: `${l.date} ${l.event_name}\n${l.player1} vs ${l.player2}\nの記録を消します。`, confirmLabel: '消す', danger: true }))) return;
    try { await deleteLiveLog(l.id); setSel(null); await load(); } catch (e) { setErr((e as Error).message); }
  };

  return (
    <div className="hub">
      <div className="container hub__inner">
        <p className="hub__lead">
          ライブスコアで入れた点の流れを、試合ごとに {list?.keepDays ?? 60} 日間（約 2 か月）残しています。
          YouTube などに試合の動画を載せるとき、スコアの動きをここから書き出して使えます（動画の開始時刻を入れると、各点が動画の何分何秒かが出ます）。
        </p>

        <div className="dict-tools">
          <label className="dict-search">
            <Search className="w-4 h-4" />
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="大会名・クラス・選手名・日付で探す" />
            {q && <button onClick={() => setQ('')} aria-label="消す"><X className="w-4 h-4" /></button>}
          </label>
          <button className="hub-icon-btn" onClick={() => void load()} aria-label="読み直す" title="読み直す"><RefreshCw className="w-4 h-4" /></button>
        </div>
        {err && <div className="hub-note hub-note--warn">{err}</div>}

        {!list ? (
          !err && <div className="hub-empty"><Loader2 className="hub-empty__ico animate-spin" /><p className="hub-empty__title">読み込んでいます</p></div>
        ) : shown.length === 0 ? (
          <div className="hub-empty"><p className="hub-empty__title">記録がありません</p><p className="hub-empty__text">ライブスコアで点を入れると、ここに残ります（テストモードの大会は残しません）。</p></div>
        ) : (
          <ul className="llg-list">
            {shown.map((l) => (
              <li key={l.id}>
                <button className={`llg-row ${sel?.id === l.id ? 'is-on' : ''}`} onClick={() => void open(l.id)}>
                  <span className="llg-row__date">{l.date}<small>{hms(l.started_at).slice(0, 5)}〜</small></span>
                  <span className="llg-row__main">
                    <span className="llg-row__meta">{l.tournament_name} ・ {l.event_name}{l.round_name && ` ・ ${l.round_name}`}{l.court_name && ` ・ ${l.court_name}番コート`}</span>
                    <span className="llg-row__players">
                      <b className={l.winner === 1 ? 'is-win' : ''}>{l.player1}</b><i>vs</i><b className={l.winner === 2 ? 'is-win' : ''}>{l.player2}</b>
                    </span>
                  </span>
                  <span className="llg-row__side">
                    <span className={`llg-row__st ${l.status === 'finished' ? '' : 'is-live'}`}>{l.status === 'finished' ? '終了' : '試合中'}</span>
                    <span className="llg-row__score">{l.score || '—'}</span>
                    <small>{l.points} 点</small>
                  </span>
                  {loading === l.id && <Loader2 className="w-4 h-4 animate-spin" />}
                </button>
              </li>
            ))}
          </ul>
        )}

        {sel && (
          <section className="llg-detail" aria-label="点の流れ">
            <header className="llg-detail__head">
              <span className="sec-head__mark" aria-hidden="true" />
              <div className="llg-detail__titles">
                <p className="llg-detail__en">SCORE LOG ・ {sel.date}</p>
                <h3 className="llg-detail__title">{sel.player1} <i>vs</i> {sel.player2}</h3>
                <p className="llg-detail__meta">{sel.tournament_name} ・ {sel.event_name}{sel.round_name && ` ・ ${sel.round_name}`}{sel.court_name && ` ・ ${sel.court_name}番コート`} ・ {sel.score || '試合中'}</p>
              </div>
              <button className="hub-icon-btn" onClick={() => setSel(null)} aria-label="閉じる"><X className="w-4 h-4" /></button>
            </header>
            <div className="llg-detail__tools">
              <label className="llg-video">動画の開始時刻
                <input className="input" type="time" step={1} value={videoStart} onChange={(e) => setVideoStart(e.target.value)} />
                <small>{videoStart ? '動画の経過はこの時刻を 0:00 にして数えます' : '空なら試合開始を 0:00 にします'}</small>
              </label>
              <div className="llg-detail__btns">
                <button className="btn btn--primary llg-btn" onClick={() => exportCsv(sel)}><Download className="w-4 h-4" />CSV</button>
                <button className="btn btn--outline llg-btn" onClick={() => exportJson(sel)}><Download className="w-4 h-4" />JSON</button>
                <button className="btn btn--outline llg-btn llg-btn--del" onClick={() => void remove(sel)} aria-label="記録を消す"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
            {/* 内容の集計（付けたポイントだけ。選手ごと） */}
            {sel.timeline.some((p) => p.kind) && (
              <div className="llg-stats">
                <table>
                  <thead><tr><th /><th>{sel.player1}</th><th>{sel.player2}</th></tr></thead>
                  <tbody>
                    {POINT_KINDS.map((k) => {
                      const c = (side: 1 | 2) => sel.timeline.filter((p) => p.kind === k.key && maker(p) === side).length;
                      return <tr key={k.key}><th>{k.label}</th><td>{c(1)}</td><td>{c(2)}</td></tr>;
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="llg-table-wrap">
              <table className="llg-table">
                <thead><tr><th>#</th><th>時刻</th><th>動画</th><th>セット</th><th>ポイント</th><th>取った側</th><th>内容</th><th>サーブ</th></tr></thead>
                <tbody>
                  {sel.timeline.map((p, i) => (
                    <tr key={i} className={p.end ? 'is-end' : ''}>
                      <td>{i}</td>
                      <td>{hms(p.t)}</td>
                      <td className="llg-table__v">{dur(p.t - zero)}</td>
                      <td>{setsText(p)}</td>
                      <td>{pointText(p, 1)}-{pointText(p, 2)}{p.stb ? ' STB' : p.tb ? ' TB' : ''}</td>
                      <td>{p.by ? nameOf(sel, p.by).split(/\s*\/\s*/).map((n) => n.split(/[\s\u3000]/)[0]).join('・') : '開始'}{p.end ? '（勝ち）' : ''}</td>
                      <td className="llg-table__k">{pointKindLabel(p.kind)}</td>
                      <td>{nameOf(sel, p.server).split(/\s*\/\s*/).map((n) => n.split(/[\s\u3000]/)[0]).join('・')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
