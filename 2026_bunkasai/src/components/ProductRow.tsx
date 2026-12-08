import type { CartItem, InventoryItem, Product } from '../types'

interface ProductRowProps {
  product: Product
  cartItem: CartItem | undefined
  inventoryItem: InventoryItem | undefined
  onIncrement: (product: Product) => void
  onDecrement: (product: Product) => void
}

/**
 * 商品1行コンポーネント
 * - 残数表示
 * - 売り切れ表示・非活性化
 */
export function ProductRow({
  product,
  cartItem,
  inventoryItem,
  onIncrement,
  onDecrement,
}: ProductRowProps) {
  const quantity   = cartItem?.quantity ?? 0
  const subtotal   = quantity * product.price
  const isSoldOut  = inventoryItem?.isSoldOut ?? false
  const stock      = inventoryItem?.stock ?? 0
  const isDisabled = isSoldOut
  // 在庫0なのに売り切れ設定が未設定（設定漏れの警告）
  const isStockWarning = stock === 0 && !isSoldOut

  return (
    <div
      className={`flex items-center gap-2 py-2.5 border-b border-stone-200 ${
        isDisabled ? 'opacity-50' : ''
      }`}
    >
      {/* 商品名（略称）と価格・在庫 */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={`font-bold text-base leading-tight ${
              isDisabled ? 'text-stone-400' : 'text-stone-800'
            }`}
          >
            {product.shortLabel}
          </span>
          {isSoldOut ? (
            <span className="text-[11px] font-bold text-red-500 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded leading-none">
              売り切れ
            </span>
          ) : (
            isStockWarning ? (
              <span className="text-[11px] font-black text-red-600 bg-red-50 border border-red-300 px-1.5 py-0.5 rounded leading-none">
                ⚠ 残り0
              </span>
            ) : (
              <span className="text-[11px] text-stone-400 leading-none">
                残り{stock}
              </span>
            )
          )}
        </div>
        <div className="text-xs text-stone-500 mt-0.5">
          ¥{product.price.toLocaleString()}
        </div>
      </div>

      {/* 数量コントロール */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onDecrement(product)}
          disabled={quantity === 0 || isDisabled}
          aria-label={`${product.name}を減らす`}
          className="w-9 h-9 rounded-full border-2 border-stone-300 bg-white text-stone-600 text-lg font-bold flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed active:bg-stone-100 transition-colors"
        >
          −
        </button>

        <span
          className={`w-7 text-center text-lg font-bold tabular-nums ${
            quantity > 0 ? 'text-amber-700' : 'text-stone-300'
          }`}
        >
          {quantity}
        </span>

        <button
          type="button"
          onClick={() => onIncrement(product)}
          disabled={isDisabled}
          aria-label={`${product.name}を増やす`}
          className="w-9 h-9 rounded-full bg-amber-600 text-white text-lg font-bold flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed active:bg-amber-700 transition-colors shadow-sm"
        >
          ＋
        </button>
      </div>

      {/* 小計 */}
      <div className="w-14 text-right shrink-0">
        {quantity > 0 ? (
          <span className="text-sm font-semibold text-stone-700 tabular-nums">
            ¥{subtotal.toLocaleString()}
          </span>
        ) : (
          <span className="text-sm text-stone-300">—</span>
        )}
      </div>
    </div>
  )
}
