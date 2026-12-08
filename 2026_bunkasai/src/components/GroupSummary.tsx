import type { GroupSummary as GroupSummaryType } from '../types'

interface GroupSummaryProps {
  summary: GroupSummaryType
  groupNumber?: string
  showKisho: boolean
  kishoPairs?: string[]
}

export function GroupSummary({
  summary,
  groupNumber,
  showKisho,
  kishoPairs = [],
}: GroupSummaryProps) {
  const regularRows = [
    { label: 'ま', value: summary.matcha },
    { label: 'ね', value: summary.nerikiri },
    { label: 'く', value: summary.kuzumanju },
    { label: 'ど', value: summary.domyoji },
  ]

  return (
    <div className="h-full flex flex-col justify-between">
      {/* ── 上部：ヘッダー ＋ 商品累計（ま・ね・く・ど） ── */}
      <div className="flex flex-col min-h-0">
        {/* ヘッダー */}
        <div className="py-1 px-0.5 border-b border-stone-200 bg-stone-100 text-center shrink-0">
          <div className="text-[10px] text-stone-500 font-medium leading-none">
            累計
          </div>
          <div className="text-xs font-bold text-amber-700 leading-tight mt-0.5 truncate">
            {groupNumber ?? '未選択'}
          </div>
        </div>

        {/* 商品累計 */}
        <div className="py-1 px-1 overflow-y-auto space-y-0.5">
          {/* 通常商品（ま・ね・く・ど） */}
          {regularRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between py-0.5">
              <span className="text-xs font-bold text-stone-600 w-4 text-center">
                {row.label}
              </span>
              <span
                className={`text-xs font-bold tabular-nums ${
                  row.value > 0 ? 'text-amber-700' : 'text-stone-300'
                }`}
              >
                {row.value}
              </span>
            </div>
          ))}

          {/* 市販菓子セット組み合わせ（キッチンメモ形式: 桃栗, 抹そ, 栗乳） */}
          {showKisho && kishoPairs.length > 0 && (
            <>
              <div className="border-t border-dashed border-amber-300 my-1" />
              <div className="space-y-0.5">
                {kishoPairs.map((pair, idx) => (
                  <div
                    key={`${pair}-${idx}`}
                    className="text-xs font-extrabold text-amber-800 text-center py-0.5 bg-amber-100/70 rounded leading-tight tracking-wider"
                  >
                    {pair}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── 下部：人数・件数（累計エリア下部） ── */}
      <div className="shrink-0 flex flex-col">
        {/* 人数・会計件数 */}
        <div className="py-1.5 px-1 border-t border-stone-200 bg-stone-100/90 text-center space-y-0.5">
          <div className="text-xs font-bold text-stone-700 tabular-nums leading-tight">
            {summary.customerCount}
            <span className="text-[10px] font-normal text-stone-500">人</span>
          </div>
          <div className="text-xs font-bold text-stone-600 tabular-nums leading-tight">
            {summary.transactionCount}
            <span className="text-[10px] font-normal text-stone-500">件</span>
          </div>
        </div>
      </div>
    </div>
  )
}
