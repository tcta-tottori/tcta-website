// コートマップの「写真」表示：ヤマタスポーツパークの航空写真に、コート 1 面ずつの赤枠を重ねる。
//   ・写真は国土地理院の全国最新写真（シームレス）を切り出したもの（public/court-yamata-aerial.webp）。
//     赤枠は協会サイトのコート地図と同じ輪郭（src/data/court-shapes.json の yamata）を写真の上の位置に直したもの
//   ・コート番号：北の列から 1〜4・5〜8・（クラブハウス＝本部）・9〜12・13〜16。各列は西から東へ番号が増える
//   ・スマホは北が上。PC は左へ 90° 回して横長に（左の列が 1〜4、列の中は上が大きい番号。ブロック表示と同じ並び）
//   ・枠の色：試合中＝赤の塗り、準備（次の試合あり）＝灰の塗り、空き＝赤枠だけ、使用不可＝灰の点線。タップでそのコートの詳細
import { useEffect, useState } from 'react';

export type AerialCourt = {
  courtId: string;
  name: string;
  status: 'empty' | 'playing' | 'ready' | 'unavailable';
  isBroadcasting: boolean;
  isTimeOver: boolean;
};

const IMG = { src: `${import.meta.env.BASE_URL}court-yamata-aerial.webp`, w: 412, h: 960 };
/** 1〜16 番コートの四隅（写真の幅・高さに対する割合。北が上） */
const SHAPES: [number, number][][] = [
  [[0.1678, 0.1132], [0.2764, 0.1027], [0.3298, 0.2015], [0.2212, 0.212]],
  [[0.3252, 0.0975], [0.4302, 0.087], [0.4818, 0.1853], [0.3759, 0.1953]],
  [[0.4736, 0.0822], [0.5804, 0.0713], [0.6347, 0.1695], [0.527, 0.1805]],
  [[0.6275, 0.067], [0.7324, 0.057], [0.7849, 0.1552], [0.6791, 0.1652]],
  [[0.1461, 0.3441], [0.2528, 0.3341], [0.3026, 0.4314], [0.1958, 0.4419]],
  [[0.2881, 0.3303], [0.3922, 0.3198], [0.4447, 0.4166], [0.3406, 0.4271]],
  [[0.4383, 0.3145], [0.5451, 0.3041], [0.5976, 0.4023], [0.4899, 0.4128]],
  [[0.5868, 0.2998], [0.6953, 0.2888], [0.7487, 0.3856], [0.6411, 0.3966]],
  [[0.2764, 0.6094], [0.3813, 0.5989], [0.4329, 0.6966], [0.3279, 0.7067]],
  [[0.4329, 0.5946], [0.5388, 0.5836], [0.5922, 0.6809], [0.4854, 0.6914]],
  [[0.5967, 0.5774], [0.7044, 0.5669], [0.7569, 0.6661], [0.6492, 0.6766]],
  [[0.7406, 0.5631], [0.8465, 0.5531], [0.898, 0.6504], [0.7931, 0.6609]],
  [[0.1578, 0.8426], [0.2655, 0.8321], [0.318, 0.9299], [0.2103, 0.9404]],
  [[0.3044, 0.8302], [0.4103, 0.8197], [0.4637, 0.9175], [0.3578, 0.928]],
  [[0.4619, 0.8154], [0.5659, 0.8054], [0.6175, 0.9037], [0.5135, 0.9137]],
  [[0.6067, 0.8002], [0.7116, 0.7897], [0.765, 0.8851], [0.6601, 0.896]],
];
/** クラブハウス（本部）の位置 */
const HQ: [number, number] = [0.5, 0.5];

/** 横長（PC）にするか。md（768px）以上 */
function useWide() {
  const q = '(min-width: 768px)';
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

export default function CourtAerialMap({ courts, selectedId, onSelect }: {
  courts: AerialCourt[];
  selectedId: string | null;
  onSelect: (courtId: string) => void;
}) {
  const wide = useWide();
  // 写真の座標（北が上）→ 画面の座標。PC は左へ 90° 回す：(u, v) → (v, 1 - u)
  const W = wide ? IMG.h : IMG.w, H = wide ? IMG.w : IMG.h;
  const at = ([u, v]: [number, number]): [number, number] => (wide ? [v * IMG.h, (1 - u) * IMG.w] : [u * IMG.w, v * IMG.h]);
  const byNo = new Map<number, AerialCourt>();
  const off: AerialCourt[] = [];
  for (const c of courts) {
    const n = Number(c.name.replace(/[^\d]/g, ''));
    if (n >= 1 && n <= SHAPES.length && !byNo.has(n)) byNo.set(n, c); else off.push(c);
  }
  const hq = at(HQ);

  return (
    <div className={`dam ${wide ? 'is-wide' : ''}`}>
      <svg className="dam__svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="会場の航空写真のコートマップ">
        <image href={IMG.src} width={IMG.w} height={IMG.h} transform={wide ? `translate(0 ${IMG.w}) rotate(-90)` : undefined} preserveAspectRatio="none" />
        {SHAPES.map((shape, i) => {
          const no = i + 1;
          const c = byNo.get(no);
          const pts = shape.map(at);
          const cx = pts.reduce((a, p) => a + p[0], 0) / 4, cy = pts.reduce((a, p) => a + p[1], 0) / 4;
          const st = c ? c.status : 'none';
          const sel = !!c && c.courtId === selectedId;
          const sub = !c ? '' : c.status === 'playing' ? (c.isTimeOver ? '時間超過' : c.isBroadcasting ? '配信中' : '試合中') : c.status === 'ready' ? '準備' : c.status === 'unavailable' ? '不可' : '空き';
          const label = `${no}番コート（${!c ? '登録なし' : c.status === 'playing' ? '試合中' : c.status === 'ready' ? '次の試合あり' : c.status === 'unavailable' ? '使用不可' : '空き'}）`;
          const pick = () => c && onSelect(c.courtId);
          return (
            <g key={no} className={`dam-c is-${st} ${sel ? 'is-sel' : ''} ${c?.isTimeOver ? 'is-over' : ''}`}
              role={c ? 'button' : undefined} tabIndex={c ? 0 : undefined} aria-label={label} aria-pressed={c ? sel : undefined}
              onClick={pick} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}>
              <polygon points={pts.map((p) => p.join(',')).join(' ')} />
              <text className="dam-c__no" x={cx} y={cy + (sub ? -3 : 9)} textAnchor="middle">{no}</text>
              {sub && <text className="dam-c__sub" x={cx} y={cy + 17} textAnchor="middle">{sub}</text>}
            </g>
          );
        })}
        <g className="dam-hq" aria-hidden="true">
          <rect x={hq[0] - 26} y={hq[1] - 13} width={52} height={26} rx={3} />
          <text x={hq[0]} y={hq[1] + 6} textAnchor="middle">本部</text>
        </g>
      </svg>
      <p className="dam__credit">航空写真：国土地理院（全国最新写真（シームレス））を加工して作成。赤枠をタップするとそのコートの試合を表示します。</p>
      {off.length > 0 && <p className="dam__off">写真に載らないコート：{off.map((c) => c.name).join('・')}（ブロック表示で確認してください）</p>}
    </div>
  );
}
