interface CompletePageProps {
  transactionNumber: string
  groupNumber: string
  totalAmount: number
  changeAmount: number
  onNext: () => void
}

/**
 * 会計完了画面
 * - グループ番号を最も目立つ要素として表示
 * - 会計番号はその下に小さめに表示
 * - justify-start + pt で上寄り配置（小さいスマホでも見切れない）
 */
export function CompletePage({
  transactionNumber,
  groupNumber,
  totalAmount,
  changeAmount,
  onNext,
}: CompletePageProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-amber-700 text-white overflow-hidden"
      onClick={onNext}
      role="button"
      aria-label="タップして次の会計へ"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onNext()
      }}
    >
      {/* コンテンツ：上寄り（スクロールなしで全内容が表示されるよう pt を小さめに設定） */}
      <div className="flex-1 flex flex-col items-center px-5 pt-[3svh] gap-2 overflow-y-auto">

        {/* グループ番号（最大要素） */}
        <div className="text-center">
          <div className="text-[11px] text-amber-200 font-medium tracking-widest mb-0.5">
            グループ番号
          </div>
          <div className="text-6xl font-bold tracking-wider leading-none">
            {groupNumber}
          </div>
        </div>

        {/* 会計完了ラベル */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <span className="text-sm">✓</span>
          </div>
          <span className="text-base font-bold tracking-wide">会計完了</span>
        </div>

        {/* 会計番号（小さめ） */}
        <div className="text-center bg-white/10 rounded-xl px-5 py-1.5 w-full">
          <div className="text-[11px] text-amber-200">会計番号</div>
          <div className="text-xl font-bold tabular-nums tracking-wider">
            {transactionNumber}
          </div>
        </div>

        {/* 金額 */}
        <div className="w-full bg-white/10 rounded-xl px-4 py-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-amber-200">合計金額</span>
            <span className="text-lg font-bold tabular-nums">
              ¥{totalAmount.toLocaleString()}
            </span>
          </div>
          <hr className="border-white/20" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-amber-100">おつり</span>
            <span className="text-2xl font-bold tabular-nums">
              ¥{changeAmount.toLocaleString()}
            </span>
          </div>
        </div>

        {/* 次の作業リマインダー */}
        <div className="w-full border border-white/40 rounded-xl px-4 py-2">
          <div className="text-center text-[11px] text-amber-300 tracking-widest mb-1 leading-none">
            ━━━━━━━━━━
          </div>
          <div className="text-center text-sm font-bold text-amber-100 mb-0.5">
            次の作業
          </div>
          <div className="text-center text-base font-semibold text-white leading-snug">
            テーブルへ案内
            <br />
            テーブル番号記入
          </div>
          <div className="text-center text-[11px] text-amber-300 tracking-widest mt-1 leading-none">
            ━━━━━━━━━━
          </div>
        </div>
      </div>

      {/* 次へボタン */}
      <div className="shrink-0 px-5 pb-3 pt-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onNext()
          }}
          className="w-full py-3 rounded-xl bg-white text-amber-700 font-bold text-lg active:bg-amber-50 transition-colors shadow-lg"
        >
          次の会計へ
        </button>
        <p className="text-center text-[11px] text-amber-200 mt-1">
          画面のどこかをタップしても次へ進みます
        </p>
      </div>
    </div>
  )
}
