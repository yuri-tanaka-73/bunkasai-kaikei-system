import { useMemo, useState } from 'react'
import { ALL_PRODUCTS } from '../data/products'
import type {
  AppliedDiscount,
  CartItem,
  Discount,
  Group,
  GroupSummary,
  Inventory,
  KishoSets,
  OperationMode,
  Product,
  RegisterScreen,
  Transaction,
} from '../types'
import { calcSummaryDelta, emptyGroupSummary } from '../utils/summary'
import type { CreateGroupResult, StockItem, TransactionDraft } from './useCloudStore'

interface UseRegisterOptions {
  inventory: Inventory
  discounts: Discount[]
  discountEnabled: boolean
  regularProducts: Product[]
  kishoSetPrice: number
  operationMode: OperationMode
  /** 全モードのグループ（累計は会計履歴から導出済み） */
  groups: Group[]
  transactions: Transaction[]
  onCreateGroup: (mode: OperationMode) => Promise<CreateGroupResult>
  onAddTransaction: (draft: TransactionDraft, stockItems: StockItem[]) => Promise<Transaction>
  onCancelTransaction: (transId: string) => void
}

/**
 * レジ画面の入力状態を管理する。
 * 会計・グループ・在庫の永続化は useCloudStore（Firestore）が担当する。
 */
export function useRegister({
  inventory,
  discounts,
  discountEnabled,
  regularProducts,
  kishoSetPrice,
  operationMode,
  groups,
  transactions,
  onCreateGroup,
  onAddTransaction,
  onCancelTransaction,
}: UseRegisterOptions) {
  const [currentGroupId, setCurrentGroupId] = useState<string | null>(null)
  const [rawCart, setRawCart]                = useState<CartItem[]>([])
  const [kishoSets, setKishoSets]           = useState<KishoSets>([])
  const [receivedInput, setReceivedInput]   = useState<string>('')
  const [discountCounts, setDiscountCounts] = useState<Record<string, number>>({})
  const [screen, setScreen]                 = useState<RegisterScreen>('register')
  const [lastTransaction, setLastTransaction] = useState<Transaction | null>(null)
  const [isSubmitting, setIsSubmitting]     = useState(false)
  const [isCreatingGroup, setIsCreatingGroup] = useState(false)
  const [groupError, setGroupError]         = useState<string | null>(null)

  // ── カートに現在の価格を反映（価格変更が即時反映される）──
  const cart = useMemo<CartItem[]>(
    () =>
      rawCart.map((item) => {
        const latest = regularProducts.find((p) => p.id === item.product.id)
        return latest ? { ...item, product: latest } : item
      }),
    [rawCart, regularProducts]
  )

  // ── 合計金額（通常商品 + 完成セット数 × セット価格）──
  const { regularAmount, totalCount } = useMemo(() => {
    return cart.reduce(
      (acc, item) => ({
        regularAmount: acc.regularAmount + item.product.price * item.quantity,
        totalCount:    acc.totalCount    + item.quantity,
      }),
      { regularAmount: 0, totalCount: 0 }
    )
  }, [cart])

  const completeSets = useMemo(
    () => kishoSets.filter((s) => s.item1 !== null && s.item2 !== null).length,
    [kishoSets]
  )
  const kishoAmount   = completeSets * kishoSetPrice
  const subtotalAmount = regularAmount + kishoAmount

  // 適用中の割引（回数 > 0 のもの）
  const appliedDiscounts = useMemo<AppliedDiscount[]>(() => {
    if (!discountEnabled) return []
    return discounts
      .filter((d) => (discountCounts[d.id] ?? 0) > 0)
      .map((d) => ({ id: d.id, name: d.name, amount: d.amount, count: discountCounts[d.id] }))
  }, [discountEnabled, discounts, discountCounts])

  const discountAmount = appliedDiscounts.reduce((s, d) => s + d.amount * d.count, 0)
  const totalAmount    = Math.max(0, subtotalAmount - discountAmount)

  const handleChangeDiscountCount = (discountId: string, delta: number) => {
    setDiscountCounts((prev) => {
      const next = Math.max(0, (prev[discountId] ?? 0) + delta)
      return { ...prev, [discountId]: next }
    })
  }
  const receivedAmount = parseInt(receivedInput, 10) || 0
  const changeAmount   = receivedAmount - totalAmount

  // 現在のモードのグループのみ有効（モード切替で自動的に未選択になる）
  const modeGroups   = useMemo(() => groups.filter((g) => g.mode === operationMode), [groups, operationMode])
  const currentGroup = modeGroups.find((g) => g.id === currentGroupId) ?? null

  // 入力中を含めた表示用累計
  const currentDelta = useMemo(() => calcSummaryDelta(cart, kishoSets), [cart, kishoSets])

  const displaySummary = useMemo((): GroupSummary => {
    const base = currentGroup?.summary ?? emptyGroupSummary()
    const kb   = { ...base.kishoBreakdown }
    for (const [id, qty] of Object.entries(currentDelta.kishoBreakdown)) {
      kb[id] = (kb[id] ?? 0) + qty
    }
    return {
      matcha:     base.matcha     + currentDelta.matcha,
      nerikiri:   base.nerikiri   + currentDelta.nerikiri,
      kuzumanju:  base.kuzumanju  + currentDelta.kuzumanju,
      domyoji:    base.domyoji    + currentDelta.domyoji,
      kishoBreakdown: kb,
      kishoTotal: base.kishoTotal + currentDelta.kishoTotal,
      customerCount:    base.customerCount,
      transactionCount: base.transactionCount,
    }
  }, [currentGroup, currentDelta])

  // ── グループの市販菓子セット組み合わせ一覧（キッチンメモ形式: 桃栗, 抹そ 等） ──
  const kishoPairs = useMemo(() => {
    const pairs: string[] = []
    const getPairLabel = (item1: string | null, item2: string | null) => {
      if (!item1 || !item2) return null
      const p1 = ALL_PRODUCTS.find((p) => p.id === item1)
      const p2 = ALL_PRODUCTS.find((p) => p.id === item2)
      if (!p1 || !p2) return null
      return `${p1.shortName}${p2.shortName}`
    }

    // 1. 現在グループの確定済み会計（取消除く）
    if (currentGroup) {
      const groupTrans = transactions.filter(
        (t) => t.groupId === currentGroup.id && !t.isCancelled
      )
      for (const t of groupTrans) {
        for (const set of t.kishoSets) {
          const label = getPairLabel(set.item1, set.item2)
          if (label) pairs.push(label)
        }
      }
    }

    // 2. 現在入力中の会計の完成セット
    for (const set of kishoSets) {
      const label = getPairLabel(set.item1, set.item2)
      if (label) pairs.push(label)
    }

    return pairs
  }, [currentGroup, transactions, kishoSets])

  // ── 通常商品カート操作 ──
  const handleIncrement = (product: Product) => {
    if (inventory[product.id]?.isSoldOut) return
    setRawCart((prev) => {
      const ex = prev.find((i) => i.product.id === product.id)
      if (ex) return prev.map((i) => i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i)
      return [...prev, { product, quantity: 1 }]
    })
  }

  const handleDecrement = (product: Product) => {
    setRawCart((prev) => {
      const ex = prev.find((i) => i.product.id === product.id)
      if (!ex || ex.quantity <= 1) return prev.filter((i) => i.product.id !== product.id)
      return prev.map((i) => i.product.id === product.id ? { ...i, quantity: i.quantity - 1 } : i)
    })
  }

  // ── 市販菓子セット操作 ──
  const handleAddKishoSet = () => {
    setKishoSets((prev) => [
      ...prev,
      { id: `kset-${Date.now()}-${Math.random()}`, item1: null, item2: null },
    ])
  }

  const handleRemoveKishoSet = (setId: string) => {
    setKishoSets((prev) => prev.filter((s) => s.id !== setId))
  }

  const handleSetKishoItem = (setId: string, slot: 'item1' | 'item2', productId: string | null) => {
    setKishoSets((prev) =>
      prev.map((s) => (s.id === setId ? { ...s, [slot]: productId } : s))
    )
  }

  // ── グループ選択 ──
  const handleOpenGroupSelect = () => {
    setGroupError(null)
    setScreen('groupSelect')
  }

  const resetCart = () => {
    setRawCart([])
    setKishoSets([])
    setReceivedInput('')
    setDiscountCounts({})
  }

  // 新規グループ作成（採番のためオンライン必須）
  const handleCreateNewGroup = async () => {
    if (isCreatingGroup) return
    setGroupError(null)
    setIsCreatingGroup(true)
    const result = await onCreateGroup(operationMode)
    setIsCreatingGroup(false)
    if (!result.ok || !result.id) {
      setGroupError(
        result.reason === 'offline'
          ? 'オフラインのため新規グループを作成できません。接続が必要です。'
          : 'グループの作成に失敗しました。接続を確認してもう一度お試しください。'
      )
      return
    }
    setCurrentGroupId(result.id)
    // 入力中の商品・市販菓子・お預かりはそのまま保持する
    setScreen('register')
  }

  const handleSelectExistingGroup = (groupId: string) => {
    setCurrentGroupId(groupId)
    // 入力中の商品・市販菓子・お預かりはそのまま保持する
    setScreen('register')
  }

  // ── 会計確認 ──
  const handleOpenConfirm = () => {
    if (totalAmount === 0 || changeAmount < 0 || !currentGroupId) return
    setScreen('confirm')
  }
  const handleCloseConfirm = () => setScreen('register')

  // ── 会計完了 ──
  const handleComplete = async () => {
    if (!currentGroupId || isSubmitting) return
    setIsSubmitting(true)

    const draft: TransactionDraft = {
      groupId: currentGroupId,
      items: [...cart],
      kishoSets: kishoSets.filter((s) => s.item1 && s.item2), // 完成セットのみ保存
      subtotalAmount,
      kishoSetPrice,
      appliedDiscounts,
      discountAmount,
      totalAmount,
      receivedAmount,
      changeAmount,
      isCancelled: false,
      mode: operationMode,
    }

    // 在庫減算（通常商品 + 市販菓子セットのアイテム）
    const stockItems: StockItem[] = cart.map((i) => ({ productId: i.product.id, quantity: i.quantity }))
    for (const set of draft.kishoSets) {
      if (set.item1) stockItems.push({ productId: set.item1, quantity: 1 })
      if (set.item2) stockItems.push({ productId: set.item2, quantity: 1 })
    }

    try {
      const saved = await onAddTransaction(draft, stockItems)
      setLastTransaction(saved)
      setScreen('complete')
    } finally {
      setIsSubmitting(false)
    }
  }

  // ── 次の会計 ──
  const handleNextTransaction = () => {
    resetCart()
    setLastTransaction(null)
    setScreen('groupSelect')
  }

  return {
    modeGroups,
    cart, kishoSets, receivedInput, screen,
    currentGroup, displaySummary, lastTransaction,
    kishoPairs,
    totalAmount, totalCount, completeSets,
    regularAmount, kishoAmount,
    receivedAmount, changeAmount,
    appliedDiscounts, discountCounts, subtotalAmount, discountAmount,
    isSubmitting, isCreatingGroup, groupError,
    setReceivedInput,
    handleChangeDiscountCount,
    handleIncrement, handleDecrement,
    handleAddKishoSet, handleRemoveKishoSet, handleSetKishoItem,
    handleOpenGroupSelect,
    handleCreateNewGroup, handleSelectExistingGroup,
    handleOpenConfirm, handleComplete,
    handleNextTransaction, handleCloseConfirm,
    handleCancelTransaction: onCancelTransaction,
  }
}
