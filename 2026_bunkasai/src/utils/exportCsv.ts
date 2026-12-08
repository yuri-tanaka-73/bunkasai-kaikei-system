import { ALL_PRODUCTS } from '../data/products'
import type { Group, Transaction } from '../types'

/** CSV セルのエスケープ（カンマ・改行・引用符対応） */
function esc(value: string | number): string {
  const s = String(value)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const pad = (n: number) => String(n).padStart(2, '0')

function formatDateTime(d: Date): string {
  const t = new Date(d)
  return `${t.getFullYear()}/${pad(t.getMonth() + 1)}/${pad(t.getDate())} ${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`
}

/** 会計履歴を CSV 文字列に変換する（Excel 集計向け：数量は列ごとの数値、複数値は | 区切り） */
export function buildTransactionsCsv(allTransactions: Transaction[], groups: Group[]): string {
  // テストモードの会計は除外
  const transactions = allTransactions.filter((t) => t.mode === 'live')
  const header = [
    '会計日時',
    '時間帯',
    '会計番号',
    'グループ番号',
    ...ALL_PRODUCTS.map((p) => p.name),
    '市販菓子セット内容',
    '割引情報',
    '小計',
    '割引総額',
    '支払金額',
    'お預かり',
    'おつり',
    '取消済',
  ]
  const shortOf = (id: string | null) => ALL_PRODUCTS.find((p) => p.id === id)?.shortName ?? ''

  const rows = transactions.map((t) => {
    const group = groups.find((g) => g.id === t.groupId)
    const date = new Date(t.createdAt)

    // 商品別数量（通常商品 + 市販菓子は各セットの個数）
    const counts: Record<string, number> = {}
    for (const i of t.items) counts[i.product.id] = (counts[i.product.id] ?? 0) + i.quantity
    for (const s of t.kishoSets) {
      if (s.item1) counts[s.item1] = (counts[s.item1] ?? 0) + 1
      if (s.item2) counts[s.item2] = (counts[s.item2] ?? 0) + 1
    }

    const kisho = t.kishoSets.map((s) => `${shortOf(s.item1)}${shortOf(s.item2)}`).join('|')
    const discounts = t.appliedDiscounts.map((d) => `${d.name}×${d.count}`).join('|')

    return [
      formatDateTime(date),
      `${date.getHours()}時台`,
      t.transactionNumber,
      group?.groupNumber ?? '',
      ...ALL_PRODUCTS.map((p) => counts[p.id] ?? 0),
      kisho,
      discounts,
      t.subtotalAmount,
      t.discountAmount,
      t.totalAmount,
      t.receivedAmount,
      t.changeAmount,
      t.isCancelled ? 1 : 0,
    ]
      .map(esc)
      .join(',')
  })

  return [header.map(esc).join(','), ...rows].join('\r\n')
}
/** CSV をダウンロードする（Excel 対応のため BOM 付き UTF-8） */
export function downloadTransactionsCsv(transactions: Transaction[], groups: Group[]) {
  const csv = buildTransactionsCsv(transactions, groups)
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const now = new Date()
  const a = document.createElement('a')
  a.href = url
  a.download = `transactions_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
