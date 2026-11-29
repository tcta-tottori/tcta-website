// 使用コートの修正（ドローページ・コートマップページから開く）。
//   ・コート番号をタップで選ぶ（使う＝赤）。一括ボタン：1〜12・5〜16（12 面進行の基本）・1〜16
//   ・選んだコートは使用可にし、まだ無い番号はコートを足す。外したコートは使用不可にする（消さない。記録した試合のコートが残るように）
//   ・試合中のコートは外せない
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Loader2, X } from 'lucide-react';
import { db } from '../../db/database';
import { useAppStore } from '../../stores/appStore';

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
const PRESETS = [
  { label: '1〜12', names: range(1, 12) },
  { label: '5〜16（12面の基本）', names: range(5, 16) },
  { label: '1〜16', names: range(1, 16) },
];

export default function UsedCourtsDialog({ onClose }: { onClose: () => void }) {
  const tournamentId = useAppStore((s) => s.currentTournamentId);
  const data = useLiveQuery(async () => {
    if (!tournamentId) return null;
    const courts = await db.courts.where('tournamentId').equals(tournamentId).toArray();
    const playing = (await db.matches.toArray()).filter((m) => m.status === 'playing' && m.courtId).map((m) => m.courtId!);
    return { courts, playing: new Set(playing) };
  }, [tournamentId]);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const current = useMemo(() => new Set((data?.courts ?? []).filter((c) => c.isAvailable !== false).map((c) => c.name)), [data]);
  const sel = picked ?? current;
  const playingNames = useMemo(() => new Set((data?.courts ?? []).filter((c) => data?.playing.has(c.courtId)).map((c) => c.name)), [data]);
  // 並べる番号：1〜16 と、いまある名前（数字でない名前も）
  const all = useMemo(() => {
    const names = new Set([...range(1, 16), ...(data?.courts ?? []).map((c) => c.name)]);
    return [...names].sort((a, b) => (Number(a) || 999) - (Number(b) || 999) || a.localeCompare(b, 'ja'));
  }, [data]);

  const toggle = (n: string) => {
    if (playingNames.has(n) && sel.has(n)) { setErr(`${n}番コートは試合中なので外せません`); return; }
    setErr('');
    const next = new Set(sel);
    if (next.has(n)) next.delete(n); else next.add(n);
    setPicked(next);
  };
  const preset = (names: string[]) => {
    const keep = [...playingNames].filter((n) => !names.includes(n));
    if (keep.length) { setErr(`${keep.join('・')}番コートは試合中なので外せません`); return; }
    setErr('');
    setPicked(new Set(names));
  };

  const save = async () => {
    if (!tournamentId || !data) return;
    if (sel.size === 0) { setErr('コートを 1 面以上選んでください'); return; }
    setBusy(true);
    try {
      const now = Date.now();
      await db.transaction('rw', db.courts, async () => {
        const byName = new Map(data.courts.map((c) => [c.name, c]));
        for (const c of data.courts) {
          const use = sel.has(c.name);
          if ((c.isAvailable !== false) !== use && c.id != null) await db.courts.update(c.id, { isAvailable: use });
        }
        for (const n of sel) {
          if (byName.has(n)) continue;
          await db.courts.add({ tournamentId, courtId: `C-${now}-${n}`, name: n, surface: '', isAvailable: true, currentMatchId: null, order: Number(n) || 999 });
        }
      });
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sorted = [...sel].sort((a, b) => (Number(a) || 999) - (Number(b) || 999));
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center psd-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="使用コートの修正">
      <div className="psd-panel psd-panel--md" onClick={(e) => e.stopPropagation()}>
        <div className="sdlg__head psd-head psd-head--plain">
          <span className="sec-head__mark sdlg__mark" aria-hidden="true" />
          <div className="sdlg__heading">
            <p className="sdlg__eyebrow">COURT</p>
            <h3 className="sdlg__title">使用コートの修正</h3>
          </div>
          <button onClick={onClose} className="sdlg__close" aria-label="閉じる"><X className="w-5 h-5" /></button>
        </div>
        <div className="psd-body space-y-3">
          <div className="ucd-presets">
            {PRESETS.map((p) => (
              <button key={p.label} type="button" className={`ucd-preset ${p.names.length === sel.size && p.names.every((n) => sel.has(n)) ? 'is-on' : ''}`} onClick={() => preset(p.names)}>{p.label}</button>
            ))}
          </div>
          <div className="ucd-grid" role="group" aria-label="使うコートを選ぶ">
            {all.map((n) => (
              <button key={n} type="button" className={`ucd-c ${sel.has(n) ? 'is-on' : ''} ${playingNames.has(n) ? 'is-live' : ''}`} aria-pressed={sel.has(n)} onClick={() => toggle(n)}>
                <b>{n}</b><small>{playingNames.has(n) ? '試合中' : sel.has(n) ? '使う' : '使わない'}</small>
              </button>
            ))}
          </div>
          <p className="ucd-sum">使う：<b>{sel.size} 面</b>（{sorted.join('・') || 'なし'}）</p>
          {err && <p className="ucd-err" role="alert">{err}</p>}
          <div className="ucd-btns">
            <button type="button" className="btn btn--outline psd-btn" onClick={onClose} disabled={busy}>やめる</button>
            <button type="button" className="btn btn--primary psd-btn" onClick={() => void save()} disabled={busy || !data}>
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}この内容にする
            </button>
          </div>
          <p className="ucd-note">外したコートは「使用不可」になります（消しません）。時間割の割り当ては、対戦順・時間割の画面で必要に応じて直してください。</p>
        </div>
      </div>
    </div>
  );
}
