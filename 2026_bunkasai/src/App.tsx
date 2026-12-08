import { useState } from 'react'
import { CompletePage } from './components/CompletePage'
import { ConfirmModal } from './components/ConfirmModal'
import { GroupSelectModal } from './components/GroupSelectModal'
import { GroupSummary } from './components/GroupSummary'
import { KishoSection } from './components/KishoSection'
import { PinGate } from './components/PinGate'
import { ProductRow } from './components/ProductRow'
import { SetupNotice } from './components/SetupNotice'
import { SyncBadge } from './components/SyncBadge'
import { isFirebaseConfigured } from './firebase/client'
import { useCloudStore } from './hooks/useCloudStore'
import { useDeviceSettings } from './hooks/useDeviceSettings'
import { useRegister } from './hooks/useRegister'
import { AdminPage } from './pages/AdminPage'
import type { AppScreen, AppSettings, Discount, Inventory, Product, SyncStatus } from './types'

/**
 * AppRoot
 * Firestore 同期ストア（useCloudStore）と端末設定（運営モード）を生成し、
 * レジ画面と管理画面の両方に共有する。
 */
function App() {
  if (!isFirebaseConfigured) return <SetupNotice />
  return <AppMain />
}

function AppMain() {
  const [appScreen, setAppScreen] = useState<AppScreen>('register')
  const [adminUnlocked, setAdminUnlocked] = useState(false)

  // 運営モードは端末ごと（他端末の操作で切り替わらない）
  const { operationMode, setOperationMode } = useDeviceSettings()
  const cloud = useCloudStore()

  const settings: AppSettings = { ...cloud.shared, operationMode }

  const register = useRegister({
    inventory: cloud.inventory,
    discounts: settings.discounts,
    discountEnabled: settings.discountEnabled,
    regularProducts: cloud.regularProducts,
    kishoSetPrice: cloud.kishoSetPrice,
    operationMode,
    groups: cloud.groups,
    transactions: cloud.transactions,
    onCreateGroup: cloud.createGroup,
    onAddTransaction: cloud.addTransaction,
    onCancelTransaction: cloud.cancelTransaction,
  })

  const openAdmin = () => {
    setAdminUnlocked(false)
    setAppScreen('admin')
  }
  const closeAdmin = () => {
    setAdminUnlocked(false)
    setAppScreen('register')
  }

  if (appScreen === 'admin') {
    // 管理画面は4桁PINで保護
    if (!adminUnlocked) {
      return (
        <PinGate pin={cloud.adminPin} onUnlock={() => setAdminUnlocked(true)} onCancel={closeAdmin} />
      )
    }
    return (
      <AdminPage
        groups={cloud.groups}
        transactions={cloud.transactions}
        inventory={cloud.inventory}
        settings={settings}
        sync={cloud.sync}
        onCancelTransaction={cloud.cancelTransaction}
        onSetStock={cloud.setStock}
        onToggleSoldOut={cloud.toggleSoldOut}
        onToggleShowKisho={cloud.toggleShowKisho}
        onToggleDiscountEnabled={cloud.toggleDiscountEnabled}
        onAddDiscount={cloud.addDiscount}
        onRemoveDiscount={cloud.removeDiscount}
        onUpdateDiscount={cloud.updateDiscount}
        onSetPrice={cloud.setPrice}
        onSetOperationMode={setOperationMode}
        onSetEventDate={cloud.setEventDate}
        onResetData={cloud.resetData}
        onChangePin={cloud.setAdminPin}
        onBack={closeAdmin}
      />
    )
  }

  return (
    <RegisterView
      register={register}
      inventory={cloud.inventory}
      regularProducts={cloud.regularProducts}
      kishoSetPrice={cloud.kishoSetPrice}
      showKisho={settings.showKisho}
      discountEnabled={settings.discountEnabled}
      discounts={settings.discounts}
      isTestMode={operationMode === 'test'}
      sync={cloud.sync}
      onOpenAdmin={openAdmin}
    />
  )
}
// ── レジ画面ビュー ──
type RegisterHook = ReturnType<typeof useRegister>

function RegisterView({
  register,
  inventory,
  regularProducts,
  kishoSetPrice,
  showKisho,
  discountEnabled,
  discounts,
  isTestMode,
  sync,
  onOpenAdmin,
}: {
  register: RegisterHook
  inventory: Inventory
  regularProducts: Product[]
  kishoSetPrice: number
  showKisho: boolean
  discountEnabled: boolean
  discounts: Discount[]
  isTestMode: boolean
  sync: SyncStatus
  onOpenAdmin: () => void
}) {
  const {
    cart,
    kishoSets,
    receivedInput,
    screen,
    currentGroup,
    displaySummary,
    lastTransaction,
    kishoPairs,
    totalAmount,
    totalCount,
    completeSets,
    receivedAmount,
    changeAmount,
    subtotalAmount,
    discountAmount,
    appliedDiscounts,
    discountCounts,
    setReceivedInput,
    handleChangeDiscountCount,
    handleIncrement,
    handleDecrement,
    handleAddKishoSet,
    handleRemoveKishoSet,
    handleSetKishoItem,
    handleOpenGroupSelect,
    handleCreateNewGroup,
    handleSelectExistingGroup,
    handleOpenConfirm,
    handleComplete,
    handleNextTransaction,
    handleCloseConfirm,
  } = register

  const canConfirm = totalAmount > 0 && receivedAmount >= totalAmount && currentGroup !== null

  return (
    <>
      <div className="flex flex-col h-svh overflow-hidden bg-white">
        {/* ── ヘッダー（全幅）── */}
        <header className="px-3 py-2 bg-amber-700 text-white shrink-0 flex items-center justify-between gap-2">
          <h1 className="text-sm font-bold tracking-wide shrink-0">会計</h1>
          <button
            type="button"
            onClick={handleOpenGroupSelect}
            className="flex items-center gap-1 bg-amber-600 hover:bg-amber-500 active:bg-amber-800 px-2.5 py-1 rounded-lg transition-colors"
          >
            <span className="text-sm font-bold">
              {currentGroup ? currentGroup.groupNumber : '未選択'}
            </span>
            <span className="text-xs text-amber-200">▼</span>
          </button>
          <SyncBadge sync={sync} compact />
          <button
            type="button"
            onClick={onOpenAdmin}
            className="text-amber-200 text-xs px-2 py-1 active:text-white transition-colors shrink-0"
          >
            管理
          </button>
        </header>

        {isTestMode && (
          <div className="bg-red-600 text-white text-center text-xs font-bold py-1 shrink-0">
            テストモード（集計・CSVの対象外）
          </div>
        )}

        {/* ── メインエリア（上部約2/3: 左=商品一覧、右=グループ累計+おつり）── */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* 左エリア：商品リスト（拡大された商品選択領域） */}
          <div className="flex-1 min-w-0 overflow-y-auto px-3">
            <div className="py-1">
              {/* 通常商品 */}
              {regularProducts.map((product) => (
                <ProductRow
                  key={product.id}
                  product={product}
                  cartItem={cart.find((i) => i.product.id === product.id)}
                  inventoryItem={inventory[product.id]}
                  onIncrement={handleIncrement}
                  onDecrement={handleDecrement}
                />
              ))}

              {/* 市販菓子セクション */}
              {showKisho && (
                <KishoSection
                  kishoSets={kishoSets}
                  kishoSetPrice={kishoSetPrice}
                  inventory={inventory}
                  onAddSet={handleAddKishoSet}
                  onRemoveSet={handleRemoveKishoSet}
                  onSetItem={handleSetKishoItem}
                />
              )}
            </div>
          </div>

          {/* 右エリア：グループ累計（最小幅56px・高さはメインエリア下端まで＝下側約1/3削減） */}
          <div className="w-14 shrink-0 border-l border-stone-200 bg-stone-50">
            <GroupSummary
              summary={displaySummary}
              groupNumber={currentGroup?.groupNumber}
              showKisho={showKisho}
              kishoPairs={kishoPairs}
            />
          </div>
        </div>

        {/* ── フッター（全幅、画面下側約1/3）── */}
        <footer className="shrink-0 border-t-2 border-stone-200 bg-white px-4 py-3 space-y-2.5">
          {/* 注文数 + 合計金額（合計金額を大きく強調） */}
          <div className="flex items-end justify-between">
            <div className="text-xs text-stone-500 pb-1">
              注文数
              <span className="ml-1 font-semibold text-stone-700 tabular-nums">
                {totalCount > 0 ? `${totalCount}個` : '—'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xs font-bold text-stone-500 tracking-wide">合計</span>
              <span
                className={`text-3xl sm:text-4xl font-black tabular-nums tracking-tight ${
                  totalAmount > 0 ? 'text-amber-700' : 'text-stone-300'
                }`}
              >
                ¥{totalAmount.toLocaleString()}
              </span>
            </div>
          </div>

          {/* 割引（割引機能ONのみ表示・複数適用可） */}
          {discountEnabled && discounts.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-2.5 py-2 space-y-1.5 max-h-32 overflow-y-auto">
              <div className="text-xs font-bold text-blue-700">割引</div>
              {discounts.map((d) => {
                const count = discountCounts[d.id] ?? 0
                return (
                  <div key={d.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-stone-800">{d.name}</span>
                      <span className="text-xs text-blue-600 ml-1.5">−{d.amount.toLocaleString()}円</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleChangeDiscountCount(d.id, -1)}
                        disabled={count === 0}
                        aria-label={`${d.name}を減らす`}
                        className="w-8 h-8 rounded-full border-2 border-stone-300 bg-white text-stone-600 font-bold disabled:opacity-30"
                      >
                        −
                      </button>
                      <span className={`w-6 text-center font-bold tabular-nums ${count > 0 ? 'text-blue-700' : 'text-stone-300'}`}>
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleChangeDiscountCount(d.id, 1)}
                        aria-label={`${d.name}を増やす`}
                        className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold"
                      >
                        ＋
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {/* お預かり と おつり（同等面積で横並び、おつりは太字で目立たせる） */}
          <div className="grid grid-cols-2 gap-2">
            {/* お預かり */}
            <div className="flex items-center justify-between bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-2 min-h-[50px]">
              <label htmlFor="received-input" className="text-xs font-medium text-stone-500 shrink-0">
                お預かり
              </label>
              <div className="flex items-center justify-end gap-0.5 flex-1 min-w-0">
                <span className="text-xs text-stone-400">¥</span>
                <input
                  id="received-input"
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  min="0"
                  value={receivedInput}
                  onChange={(e) => setReceivedInput(e.target.value)}
                  placeholder="0"
                  className="w-full text-right text-lg font-bold text-stone-800 bg-transparent outline-none tabular-nums placeholder:text-stone-300"
                />
              </div>
            </div>

            {/* おつり（太字で強調） */}
            <div
              className={`flex items-center justify-between rounded-xl px-2.5 py-2 min-h-[50px] border transition-colors ${
                receivedInput !== '' && changeAmount < 0
                  ? 'border-red-300 bg-red-50'
                  : receivedInput !== '' && changeAmount >= 0
                  ? 'border-amber-400 bg-amber-50 shadow-sm'
                  : 'border-stone-200 bg-stone-50'
              }`}
            >
              <span
                className={`text-xs font-extrabold shrink-0 ${
                  receivedInput !== '' && changeAmount < 0
                    ? 'text-red-600'
                    : receivedInput !== '' && changeAmount >= 0
                    ? 'text-amber-800'
                    : 'text-stone-700'
                }`}
              >
                {receivedInput !== '' && changeAmount < 0 ? '不足' : 'おつり'}
              </span>
              <span
                className={`text-lg font-black tabular-nums truncate text-right flex-1 min-w-0 ${
                  receivedInput === ''
                    ? 'text-stone-300'
                    : changeAmount < 0
                    ? 'text-red-600'
                    : 'text-amber-700'
                }`}
              >
                {receivedInput === ''
                  ? '—'
                  : `¥${Math.abs(changeAmount).toLocaleString()}`}
              </span>
            </div>
          </div>

          {/* 会計確認ボタン */}
          <div>
            <button
              type="button"
              onClick={handleOpenConfirm}
              disabled={!canConfirm}
              className="w-full py-3.5 rounded-xl bg-amber-600 text-white text-base font-bold disabled:opacity-30 disabled:cursor-not-allowed active:bg-amber-700 transition-colors shadow-md"
            >
              {currentGroup === null ? 'グループを選択してください' : '会計確認'}
            </button>
          </div>
        </footer>
      </div>

      {/* グループ選択 */}
      {screen === 'groupSelect' && (
        <GroupSelectModal
          groups={register.modeGroups}
          offline={sync.state === 'offline'}
          creating={register.isCreatingGroup}
          errorMessage={register.groupError}
          onCreateNew={handleCreateNewGroup}
          onSelectExisting={handleSelectExistingGroup}
        />
      )}

      {/* 会計確認モーダル */}
      {screen === 'confirm' && currentGroup && (
        <ConfirmModal
          cart={cart}
          kishoSets={kishoSets}
          subtotalAmount={subtotalAmount}
          discountAmount={discountAmount}
          appliedDiscounts={appliedDiscounts}
          totalAmount={totalAmount}
          totalCount={totalCount}
          completeSets={completeSets}
          receivedAmount={receivedAmount}
          changeAmount={changeAmount}
          groupNumber={currentGroup.groupNumber}
          summary={displaySummary}
          kishoPairs={kishoPairs}
          submitting={register.isSubmitting}
          onConfirm={handleComplete}
          onBack={handleCloseConfirm}
        />
      )}

      {/* 会計完了画面 */}
      {screen === 'complete' && lastTransaction && currentGroup && (
        <CompletePage
          transactionNumber={lastTransaction.transactionNumber}
          groupNumber={currentGroup.groupNumber}
          totalAmount={lastTransaction.totalAmount}
          changeAmount={lastTransaction.changeAmount}
          onNext={handleNextTransaction}
        />
      )}
    </>
  )
}

export default App
