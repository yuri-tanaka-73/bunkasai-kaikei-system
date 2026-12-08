import { KISHO_PRODUCTS } from '../data/products'
import type { Inventory, KishoSets } from '../types'

interface KishoSectionProps {
  kishoSets: KishoSets
  kishoSetPrice: number
  inventory: Inventory
  onAddSet: () => void
  onRemoveSet: (setId: string) => void
  onSetItem: (setId: string, slot: 'item1' | 'item2', productId: string | null) => void
}

export function KishoSection({
  kishoSets,
  kishoSetPrice,
  inventory,
  onAddSet,
  onRemoveSet,
  onSetItem,
}: KishoSectionProps) {
  const completeSets = kishoSets.filter((s) => s.item1 && s.item2).length

  return (
    <div className="border-t-2 border-dashed border-amber-300 pt-3 mt-2 pb-2">
      {/* ヘッダー */}
      <div className="flex items-center justify-between px-1 mb-3">
        <div>
          <span className="text-sm font-bold text-amber-700">市販菓子</span>
          <span className="text-xs text-amber-600 ml-2">
            セット ¥{kishoSetPrice.toLocaleString()}
          </span>
        </div>
        {kishoSets.length > 0 && (
          <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
            {completeSets}セット完成
          </span>
        )}
      </div>

      {/* セット一覧 */}
      <div className="space-y-3">
        {kishoSets.map((set, index) => {
          const isComplete = set.item1 !== null && set.item2 !== null
          return (
            <div
              key={set.id}
              className={`rounded-xl border-2 px-2.5 py-2.5 ${
                isComplete
                  ? 'border-amber-400 bg-amber-50'
                  : 'border-stone-200 bg-white'
              }`}
            >
              {/* セットヘッダー */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-stone-500">
                    セット {index + 1}
                  </span>
                  {isComplete ? (
                    <span key="complete" className="text-xs text-amber-600 font-bold">
                      ¥{kishoSetPrice}
                    </span>
                  ) : (
                    <span key="incomplete" className="text-xs text-stone-400">
                      未完成
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveSet(set.id)}
                  className="text-xs text-stone-400 border border-stone-200 rounded-lg px-2 py-0.5 active:bg-stone-50 transition-colors"
                >
                  削除
                </button>
              </div>

              {/* 1個目・2個目を横並び表示 */}
              <div className="grid grid-cols-2 gap-1.5 items-start">
                <SlotSelector
                  label="1個目"
                  selected={set.item1}
                  inventory={inventory}
                  onChange={(id) => onSetItem(set.id, 'item1', id)}
                />
                <SlotSelector
                  label="2個目"
                  selected={set.item2}
                  inventory={inventory}
                  onChange={(id) => onSetItem(set.id, 'item2', id)}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* セット追加ボタン */}
      <button
        type="button"
        onClick={onAddSet}
        className="mt-3 w-full py-3 rounded-xl border-2 border-dashed border-amber-400 text-amber-700 font-bold text-sm flex items-center justify-center gap-2 active:bg-amber-50 transition-colors"
      >
        <span className="text-lg leading-none">＋</span>
        セット追加
      </button>
    </div>
  )
}

// ── 1スロット分の商品選択UI（セレクトボックス方式）──
interface SlotSelectorProps {
  label: string
  selected: string | null
  inventory: Inventory
  onChange: (productId: string | null) => void
}

function SlotSelector({ label, selected, inventory, onChange }: SlotSelectorProps) {
  return (
    <div
      className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 border transition-colors ${
        selected
          ? 'bg-amber-100/70 border-amber-300'
          : 'bg-stone-50 border-stone-200'
      }`}
    >
      <span className="text-xs font-bold text-stone-600 shrink-0">
        {label}
      </span>
      <select
        value={selected ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
        className={`flex-1 min-w-0 bg-white border rounded px-1.5 py-1 text-xs font-bold outline-none transition-colors cursor-pointer ${
          selected
            ? 'border-amber-400 text-amber-900 font-extrabold'
            : 'border-stone-300 text-stone-500'
        }`}
      >
        <option value="">選択 ▼</option>
        {KISHO_PRODUCTS.map((product) => {
          const isSoldOut = inventory[product.id]?.isSoldOut ?? false
          const stock     = inventory[product.id]?.stock ?? 0
          return (
            <option
              key={product.id}
              value={product.id}
              disabled={isSoldOut}
            >
              {product.shortLabel}{isSoldOut ? ' (売り切れ)' : stock === 0 ? ' (⚠残0)' : ` (残${stock})`}
            </option>
          )
        })}
      </select>
    </div>
  )
}
