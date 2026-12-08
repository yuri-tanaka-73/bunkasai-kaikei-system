import { useState } from 'react'
import { ALL_PRODUCTS } from '../data/products'
import type { AppSettings, Inventory } from '../types'

interface InventoryTabProps {
  inventory: Inventory
  settings: AppSettings
  onSetStock: (productId: string, stock: number) => void
  onToggleSoldOut: (productId: string) => void
  onToggleShowKisho: () => void
}

/**
 * 在庫管理タブ（管理画面）
 * - 商品ごとの残数編集
 * - 売り切れフラグのON/OFF
 * - 市販菓子販売開始フラグ
 */
export function InventoryTab({
  inventory,
  settings,
  onSetStock,
  onToggleSoldOut,
  onToggleShowKisho,
}: InventoryTabProps) {
  const regularProducts = ALL_PRODUCTS.filter((p) => p.category === 'regular')
  const kishoProducts   = ALL_PRODUCTS.filter((p) => p.category === 'kisho')

  return (
    <div className="flex-1 overflow-y-auto">
      {/* ── 市販菓子販売開始設定 ── */}
      <div className="px-4 py-4 border-b border-stone-200 bg-amber-50">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-stone-800">市販菓子販売開始</div>
            <div className="text-xs text-stone-500 mt-0.5">
              {settings.showKisho ? 'レジ画面に市販菓子が表示されます' : '市販菓子は非表示です'}
            </div>
          </div>
          {/* トグルスイッチ */}
          <button
            type="button"
            onClick={onToggleShowKisho}
            aria-pressed={settings.showKisho}
            className={`relative w-14 h-7 rounded-full transition-colors ${
              settings.showKisho ? 'bg-amber-500' : 'bg-stone-300'
            }`}
          >
            <span
              className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-transform ${
                settings.showKisho ? 'translate-x-7' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </div>

      {/* ── 通常商品 ── */}
      <div className="px-4 pt-4 pb-2">
        <h2 className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-3">
          通常商品
        </h2>
        <div className="space-y-3">
          {regularProducts.map((product) => {
            const inv = inventory[product.id]
            return (
              <ProductInventoryRow
                key={product.id}
                name={product.name}
                stock={inv?.stock ?? 0}
                isSoldOut={inv?.isSoldOut ?? false}
                onSetStock={(v) => onSetStock(product.id, v)}
                onToggleSoldOut={() => onToggleSoldOut(product.id)}
              />
            )
          })}
        </div>
      </div>

      {/* ── 市販菓子 ── */}
      <div className="px-4 pt-2 pb-6">
        <h2 className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-3">
          市販菓子
        </h2>
        <div className="space-y-3">
          {kishoProducts.map((product) => {
            const inv = inventory[product.id]
            return (
              <ProductInventoryRow
                key={product.id}
                name={product.name}
                stock={inv?.stock ?? 0}
                isSoldOut={inv?.isSoldOut ?? false}
                onSetStock={(v) => onSetStock(product.id, v)}
                onToggleSoldOut={() => onToggleSoldOut(product.id)}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ── 商品ごとの在庫行 ──
interface ProductInventoryRowProps {
  name: string
  stock: number
  isSoldOut: boolean
  onSetStock: (value: number) => void
  onToggleSoldOut: () => void
}

function ProductInventoryRow({
  name,
  stock,
  isSoldOut,
  onSetStock,
  onToggleSoldOut,
}: ProductInventoryRowProps) {
  // 入力中の文字列（空欄を許可するため。null のときは stock を表示）
  const [draft, setDraft] = useState<string | null>(null)
  // 在庫0なのに売り切れ設定が未設定
  const needsSoldOut = stock === 0 && !isSoldOut

  return (
    <div className={`bg-white border rounded-xl px-4 py-3 ${
      isSoldOut ? 'border-red-200 bg-red-50' : needsSoldOut ? 'border-amber-400 bg-amber-50' : 'border-stone-200'
    }`}>
      {/* 商品名 + 売り切れバッジ */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-stone-800">{name}</span>
          {needsSoldOut && (
            <span className="text-xs font-bold text-red-700 bg-red-100 border border-red-300 px-1.5 py-0.5 rounded">
              ⚠ 在庫0・売り切れ未設定
            </span>
          )}
          {isSoldOut && (
            <span className="text-xs font-bold text-red-600 bg-red-100 px-1.5 py-0.5 rounded">
              売り切れ
            </span>
          )}
        </div>

        {/* 売り切れトグル */}
        <button
          type="button"
          onClick={onToggleSoldOut}
          className={`text-xs font-bold px-3 py-1.5 rounded-full border transition-colors ${
            isSoldOut
              ? 'border-red-400 text-red-600 bg-white active:bg-red-50'
              : 'border-stone-300 text-stone-500 bg-white active:bg-stone-50'
          }`}
        >
          {isSoldOut ? '売り切れ解除' : '売り切れにする'}
        </button>
      </div>

      {/* 残数編集 */}
      <div className="flex items-center gap-3">
        <span className="text-xs text-stone-500 w-8">残数</span>
        <button
          type="button"
          onClick={() => { setDraft(null); onSetStock(stock - 1) }}
          disabled={stock <= 0}
          className="w-9 h-9 rounded-full border-2 border-stone-300 text-stone-600 text-lg font-bold flex items-center justify-center disabled:opacity-30 active:bg-stone-100 transition-colors"
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min="0"
          value={draft ?? String(stock)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            setDraft(e.target.value)
            const v = parseInt(e.target.value, 10)
            if (!isNaN(v)) onSetStock(v)
          }}
          onBlur={() => {
            // 空欄のまま確定した場合は 0 として保存
            if (draft !== null && isNaN(parseInt(draft, 10))) onSetStock(0)
            setDraft(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          className="w-16 text-center text-xl font-bold text-stone-800 border border-stone-300 rounded-lg py-1 tabular-nums"
        />
        <button
          type="button"
          onClick={() => { setDraft(null); onSetStock(stock + 1) }}
          className="w-9 h-9 rounded-full bg-stone-700 text-white text-lg font-bold flex items-center justify-center active:bg-stone-800 transition-colors"
        >
          ＋
        </button>
      </div>
    </div>
  )
}
