// コートのマス目（ダッシュボードのコート表示と同じ形）。コート選択（CourtPickDialog・スコア入力のコート欄）で使う。
//   ・テニスコートの形の縦長のマス。左上にコート番号、試合中は LIVE と種目・回戦・選手・経過時間を出す
//   ・空きコートは赤い枠で、タップするとそのコートを選ぶ。試合中・使用しないコートは選べない（いま入っているコートは選べる）
//   ・試合中の内容は、ここでデータベースから読む（呼ぶ側はコートの状態だけ渡せばよい）
import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Play, Timer } from 'lucide-react';
import { db } from '../../db/database';

export interface CourtGridCourt {
  courtId: string;
  name: string;
  /** 'empty' = 空き（選べる） / 'playing' = 試合中 / 'unavailable' = 使用しない */
  status: 'empty' | 'playing' | 'unavailable';
}

function elapsed(updatedAt?: number, now = Date.now()): string {
  if (!updatedAt) return '';
  const d = Math.max(0, Math.floor((now - updatedAt) / 1000));
  const h = Math.floor(d / 3600), m = Math.floor((d % 3600) / 60), s = d % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/** 種目名を短く（「一般男子シングルス」→「一般男子S」） */
const shortEvent = (n: string) => n.replace(/シングルス/, 'S').replace(/ダブルス/, 'D').replace(/\s+/g, '');
/** マスに収まるよう苗字だけに（ダブルスは「赤井・石原」） */
const surnames = (n: string) => n.split(/\s*[/／]\s*/).map((x) => x.trim().split(/[\s\u3000]+/)[0]).filter(Boolean).join('・');

export default function CourtGrid({ courts, selectedId, onPick, excludeMatchId, allowAll = false }: {
  /** 試合中・使用しないコートも選べる（終わった試合の記録のコートを直すとき） */
  allowAll?: boolean;
  courts: CourtGridCourt[];
  /** いま選ばれている（入っている）コート。選び直しのとき枠を付け、選べるようにする */
  selectedId?: string | null;
  onPick: (courtId: string) => void;
  /** このマス目を開いている試合（自分の試合はコートの「使用中」に数えない） */
  excludeMatchId?: number;
}) {
  const ids = useMemo(() => courts.map((c) => c.courtId), [courts]);
  const live = useLiveQuery(async () => {
    if (ids.length === 0) return { byCourt: new Map(), eventName: new Map() };
    const ms = (await db.matches.where('courtId').anyOf(ids).toArray()).filter((m) => m.status === 'playing' && m.id !== excludeMatchId);
    const evs = await db.events.where('eventId').anyOf([...new Set(ms.map((m) => m.eventId))]).toArray();
    return { byCourt: new Map(ms.map((m) => [m.courtId!, m])), eventName: new Map(evs.map((e) => [e.eventId, e.name])) };
  }, [ids.join(','), excludeMatchId]);
  // 経過時間を 1 秒ごとに更新
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  if (courts.length === 0) return <p className="cg-none">コートが登録されていません。</p>;
  const empty = courts.filter((c) => c.status === 'empty').length;
  return (
    <>
      <p className="cg-sum"><b>空き {empty}</b> / {courts.length} 面<span>{allowAll ? 'コートをタップして選ぶ' : '空きコートをタップして選ぶ'}</span></p>
      <div className="cg">
        {courts.map((c) => {
          const m = live?.byCourt.get(c.courtId);
          const isSel = !!selectedId && c.courtId === selectedId;
          const selectable = allowAll || c.status === 'empty' || isSel;
          const num = c.name.replace(/[^\d]/g, '') || c.name;
          return (
            <button key={c.courtId} type="button" className={`cg-c is-${c.status} ${isSel ? 'is-sel' : ''}`} disabled={!selectable}
              onClick={() => selectable && onPick(c.courtId)} aria-label={`${c.name}番コート（${c.status === 'empty' ? '空き' : c.status === 'playing' ? '試合中' : '使用しない'}）`}>
              <svg className="cg-c__lines" viewBox="0 0 60 110" preserveAspectRatio="none" aria-hidden="true">
                <rect x="4" y="4" width="52" height="102" rx="1" />
                <path d="M2 55h56M10 30h40M10 80h40M10 4v102M50 4v102M30 30v50" />
              </svg>
              <span className="cg-c__top">
                <span className="cg-c__no">{num}</span>
                {c.status === 'playing' && <span className="cg-c__live"><Play />LIVE</span>}
                {isSel && <span className="cg-c__sel"><Check />選択中</span>}
              </span>
              {m ? (
                <span className="cg-c__mid">
                  <span className="cg-c__ev">{shortEvent(live?.eventName.get(m.eventId) ?? '')}</span>
                  <span className="cg-c__pl" title={m.player1Name}>{surnames(m.player1Name)}</span>
                  <span className="cg-c__vs">vs</span>
                  <span className="cg-c__pl" title={m.player2Name}>{surnames(m.player2Name)}</span>
                </span>
              ) : (
                <span className="cg-c__mid cg-c__state">{c.status === 'unavailable' ? '使用不可' : c.status === 'playing' ? '試合中' : '空き'}</span>
              )}
              <span className="cg-c__bot">{m ? <><Timer />{elapsed(m.updatedAt, now)}</> : c.status === 'empty' ? 'タップで入れる' : ''}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
