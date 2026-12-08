import { useState } from 'react'
import { ALL_PRODUCTS } from '../data/products'
import type { AppliedDiscount, CartItem, GroupSummary as GroupSummaryType, KishoSets } from '../types'

interface ConfirmModalProps {
  cart: CartItem[]
  kishoSets: KishoSets
  subtotalAmount: number
  discountAmount: number
  appliedDiscounts: AppliedDiscount[]
  totalAmount: number
  totalCount: number
  completeSets: number
  receivedAmount: number
  changeAmount: number
  groupNumber: string
  summary: GroupSummaryType
  kishoPairs: string[]
  onConfirm: () => void
  onBack: () => void
  submitting?: boolean
}

export function ConfirmModal({
  cart,
  kishoSets,
  subtotalAmount,
  discountAmount,
  appliedDiscounts,
  totalAmount,
  totalCount,
  completeSets,
  receivedAmount,
  changeAmount,
  groupNumber,
  summary,
  kishoPairs,
  onConfirm,
  onBack,
  submitting = false,
}: ConfirmModalProps) {
  const [memoChecked, setMemoChecked] = useState(false)

  // 今回の会計の市販菓子セット（完成しているセットのペア略号 例: そ乳）
  const currentKishoPairs = kishoSets
    .filter((s) => s.item1 && s.item2)
    .map((s) => {
      const p1 = ALL_PRODUCTS.find((p) => p.id === s.item1)
      const p2 = ALL_PRODUCTS.find((p) => p.id === s.item2)
      return p1 && p2 ? `${p1.shortName}${p2.shortName}` : '—'
    })

  // 固定順（ま・ね・く・ど）で全商品表示（0個も含む）
  const memoRegularRows = [
    { label: 'ま', val: summary.matcha },
    { label: 'ね', val: summary.nerikiri },
    { label: 'く', val: summary.kuzumanju },
    { label: 'ど', val: summary.domyoji },
  ]

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white overflow-hidden">
      {/* ── ヘッダー（固定）── */}
      <header className="px-3.5 py-2.5 bg-amber-700 text-white flex items-center justify-between shrink-0 shadow-sm">
        <h1 className="text-sm font-bold tracking-wide">会計確認</h1>
        <div className="flex items-center gap-2">
          <span className="text-xs text-amber-200">グループ</span>
          <span className="text-xs font-bold bg-amber-600 px-2 py-0.5 rounded-full">
            {groupNumber}
          </span>
        </div>
      </header>

      {/* ── メインエリア：左右2分割（スクロール不要設計）── */}
      <div className="flex-1 min-h-0 p-1.5 flex gap-1.5 overflow-hidden">
        {/* 左側：今回の会計 */}
        <div className="flex-1 bg-stone-50 border border-stone-200 rounded-xl p-1.5 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between pb-1 mb-1 border-b border-stone-200 shrink-0">
            <span className="text-xs font-extrabold text-stone-700">今回の会計</span>
            <span className="text-[10px] text-stone-400 tabular-nums">
              計 {totalCount}個{completeSets > 0 ? ` + ${completeSets}セット` : ''}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
            {/* 通常商品（商品名 ×数量） */}
            {cart.map((item) => (
              <div
                key={item.product.id}
                className="flex items-center justify-between py-0.5 px-1.5 bg-white border border-stone-200 rounded-lg text-xs"
              >
                <span className="font-semibold text-stone-800 truncate mr-1">
                  {item.product.name}
                </span>
                <span className="font-black text-stone-900 tabular-nums shrink-0">
                  ×{item.quantity}
                </span>
              </div>
            ))}

            {/* 市販菓子セット内容（例: そ乳） */}
            {currentKishoPairs.map((pair, idx) => (
              <div
                key={`current-kisho-${idx}`}
                className="flex items-center justify-between py-0.5 px-1.5 bg-amber-50 border border-amber-300 rounded-lg text-xs"
              >
                <span className="font-black text-amber-900 tracking-wider mx-auto">
                  {pair}
                </span>
              </div>
            ))}

            {cart.length === 0 && currentKishoPairs.length === 0 && (
              <div className="text-stone-400 text-xs text-center py-4">
                商品が選択されていません
              </div>
            )}
          </div>
        </div>

        {/* 右側：メモ完成形（紙の注文票と同じ形式、上詰め配置） */}
        <div className="flex-1 bg-amber-50/50 border-2 border-amber-300 rounded-xl p-1.5 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between pb-1 mb-1 border-b border-amber-200 shrink-0">
            <span className="text-xs font-extrabold text-amber-900">メモ完成形</span>
            <span className="text-[10px] text-amber-700 font-medium">紙と同じ形式</span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
            {/* ま・ね・く・ど：固定順で全商品表示（0個も含む） */}
            <div className="space-y-0.5">
              {memoRegularRows.map((row) => (
                <div
                  key={row.label}
                  className={`flex items-center justify-between py-0.5 px-2 rounded border text-xs font-bold ${
                    row.val > 0
                      ? 'bg-white/90 border-amber-200/80'
                      : 'bg-transparent border-transparent opacity-50'
                  }`}
                >
                  <span className="text-stone-700 font-bold">{row.label}</span>
                  <span className="tabular-nums text-sm font-black text-amber-900">
                    {row.val}
                  </span>
                </div>
              ))}
            </div>

            {/* 市販菓子セット組み合わせ一覧（商品累計の直下に間隔なしで表示） */}
            {kishoPairs.length > 0 && (
              <div className="mt-0.5 space-y-0.5">
                {kishoPairs.map((pair, idx) => (
                  <div
                    key={`memo-kisho-${idx}`}
                    className="text-xs font-black text-amber-900 text-center py-0.5 bg-amber-100/90 border border-amber-300 rounded tracking-widest leading-tight"
                  >
                    {pair}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── 下部：金額表示（割引あり時は小計・割引・合計の3段構成）── */}
      <div className="shrink-0 px-2.5 py-2 border-t border-stone-200 bg-stone-50">
        {/* 小計・割引行（割引がある場合のみ表示） */}
        {discountAmount > 0 && (
          <div className="px-1 pb-1.5 mb-1.5 border-b border-stone-200 space-y-0.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-stone-500">小計</span>
              <span className="text-sm font-bold text-stone-700 tabular-nums">
                ¥{subtotalAmount.toLocaleString()}
              </span>
            </div>
            <div className="text-xs text-stone-500">割引</div>
            {appliedDiscounts.map((d) => (
              <div key={d.id} className="flex items-center justify-between pl-2">
                <span className="text-xs text-blue-600 font-medium truncate mr-2">
                  {d.name} ×{d.count}
                </span>
                <span className="text-sm font-bold text-blue-700 tabular-nums shrink-0">
                  −{(d.amount * d.count).toLocaleString()}円
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="grid grid-cols-3 gap-1.5">
          {/* 合計金額（大きく表示） */}
          <div className="bg-white border border-stone-200 rounded-xl p-2 text-center flex flex-col justify-center">
            <span className="text-[11px] font-bold text-stone-500 leading-none">合計金額</span>
            <span className="text-xl sm:text-2xl font-black text-stone-900 tabular-nums mt-1 leading-tight truncate">
              ¥{totalAmount.toLocaleString()}
            </span>
          </div>

          {/* お預かり */}
          <div className="bg-white border border-stone-200 rounded-xl p-2 text-center flex flex-col justify-center">
            <span className="text-[11px] font-medium text-stone-500 leading-none">お預かり</span>
            <span className="text-base sm:text-lg font-bold text-stone-700 tabular-nums mt-1 leading-tight truncate">
              ¥{receivedAmount.toLocaleString()}
            </span>
          </div>

          {/* おつり（大きく表示） */}
          <div className="bg-amber-100/90 border-2 border-amber-400 rounded-xl p-2 text-center flex flex-col justify-center">
            <span className="text-[11px] font-black text-amber-900 leading-none">おつり</span>
            <span className="text-xl sm:text-2xl font-black text-amber-700 tabular-nums mt-1 leading-tight truncate">
              ¥{changeAmount.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* ── フッター：メモ確認チェック ＋ 完了ボタン（固定）── */}
      <div className="shrink-0 px-2.5 pb-2.5 pt-1.5 space-y-2 bg-white border-t border-stone-100">
        {/* メモ確認チェックボックス */}
        <label
          className={`flex items-center justify-center gap-2.5 py-2 px-3 rounded-xl border-2 cursor-pointer select-none transition-colors ${
            memoChecked
              ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
              : 'bg-amber-50 border-amber-400 text-stone-800'
          }`}
        >
          <input
            type="checkbox"
            checked={memoChecked}
            onChange={(e) => setMemoChecked(e.target.checked)}
            className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
          />
          <span className="text-sm font-black">
            メモと一致した
          </span>
        </label>

        {/* 戻る / 会計完了ボタン */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onBack}
            className="flex-1 py-3 rounded-xl border-2 border-stone-300 text-stone-600 font-bold text-sm active:bg-stone-100 transition-colors"
          >
            戻る
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!memoChecked || submitting}
            className="flex-[2] py-3 rounded-xl bg-amber-600 text-white font-bold text-base disabled:opacity-30 disabled:cursor-not-allowed active:bg-amber-700 transition-colors shadow-md"
          >
            {submitting ? '保存中…' : '会計完了'}
          </button>
        </div>
      </div>
    </div>
  )
}
