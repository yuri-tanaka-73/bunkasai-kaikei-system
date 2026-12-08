import { useState } from 'react'
import { InventoryTab } from '../components/InventoryTab'
import { StatsTab } from '../components/StatsTab'
import { ALL_PRODUCTS, DEFAULT_PRICES, KISHO_SET_KEY, REGULAR_PRODUCTS } from '../data/products'
import { downloadTransactionsCsv } from '../utils/exportCsv'
import type { AppSettings, Discount, Group, Inventory, KishoSet, OperationMode, SyncStatus, Transaction } from '../types'
import { ResetModal } from '../components/ResetModal'
import { SyncBadge } from '../components/SyncBadge'
import { PinChangeModal } from '../components/PinChangeModal'

interface AdminPageProps {
  groups: Group[]
  transactions: Transaction[]
  inventory: Inventory
  settings: AppSettings
  onCancelTransaction: (transId: string) => void
  onSetStock: (productId: string, stock: number) => void
  onToggleSoldOut: (productId: string) => void
  onToggleShowKisho: () => void
  onToggleDiscountEnabled: () => void
  onAddDiscount: (name: string, amount: number) => void
  onRemoveDiscount: (discountId: string) => void
  onUpdateDiscount: (discountId: string, name: string, amount: number) => void
  onSetPrice: (key: string, price: number) => void
  onSetOperationMode: (mode: OperationMode) => void
  onSetEventDate: (key: 'day1' | 'day2', date: string) => void
  onResetData: (mode: OperationMode) => Promise<{ ok: boolean; message?: string }>
  onChangePin: (pin: string) => void
  sync: SyncStatus
  onBack: () => void
}

type AdminTab = 'stats' | 'history' | 'groups' | 'inventory' | 'price' | 'discount'

export function AdminPage({
  groups,
  transactions,
  inventory,
  settings,
  onCancelTransaction,
  onSetStock,
  onToggleSoldOut,
  onToggleShowKisho,
  onToggleDiscountEnabled,
  onAddDiscount,
  onRemoveDiscount,
  onUpdateDiscount,
  onSetPrice,
  onSetOperationMode,
  onSetEventDate,
  onResetData,
  onChangePin,
  sync,
  onBack,
}: AdminPageProps) {
  const [tab, setTab] = useState<AdminTab>('stats')
  const [resetTarget, setResetTarget] = useState<OperationMode | null>(null)
  const [showPinChange, setShowPinChange] = useState(false)
  const liveCount = transactions.filter((t) => t.mode === 'live').length
  const [selectedTransId, setSelectedTransId] = useState<string | null>(null)

  const selectedTrans = transactions.find((t) => t.id === selectedTransId) ?? null
  const selectedGroup = selectedTrans
    ? groups.find((g) => g.id === selectedTrans.groupId)
    : null

  const formatTime = (d: Date) =>
    `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

  // ── 会計詳細画面 ──
  if (selectedTrans) {
    return (
      <div className="flex flex-col h-svh bg-white">
        <header className="px-4 py-3 bg-stone-800 text-white shrink-0 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedTransId(null)}
            className="text-stone-300 text-lg pr-2"
            aria-label="戻る"
          >‹</button>
          <h1 className="text-base font-bold flex-1">会計詳細</h1>
          {selectedTrans.mode === 'test' && (
            <span className="text-xs bg-red-500 text-white px-2 py-0.5 rounded-full">テスト</span>
          )}
          {selectedTrans.isCancelled && (
            <span className="text-xs bg-red-600 text-white px-2 py-0.5 rounded-full">取消済</span>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          <div className="flex gap-3">
            <div className="flex-1 bg-stone-50 rounded-xl px-4 py-3 text-center">
              <div className="text-xs text-stone-400 mb-1">会計番号</div>
              <div className="text-2xl font-bold text-stone-800">{selectedTrans.transactionNumber}</div>
            </div>
            <div className="flex-1 bg-amber-50 rounded-xl px-4 py-3 text-center">
              <div className="text-xs text-stone-400 mb-1">グループ</div>
              <div className="text-2xl font-bold text-amber-700">{selectedGroup?.groupNumber ?? '—'}</div>
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-2 bg-stone-50 rounded-xl">
            <span className="text-sm text-stone-500">会計時刻</span>
            <span className="text-base font-bold text-stone-700">{formatTime(selectedTrans.createdAt)}</span>
          </div>

          {/* 通常商品 */}
          <section>
            <h2 className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-2 px-1">注文内容</h2>
            <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
              {selectedTrans.items.map((item) => (
                <div key={item.product.id} className="flex items-center justify-between px-4 py-3 border-b border-stone-100 last:border-none">
                  <span className="text-base text-stone-700">{item.product.name}</span>
                  <div className="flex items-center gap-4">
                    <span className="text-base font-bold text-stone-800 tabular-nums">×{item.quantity}</span>
                    <span className="text-sm text-stone-500 tabular-nums w-16 text-right">
                      ¥{(item.product.price * item.quantity).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}

              {/* 市販菓子セット（あれば） */}
              {selectedTrans.kishoSets && selectedTrans.kishoSets.length > 0 && (
                <>
                  <div className="px-4 py-1.5 bg-amber-50 border-b border-stone-100">
                    <span className="text-xs font-bold text-amber-600">
                      市販菓子セット × {selectedTrans.kishoSets.length}
                    </span>
                  </div>
                  {selectedTrans.kishoSets.map((set, i) => (
                    <KishoSetDetailRow key={set.id} set={set} index={i} price={selectedTrans.kishoSetPrice} />
                  ))}
                </>
              )}
            </div>
          </section>

          <section className="space-y-2">
            {selectedTrans.discountAmount > 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-stone-500">小計</span>
                  <span className="text-base text-stone-700 tabular-nums">¥{selectedTrans.subtotalAmount.toLocaleString()}</span>
                </div>
                {selectedTrans.appliedDiscounts.map((d) => (
                  <div key={d.id} className="flex items-center justify-between text-blue-700">
                    <span className="text-sm">{d.name} ×{d.count}（−{d.amount.toLocaleString()}円）</span>
                    <span className="text-sm font-bold tabular-nums">−{(d.amount * d.count).toLocaleString()}円</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between px-4 py-2">
              <span className="text-sm text-stone-500">合計金額</span>
              <span className="text-xl font-bold text-amber-700 tabular-nums">¥{selectedTrans.totalAmount.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-2">
              <span className="text-sm text-stone-500">お預かり</span>
              <span className="text-base text-stone-700 tabular-nums">¥{selectedTrans.receivedAmount.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-2 bg-amber-50 rounded-xl">
              <span className="text-sm font-bold text-amber-800">おつり</span>
              <span className="text-xl font-bold text-amber-700 tabular-nums">¥{selectedTrans.changeAmount.toLocaleString()}</span>
            </div>
          </section>
        </div>

        {!selectedTrans.isCancelled && (
          <div className="shrink-0 px-4 py-4 border-t border-stone-200">
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`${selectedTrans.transactionNumber} を取消しますか？`)) {
                  onCancelTransaction(selectedTrans.id)
                  setSelectedTransId(null)
                }
              }}
              className="w-full py-4 rounded-xl border-2 border-red-400 text-red-600 font-bold text-base active:bg-red-50 transition-colors"
            >
              この会計を取消する
            </button>
          </div>
        )}
      </div>
    )
  }

  // ── 一覧画面 ──
  return (
    <div className="flex flex-col h-svh bg-white">
      <header className="px-4 py-3 bg-stone-800 text-white shrink-0 flex items-center gap-3">
        <button type="button" onClick={onBack} className="text-stone-300 text-lg pr-2" aria-label="レジに戻る">‹</button>
        <h1 className="text-base font-bold flex-1">管理画面</h1>
        <button
          type="button"
          onClick={() => setShowPinChange(true)}
          className="text-xs text-stone-300 border border-stone-500 rounded-lg px-2 py-1"
        >
          PIN変更
        </button>
        <SyncBadge sync={sync} />
      </header>

      {/* 運営モード */}
      <div className={`px-4 py-2 shrink-0 flex items-center gap-2 border-b ${settings.operationMode === 'test' ? 'bg-red-50 border-red-200' : 'bg-stone-50 border-stone-200'}`}>
        <span className="text-xs font-bold text-stone-500 shrink-0">モード</span>
        <div className="flex rounded-lg overflow-hidden border border-stone-300 shrink-0">
          {([['live', '本番'], ['test', 'テスト']] as [OperationMode, string][]).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => onSetOperationMode(m)}
              aria-pressed={settings.operationMode === m}
              className={`px-3 py-1 text-xs font-bold ${
                settings.operationMode === m
                  ? m === 'test' ? 'bg-red-600 text-white' : 'bg-amber-600 text-white'
                  : 'bg-white text-stone-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 文化祭日程設定（統計の1日目・2日目の判定基準） */}
      <div className="px-4 py-2 shrink-0 flex items-center gap-2 border-b border-stone-200 bg-white">
        <span className="text-xs font-bold text-stone-500 shrink-0">文化祭日程</span>
        {([['day1', '1日目'], ['day2', '2日目']] as const).map(([key, label]) => (
          <label key={key} className="flex items-center gap-1 flex-1 min-w-0">
            <span className="text-xs text-stone-500 shrink-0">{label}</span>
            <input
              type="date"
              value={settings.eventDates[key]}
              onChange={(e) => e.target.value && onSetEventDate(key, e.target.value)}
              className="flex-1 min-w-0 text-xs border border-stone-300 rounded-lg px-1.5 py-1 outline-none"
            />
          </label>
        ))}
      </div>

      {/* タブ */}
      <div className="flex border-b border-stone-200 shrink-0 bg-white">
        {([
          { key: 'stats',     label: '統計' },
          { key: 'history',   label: '履歴' },
          { key: 'groups',    label: 'グループ' },
          { key: 'inventory', label: '在庫' },
          { key: 'price',     label: '価格' },
          { key: 'discount',  label: '割引' },
        ] as { key: AdminTab; label: string }[]).map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex-1 py-3 text-xs font-bold border-b-2 transition-colors ${
              tab === key
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-stone-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── 履歴タブ ── */}
      {tab === 'history' && (
        <div className="flex-1 overflow-y-auto">
          <div className="px-4 py-2 border-b border-stone-100 flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setResetTarget('live')}
              className="text-xs px-3 py-2 rounded-lg border border-red-400 text-red-600 font-bold"
            >
              本番データ初期化
            </button>
            <button
              type="button"
              onClick={() => setResetTarget('test')}
              className="text-xs px-3 py-2 rounded-lg border border-red-400 text-red-600 font-bold"
            >
              テストデータ初期化
            </button>
            <button
              type="button"
              onClick={() => downloadTransactionsCsv(transactions, groups)}
              disabled={liveCount === 0}
              className="text-xs px-3 py-2 rounded-lg bg-stone-800 text-white font-bold disabled:opacity-30 ml-auto"
            >
              CSV出力
            </button>
          </div>
          {transactions.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-stone-400 text-sm">会計履歴がありません</div>
          ) : (
            <div className="divide-y divide-stone-100">
              {[...transactions].reverse().map((trans) => {
                const group = groups.find((g) => g.id === trans.groupId)
                return (
                  <button
                    key={trans.id}
                    type="button"
                    onClick={() => setSelectedTransId(trans.id)}
                    className="w-full px-4 py-3 text-left flex items-center gap-3 active:bg-stone-50 transition-colors"
                  >
                    <div className="shrink-0 w-16">
                      <div className={`text-base font-bold tabular-nums ${trans.isCancelled ? 'text-stone-400' : 'text-stone-800'}`}>
                        {trans.transactionNumber}
                      </div>
                      <div className="text-xs text-amber-600 font-medium">{group?.groupNumber ?? '—'}</div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-stone-500">{formatTime(trans.createdAt)}</div>
                      {trans.isCancelled && <span className="text-xs text-red-500 font-bold">取消済</span>}
                      {trans.mode === 'test' && <span className="text-xs text-white bg-red-500 rounded px-1 ml-1">テスト</span>}
                      {trans.kishoSets && trans.kishoSets.length > 0 && (
                        <span className="text-xs text-amber-500 ml-1">市販{trans.kishoSets.length}セット</span>
                      )}
                      {trans.appliedDiscounts.length > 0 && (
                        <div className="text-xs text-blue-600">
                          {trans.appliedDiscounts
                            .map((d) => `${d.name}×${d.count}（−${d.amount * d.count}円）`)
                            .join(' / ')}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <div className={`text-base font-bold tabular-nums ${trans.isCancelled ? 'text-stone-300 line-through' : 'text-stone-700'}`}>
                        ¥{trans.totalAmount.toLocaleString()}
                      </div>
                    </div>
                    <span className="text-stone-300 text-lg shrink-0">›</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ── グループタブ ── */}
      {tab === 'groups' && (
        <div className="flex-1 overflow-y-auto">
          {groups.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-stone-400 text-sm">グループがありません</div>
          ) : (
            <div className="divide-y divide-stone-100">
              {[...groups].reverse().map((group) => (
                <div key={group.id} className="px-4 py-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xl font-bold text-amber-700">{group.groupNumber}</div>
                    <div className="text-xs text-stone-500">
                      {group.summary.transactionCount}会計 ／ {group.summary.customerCount}人
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 text-sm">
                    {(['matcha', 'nerikiri', 'kuzumanju', 'domyoji'] as const).map((key) => {
                      const labels = { matcha: 'ま', nerikiri: 'ね', kuzumanju: 'く', domyoji: 'ど' }
                      const val = group.summary[key]
                      return val > 0 ? (
                        <span key={key} className="text-stone-600">
                          {labels[key]}<span className="font-bold text-amber-700 ml-0.5">{val}</span>
                        </span>
                      ) : null
                    })}
                    {Object.entries(group.summary.kishoBreakdown ?? {}).map(([id, qty]) =>
                      qty > 0 ? (
                        <KishoChip key={id} productId={id} quantity={qty} />
                      ) : null
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── 統計タブ ── */}
      {tab === 'stats' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          <StatsTab transactions={transactions} eventDates={settings.eventDates} />
        </div>
      )}

      {/* ── 在庫タブ ── */}
      {tab === 'inventory' && (
        <InventoryTab
          inventory={inventory}
          settings={settings}
          onSetStock={onSetStock}
          onToggleSoldOut={onToggleSoldOut}
          onToggleShowKisho={onToggleShowKisho}
        />
      )}

      {/* ── 価格タブ ── */}
      {tab === 'price' && <PriceTab settings={settings} onSetPrice={onSetPrice} />}

      {/* ── 割引タブ ── */}
      {tab === 'discount' && (
        <DiscountTab
          settings={settings}
          onToggleDiscountEnabled={onToggleDiscountEnabled}
          onAddDiscount={onAddDiscount}
          onRemoveDiscount={onRemoveDiscount}
          onUpdateDiscount={onUpdateDiscount}
        />
      )}

      {showPinChange && (
        <PinChangeModal onChange={onChangePin} onClose={() => setShowPinChange(false)} />
      )}

      {resetTarget && (
        <ResetModal
          targetLabel={resetTarget === 'live' ? '本番データ' : 'テストデータ'}
          onExecute={() => onResetData(resetTarget)}
          onClose={() => setResetTarget(null)}
        />
      )}
    </div>
  )
}

// 市販菓子セットの詳細行（会計詳細用）
function KishoSetDetailRow({ set, index, price }: { set: KishoSet; index: number; price: number }) {
  const p1 = ALL_PRODUCTS.find((p) => p.id === set.item1)
  const p2 = ALL_PRODUCTS.find((p) => p.id === set.item2)
  return (
    <div className="flex items-center justify-between px-4 py-2.5 border-b border-stone-100 last:border-none bg-amber-50/50">
      <span className="text-sm text-amber-800">
        {index + 1}. {p1?.name ?? '—'} ＋ {p2?.name ?? '—'}
      </span>
      <span className="text-sm font-bold text-amber-700 tabular-nums">¥{price.toLocaleString()}</span>
    </div>
  )
}

// 市販菓子の略号チップ（グループ一覧用）
function KishoChip({ productId, quantity }: { productId: string; quantity: number }) {
  const product = ALL_PRODUCTS.find((p) => p.id === productId)
  if (!product) return null
  return (
    <span className="text-stone-600">
      {product.shortName}<span className="font-bold text-amber-700 ml-0.5">{quantity}</span>
    </span>
  )
}


// ── 割引設定タブ ──
function DiscountTab({
  settings,
  onToggleDiscountEnabled,
  onAddDiscount,
  onRemoveDiscount,
  onUpdateDiscount,
}: {
  settings: AppSettings
  onToggleDiscountEnabled: () => void
  onAddDiscount: (name: string, amount: number) => void
  onRemoveDiscount: (discountId: string) => void
  onUpdateDiscount: (discountId: string, name: string, amount: number) => void
}) {
  const [newName, setNewName]     = useState('')
  const [newAmount, setNewAmount] = useState('')
  const [editId, setEditId]       = useState<string | null>(null)
  const [editName, setEditName]   = useState('')
  const [editAmount, setEditAmount] = useState('')

  const handleAdd = () => {
    const amount = parseInt(newAmount, 10)
    if (!newName.trim() || isNaN(amount) || amount <= 0) return
    onAddDiscount(newName.trim(), amount)
    setNewName('')
    setNewAmount('')
  }

  const handleEditStart = (d: Discount) => {
    setEditId(d.id)
    setEditName(d.name)
    setEditAmount(String(d.amount))
  }

  const handleEditSave = () => {
    if (!editId) return
    const amount = parseInt(editAmount, 10)
    if (!editName.trim() || isNaN(amount) || amount <= 0) return
    onUpdateDiscount(editId, editName.trim(), amount)
    setEditId(null)
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
      {/* ON/OFF トグル */}
      <div className="flex items-center justify-between bg-stone-50 border border-stone-200 rounded-xl px-4 py-3">
        <div>
          <div className="text-sm font-bold text-stone-800">割引機能</div>
          <div className="text-xs text-stone-500 mt-0.5">
            ONにするとレジ画面に割引（複数適用可）が表示されます
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleDiscountEnabled}
          className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
            settings.discountEnabled ? 'bg-blue-500' : 'bg-stone-300'
          }`}
          aria-pressed={settings.discountEnabled}
        >
          <span
            className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
              settings.discountEnabled ? 'translate-x-6' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* 割引一覧 */}
      <section>
        <h2 className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-2 px-1">
          登録済み割引（{settings.discounts.length}件）
        </h2>

        {settings.discounts.length === 0 ? (
          <div className="text-stone-400 text-sm text-center py-6">
            割引が登録されていません
          </div>
        ) : (
          <div className="space-y-2">
            {settings.discounts.map((d) =>
              editId === d.id ? (
                // 編集中
                <div key={d.id} className="bg-blue-50 border border-blue-300 rounded-xl px-3 py-3 space-y-2">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="割引名称"
                    className="w-full text-sm border border-stone-300 rounded-lg px-2.5 py-1.5 outline-none"
                  />
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-stone-500">−¥</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      placeholder="金額"
                      className="flex-1 text-sm border border-stone-300 rounded-lg px-2.5 py-1.5 outline-none"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditId(null)}
                      className="flex-1 py-2 rounded-lg border border-stone-300 text-stone-600 text-sm font-bold"
                    >
                      キャンセル
                    </button>
                    <button
                      type="button"
                      onClick={handleEditSave}
                      className="flex-1 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold"
                    >
                      保存
                    </button>
                  </div>
                </div>
              ) : (
                // 表示
                <div
                  key={d.id}
                  className="flex items-center justify-between bg-white border border-stone-200 rounded-xl px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-bold text-stone-800">{d.name}</div>
                    <div className="text-xs text-blue-600 font-semibold">−¥{d.amount.toLocaleString()}</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleEditStart(d)}
                      className="text-xs px-3 py-1.5 rounded-lg border border-stone-300 text-stone-600 font-bold"
                    >
                      編集
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`「${d.name}」を削除しますか？`)) onRemoveDiscount(d.id)
                      }}
                      className="text-xs px-3 py-1.5 rounded-lg border border-red-300 text-red-600 font-bold"
                    >
                      削除
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </section>

      {/* 新規追加フォーム */}
      <section>
        <h2 className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-2 px-1">
          割引を追加
        </h2>
        <div className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-3 space-y-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="名称（例: お茶セット割）"
            className="w-full text-sm border border-stone-300 rounded-lg px-2.5 py-1.5 outline-none bg-white"
          />
          <div className="flex items-center gap-1">
            <span className="text-xs text-stone-500 shrink-0">−¥</span>
            <input
              type="number"
              inputMode="numeric"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              placeholder="割引金額（例: 50）"
              className="flex-1 text-sm border border-stone-300 rounded-lg px-2.5 py-1.5 outline-none bg-white"
            />
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!newName.trim() || !newAmount || parseInt(newAmount, 10) <= 0}
            className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold disabled:opacity-30 disabled:cursor-not-allowed"
          >
            追加
          </button>
        </div>
      </section>
    </div>
  )
}

// ── 価格設定タブ ──
function PriceTab({
  settings,
  onSetPrice,
}: {
  settings: AppSettings
  onSetPrice: (key: string, price: number) => void
}) {
  const rows = [
    ...REGULAR_PRODUCTS.map((p) => ({ key: p.id, label: p.name })),
    { key: KISHO_SET_KEY, label: '市販菓子セット（2個）' },
  ]
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const save = (key: string) => {
    const v = parseInt(drafts[key] ?? '', 10)
    if (isNaN(v) || v < 0) return
    onSetPrice(key, v)
    setDrafts((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
      <p className="text-xs text-stone-500 px-1 pb-1">
        変更した価格はレジ・確認画面・以降の履歴／集計に反映されます（過去の会計は当時の価格のまま）。
      </p>
      {rows.map(({ key, label }) => {
        const current = settings.prices[key] ?? DEFAULT_PRICES[key]
        const draft = drafts[key]
        const dirty = draft !== undefined && draft !== String(current)
        return (
          <div key={key} className="flex items-center gap-2 bg-white border border-stone-200 rounded-xl px-4 py-3">
            <div className="flex-1 min-w-0">
              <div className="text-sm font-bold text-stone-800">{label}</div>
              <div className="text-xs text-stone-400">現在 ¥{current.toLocaleString()}</div>
            </div>
            <span className="text-xs text-stone-500">¥</span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              aria-label={`${label}の価格`}
              value={draft ?? String(current)}
              onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
              className="w-20 text-right text-base font-bold border border-stone-300 rounded-lg px-2 py-1.5 outline-none tabular-nums"
            />
            <button
              type="button"
              onClick={() => save(key)}
              disabled={!dirty}
              className="text-xs px-3 py-2 rounded-lg bg-amber-600 text-white font-bold disabled:opacity-30"
            >
              保存
            </button>
          </div>
        )
      })}
    </div>
  )
}
