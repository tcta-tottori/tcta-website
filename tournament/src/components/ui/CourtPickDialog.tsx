// =============================================================================
// コート選択ポップアップ
//
// 待機中の試合を「どのコートに入れるか」運営が選ぶためのダイアログ。
// 対戦順シート（MatchManager）とコート別ドロー（CourtBracketPage）の
// どちらから入っても同じ操作になるよう、共通コンポーネントにしている。
// （以前はドロー側が自動で入るコートを決めてしまい、選べなかった）
//
// 表示はダッシュボードのコート表示と同じテニスコートの形のマス目（CourtGrid.tsx）。会場の全コートを並べ、
// 試合中のコートは種目・選手・経過時間も出す。空きコートだけをタップして選べる。
// =============================================================================

import { X, Trophy } from 'lucide-react';
import CourtGrid from './CourtGrid';

export interface CourtPickCourt {
  courtId: string;
  name: string;
  /** 'empty' = 空き（選択可） / 'playing' = 試合中 / 'unavailable' = 使用しない */
  status: 'empty' | 'playing' | 'unavailable';
}

interface CourtPickDialogProps {
  /** 種目名（短縮済みでも可） */
  eventName: string;
  /** 回戦名（例: 1回戦） */
  roundName: string;
  player1Name: string;
  player2Name: string;
  /** 会場の全コート（番号順） */
  courts: CourtPickCourt[];
  onSelect: (courtId: string) => void;
  onClose: () => void;
  /**
   * コートを選ばずにそのままスコア入力へ進む。
   * 空きコートが無い・コート運用をしていない場合でも結果を入力できるようにするための導線。
   */
  onScoreInput?: () => void;
}

export default function CourtPickDialog({
  eventName,
  roundName,
  player1Name,
  player2Name,
  courts,
  onSelect,
  onClose,
  onScoreInput,
}: CourtPickDialogProps) {

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center psd-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="psd-panel psd-panel--md cg-panel"
        onClick={e => e.stopPropagation()}
      >
        <div className="sdlg__head psd-head psd-head--plain">
          <span className="sec-head__mark sdlg__mark" aria-hidden="true" />
          <div className="sdlg__heading">
            <p className="sdlg__eyebrow">COURT</p>
            <h3 className="sdlg__title">コートに入れる</h3>
          </div>
          <button onClick={onClose} className="sdlg__close" aria-label="閉じる">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="psd-body space-y-4">
        <div className="psd-box text-sm space-y-1">
          <div>
            <span className="font-medium">{eventName}</span>
            {roundName && <span className="ml-2 text-gray-500">{roundName}</span>}
          </div>
          <div className="text-gray-900 font-semibold">
            {player1Name} <span className="text-gray-400 font-normal mx-0.5">vs</span> {player2Name}
          </div>
        </div>
        {/* コートのマス目（ダッシュボードのコート表示と同じ形。試合中のコートは種目・選手・経過時間も出す） */}
        <CourtGrid courts={courts} onPick={onSelect} />

        {/* コートを決めずに結果だけ入れる導線（コート未選択でもスコア入力できる） */}
        {onScoreInput && (
          <div className="pt-1 border-t border-gray-100">
            <button
              onClick={onScoreInput}
              className="btn btn--outline psd-btn psd-btn--block"
            >
              <Trophy className="w-4 h-4" />
              コートを選ばずにスコア入力
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
