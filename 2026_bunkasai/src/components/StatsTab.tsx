import { useMemo, useState } from 'react'
import { ALL_PRODUCTS } from '../data/products'
import { toDateKey } from '../data/event'
import type { EventDates, Transaction } from '../types'

interface StatsTabProps {
  transactions: Transaction[]
  eventDates: EventDates
}

/**
 * 統計タブ
 * 取消済みを除いた会計データから集計する
 * - 総売上・会計件数
 * - 商品別販売数（通常商品 + 市販菓子個別）
 * - 時間帯別会計件数（1時間単位）
 */
type Period = 'all' | 'day1' | 'day2' | 'test'

const PERIODS: { key: Period; label: string }[] = [
  { key: 'all',  label: '全体' },
  { key: 'day1', label: '1日目' },
  { key: 'day2', label: '2日目' },
  { key: 'test', label: 'テスト' },
]

export function StatsTab({ transactions, eventDates }: StatsTabProps) {
  const [period, setPeriod] = useState<Period>('all')

  // 全体・日別は本番のみ。テストは test のみ。取消済みは除外
  const active = useMemo(
    () =>
      transactions.filter((t) => {
        if (t.isCancelled) return false
        if (period === 'test') return t.mode === 'test'
        if (t.mode !== 'live') return false
        // 会計日時と文化祭日程設定から判定
        if (period === 'day1') return toDateKey(t.createdAt) === eventDates.day1
        if (period === 'day2') return toDateKey(t.createdAt) === eventDates.day2
        return true
      }),
    [transactions, period, eventDates]
  )

  // ── 総売上・件数 ──
  const totalSales = useMemo(
    () => active.reduce((sum, t) => sum + t.totalAmount, 0),
    [active]
  )

  // ── 割引合計・市販菓子セット売上 ──
  const totalDiscount = useMemo(
    () => active.reduce((sum, t) => sum + t.discountAmount, 0),
    [active]
  )
  const kishoSales = useMemo(
    () => active.reduce((sum, t) => sum + t.kishoSets.length * t.kishoSetPrice, 0),
    [active]
  )

  // ── 商品別販売数 ──
  const productCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const t of active) {
      // 通常商品
      for (const item of t.items) {
        counts[item.product.id] = (counts[item.product.id] ?? 0) + item.quantity
      }
      // 市販菓子セット（item1・item2 それぞれカウント）
      for (const set of t.kishoSets) {
        if (set.item1) counts[set.item1] = (counts[set.item1] ?? 0) + 1
        if (set.item2) counts[set.item2] = (counts[set.item2] ?? 0) + 1
      }
    }
    return counts
  }, [active])

  // 市販菓子セット数（完成セットのみ）
  const kishoSetCount = useMemo(
    () => active.reduce((sum, t) => sum + t.kishoSets.length, 0),
    [active]
  )

  // ── 時間帯別会計件数（0〜23時） ──
  const hourlyCounts = useMemo(() => {
    const counts = Array<number>(24).fill(0)
    for (const t of active) {
      const h = new Date(t.createdAt).getHours()
      counts[h]++
    }
    return counts
  }, [active])

  const maxHourlyCount = Math.max(...hourlyCounts, 1)

  // 表示する時間帯（件数が1件以上ある時間帯 ± 前後1時間）
  const activeHours = useMemo(() => {
    if (active.length === 0) return []
    const first = hourlyCounts.findIndex((c) => c > 0)
    const last  = hourlyCounts.reduce((acc, c, i) => (c > 0 ? i : acc), 0)
    const start = Math.max(0, first - 1)
    const end   = Math.min(23, last + 1)
    return Array.from({ length: end - start + 1 }, (_, i) => start + i)
  }, [hourlyCounts, active.length])

  const periodTabs = (
    <div className="flex gap-1 px-4 pt-3 shrink-0">
      {PERIODS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          onClick={() => setPeriod(key)}
          aria-pressed={period === key}
          className={`flex-1 py-1.5 rounded-lg text-xs font-bold border ${
            period === key
              ? key === 'test' ? 'bg-red-600 text-white border-red-600' : 'bg-amber-600 text-white border-amber-600'
              : 'bg-white text-stone-500 border-stone-300'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )

  if (active.length === 0) {
    return (
      <div className="flex flex-col flex-1 overflow-hidden">
        {periodTabs}
        <div className="flex items-center justify-center h-40 text-stone-400 text-sm">
          会計データがありません
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
    {periodTabs}
    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">

      {/* ── サマリーカード ── */}
      <div className="flex gap-3">
        <div className="flex-1 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-center">
          <div className="text-xs text-stone-500 mb-1">総売上（割引後）</div>
          <div className="text-2xl font-bold text-amber-700 tabular-nums">
            ¥{totalSales.toLocaleString()}
          </div>
        </div>
        <div className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-center">
          <div className="text-xs text-stone-500 mb-1">会計件数</div>
          <div className="text-2xl font-bold text-stone-700 tabular-nums">
            {active.length}件
          </div>
        </div>
      </div>

      {totalDiscount > 0 && (
        <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-xl px-4 py-2">
          <span className="text-xs text-blue-700 font-bold">割引合計</span>
          <span className="text-base font-bold text-blue-700 tabular-nums">−¥{totalDiscount.toLocaleString()}</span>
        </div>
      )}

      {/* ── 商品別販売数 ── */}
      <section>
        <h2 className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-3">
          商品別販売数
        </h2>
        <div className="space-y-1.5">
          {ALL_PRODUCTS.map((product) => {
            const count = productCounts[product.id] ?? 0
            const isKisho = product.category === 'kisho'
            return (
              <div
                key={product.id}
                className="flex items-center gap-3 py-1"
              >
                {/* 商品名 */}
                <span className="text-sm text-stone-700 w-28 shrink-0">
                  {product.name}
                  {isKisho && (
                    <span className="ml-1 text-xs text-amber-500">個</span>
                  )}
                </span>
                {/* バー */}
                <div className="flex-1 h-5 bg-stone-100 rounded-full overflow-hidden">
                  {count > 0 && (
                    <div
                      className={`h-full rounded-full ${
                        isKisho ? 'bg-amber-400' : 'bg-amber-600'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          (count / Math.max(...Object.values(productCounts), 1)) * 100
                        )}%`,
                      }}
                    />
                  )}
                </div>
                {/* 数 */}
                <span
                  className={`text-base font-bold tabular-nums w-8 text-right shrink-0 ${
                    count > 0 ? 'text-stone-800' : 'text-stone-300'
                  }`}
                >
                  {count}
                </span>
              </div>
            )
          })}

          {/* 市販菓子セット数（参考） */}
          {kishoSetCount > 0 && (
            <div className="flex items-center gap-3 py-1 mt-1 pt-2 border-t border-stone-100">
              <span className="text-sm text-amber-600 font-medium w-28 shrink-0">
                市販セット数
              </span>
              <div className="flex-1" />
              <span className="text-base font-bold text-amber-600 tabular-nums w-8 text-right shrink-0">
                {kishoSetCount}
              </span>
              <span className="text-xs text-stone-400 shrink-0">
                ¥{kishoSales.toLocaleString()}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* ── 時間帯別会計件数 ── */}
      <section>
        <h2 className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-3">
          時間帯別会計件数
        </h2>
        {activeHours.length === 0 ? (
          <p className="text-xs text-stone-400">データなし</p>
        ) : (
          <div className="space-y-1.5">
            {activeHours.map((h) => {
              const count = hourlyCounts[h]
              return (
                <div key={h} className="flex items-center gap-3">
                  {/* 時刻 */}
                  <span className="text-xs text-stone-500 tabular-nums w-12 shrink-0 text-right">
                    {String(h).padStart(2, '0')}:00
                  </span>
                  {/* バー */}
                  <div className="flex-1 h-5 bg-stone-100 rounded-full overflow-hidden">
                    {count > 0 && (
                      <div
                        className="h-full bg-stone-500 rounded-full"
                        style={{
                          width: `${(count / maxHourlyCount) * 100}%`,
                        }}
                      />
                    )}
                  </div>
                  {/* 件数 */}
                  <span
                    className={`text-sm font-bold tabular-nums w-6 text-right shrink-0 ${
                      count > 0 ? 'text-stone-700' : 'text-stone-300'
                    }`}
                  >
                    {count}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
    </div>
  )
}
