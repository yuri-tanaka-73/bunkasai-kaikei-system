import type { CartItem, GroupSummary, KishoSets, Transaction } from '../types'

/** 空の累計を生成する */
export function emptyGroupSummary(): GroupSummary {
  return {
    matcha: 0,
    nerikiri: 0,
    kuzumanju: 0,
    domyoji: 0,
    kishoBreakdown: {},
    kishoTotal: 0,
    customerCount: 0,
    transactionCount: 0,
  }
}

/** KishoSets から kishoBreakdown と kishoTotal（完成セット数）を集計 */
function calcKishoBreakdown(kishoSets: KishoSets): {
  kishoBreakdown: Record<string, number>
  kishoTotal: number
} {
  const breakdown: Record<string, number> = {}
  let total = 0
  for (const set of kishoSets) {
    if (set.item1 && set.item2) {
      breakdown[set.item1] = (breakdown[set.item1] ?? 0) + 1
      breakdown[set.item2] = (breakdown[set.item2] ?? 0) + 1
      total++
    }
  }
  return { kishoBreakdown: breakdown, kishoTotal: total }
}

/** カートと市販菓子セットからグループ累計の差分を計算する */
export function calcSummaryDelta(items: CartItem[], kishoSets: KishoSets) {
  const delta = {
    matcha: 0,
    nerikiri: 0,
    kuzumanju: 0,
    domyoji: 0,
    kishoBreakdown: {} as Record<string, number>,
    kishoTotal: 0,
  }
  for (const item of items) {
    if (item.product.id === 'matcha')    delta.matcha    += item.quantity
    if (item.product.id === 'nerikiri')  delta.nerikiri  += item.quantity
    if (item.product.id === 'kuzumanju') delta.kuzumanju += item.quantity
    if (item.product.id === 'domyoji')   delta.domyoji   += item.quantity
  }
  const { kishoBreakdown, kishoTotal } = calcKishoBreakdown(kishoSets)
  delta.kishoBreakdown = kishoBreakdown
  delta.kishoTotal     = kishoTotal
  return delta
}

/**
 * グループの累計を会計履歴から計算する（取消済みは除外）。
 * 複数端末の同時更新で値がずれないよう、累計は保存せず常に導出する。
 */
export function buildGroupSummary(transactions: Transaction[]): GroupSummary {
  const summary = emptyGroupSummary()
  for (const t of transactions) {
    if (t.isCancelled) continue
    const d = calcSummaryDelta(t.items, t.kishoSets)
    summary.matcha    += d.matcha
    summary.nerikiri  += d.nerikiri
    summary.kuzumanju += d.kuzumanju
    summary.domyoji   += d.domyoji
    for (const [id, qty] of Object.entries(d.kishoBreakdown)) {
      summary.kishoBreakdown[id] = (summary.kishoBreakdown[id] ?? 0) + qty
    }
    summary.kishoTotal       += d.kishoTotal
    summary.customerCount    += 1
    summary.transactionCount += 1
  }
  return summary
}
