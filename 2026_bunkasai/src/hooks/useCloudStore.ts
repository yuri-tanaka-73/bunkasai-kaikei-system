import { useEffect, useMemo, useRef, useState } from 'react'
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
  type SnapshotMetadata,
} from 'firebase/firestore'
import { auth, db, EVENT_ID } from '../firebase/client'
import { DEFAULT_EVENT_DATES } from '../data/event'
import { ALL_PRODUCTS, DEFAULT_PRICES, KISHO_SET_KEY, REGULAR_PRODUCTS } from '../data/products'
import { buildGroupSummary } from '../utils/summary'
import { getDeviceTag, nextOfflineSeq } from './useDeviceSettings'
import type {
  AppSettings,
  Discount,
  Group,
  Inventory,
  OperationMode,
  Product,
  SyncState,
  SyncStatus,
  Transaction,
} from '../types'

/** PIN の初期値（管理画面から変更可能。変更後は Firestore に保存） */
export const DEFAULT_PIN = '2026'

/** クラウド共有する設定（運営モードは端末ごとなので含まない） */
export type SharedSettings = Omit<AppSettings, 'operationMode'>

type RawGroup = Omit<Group, 'summary' | 'transactions'>

export type TransactionDraft = Omit<Transaction, 'id' | 'transactionNumber' | 'createdAt'>
export interface StockItem { productId: string; quantity: number }

export interface CreateGroupResult {
  ok: boolean
  id?: string
  reason?: 'offline' | 'error'
}

export interface ResetResult { ok: boolean; message?: string }

const DEFAULT_SHARED: SharedSettings = {
  eventDates: DEFAULT_EVENT_DATES,
  showKisho: false,
  discountEnabled: false,
  discounts: [],
  prices: DEFAULT_PRICES,
}

// ── Firestore パスのヘルパー ──
function requireDb(): Firestore {
  if (!db) throw new Error('Firebase が設定されていません')
  return db
}
const eventCol = (name: string) => collection(requireDb(), 'events', EVENT_ID, name)
const eventDoc = (name: string, id: string) => doc(requireDb(), 'events', EVENT_ID, name, id)

const pad3 = (n: number) => String(n).padStart(3, '0')
const formatGroupNumber = (mode: OperationMode, n: number) => `${mode === 'test' ? 'T' : 'G'}${pad3(n)}`
const formatTransNumber = (mode: OperationMode, n: number) => `${mode === 'test' ? 'T-' : 'No.'}${pad3(n)}`

function buildDefaultInventory(): Inventory {
  const inv: Inventory = {}
  for (const p of ALL_PRODUCTS) inv[p.id] = { productId: p.id, stock: 0, isSoldOut: false }
  return inv
}

// ── localStorage バックアップ（Firestore の内容を写すだけ。自動でクラウドへは書き戻さない）──
const BACKUP_KEY = `wacafe_backup_${EVENT_ID}`

interface Backup {
  shared: SharedSettings
  inventory: Inventory
  groups: RawGroup[]
  transactions: Transaction[]
  pin: string
}

function loadBackup(): Backup {
  const empty: Backup = {
    shared: DEFAULT_SHARED,
    inventory: buildDefaultInventory(),
    groups: [],
    transactions: [],
    pin: DEFAULT_PIN,
  }
  try {
    const raw = localStorage.getItem(BACKUP_KEY)
    if (!raw) return empty
    const b = JSON.parse(raw) as Partial<Backup>
    return {
      shared: { ...DEFAULT_SHARED, ...(b.shared ?? {}) },
      inventory: { ...buildDefaultInventory(), ...(b.inventory ?? {}) },
      groups: (b.groups ?? []).map((g) => ({ ...g, createdAt: new Date(g.createdAt) })),
      transactions: (b.transactions ?? []).map((t) => ({ ...t, createdAt: new Date(t.createdAt) })),
      pin: typeof b.pin === 'string' ? b.pin : DEFAULT_PIN,
    }
  } catch {
    return empty
  }
}

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate()
  return new Date()
}

function toTransaction(id: string, d: DocumentData): Transaction {
  return {
    id,
    transactionNumber: d.transactionNumber ?? '',
    groupId: d.groupId ?? '',
    items: d.items ?? [],
    kishoSets: d.kishoSets ?? [],
    subtotalAmount: d.subtotalAmount ?? 0,
    kishoSetPrice: d.kishoSetPrice ?? DEFAULT_PRICES[KISHO_SET_KEY],
    appliedDiscounts: d.appliedDiscounts ?? [],
    discountAmount: d.discountAmount ?? 0,
    totalAmount: d.totalAmount ?? 0,
    receivedAmount: d.receivedAmount ?? 0,
    changeAmount: d.changeAmount ?? 0,
    isCancelled: d.isCancelled === true,
    mode: d.mode === 'test' ? 'test' : 'live',
    createdAt: toDate(d.createdAt),
  }
}

interface HasIdAndDate { id: string; createdAt: Date }

/** スナップショットに届いた（＝サーバー確定した）id をローカル追加分から取り除く */
function dropConfirmed<T extends { id: string }>(pending: T[], confirmed: { id: string }[]): T[] {
  if (pending.length === 0) return pending
  const ids = new Set(confirmed.map((c) => c.id))
  const rest = pending.filter((p) => !ids.has(p.id))
  return rest.length === pending.length ? pending : rest
}

/** サーバー値 + 未確定のローカル追加分（同じ id はサーバー値を優先）を作成日時順で返す */
function mergeById<T extends HasIdAndDate>(server: T[], pending: T[]): T[] {
  if (pending.length === 0) return server
  const ids = new Set(server.map((s) => s.id))
  const extra = pending.filter((p) => !ids.has(p.id))
  if (extra.length === 0) return server
  return [...server, ...extra].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
}

type ListenerKey = 'app' | 'prices' | 'security' | 'discounts' | 'inventory' | 'groups' | 'transactions'
const LISTENER_KEYS: ListenerKey[] = ['app', 'prices', 'security', 'discounts', 'inventory', 'groups', 'transactions']

interface ListenerMeta { fromCache: boolean; pending: boolean }

/**
 * Firestore リアルタイム同期ストア
 * - 会計・グループ・在庫・設定を onSnapshot で購読
 * - 書き込みは Firestore の永続キャッシュ経由（オフラインでもキューされ、復帰後に自動送信）
 * - グループ累計は保存せず、会計履歴から導出（複数端末の同時更新でずれない）
 * - localStorage には読み取り専用のバックアップを書き出す
 */
export function useCloudStore() {
  const [initial] = useState(loadBackup)
  const [shared, setShared] = useState<SharedSettings>(initial.shared)
  const [inventory, setInventory] = useState<Inventory>(initial.inventory)
  // サーバー（onSnapshot）から届いた値。スナップショット受信時に丸ごと置き換える
  const [serverGroups, setServerGroups] = useState<RawGroup[]>(initial.groups)
  const [serverTransactions, setServerTransactions] = useState<Transaction[]>(initial.transactions)
  // ローカルで追加し、まだスナップショットに現れていない値（楽観的反映）。
  // runTransaction の書き込みは遅延補償されないため、サーバー値とは別に保持し、
  // 同じ id がスナップショットに届いた時点で取り除く。
  const [pendingGroups, setPendingGroups] = useState<RawGroup[]>([])
  const [pendingTransactions, setPendingTransactions] = useState<Transaction[]>([])
  const [adminPin, setAdminPin] = useState<string>(initial.pin)

  // ── 同期状態 ──
  const [meta, setMeta] = useState<Partial<Record<ListenerKey, ListenerMeta>>>({})
  const [online, setOnline] = useState<boolean>(() => navigator.onLine)
  const [hasError, setHasError] = useState(false)
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null)

  const sync = useMemo<SyncStatus>(() => {
    const metas = LISTENER_KEYS.map((k) => meta[k])
    let state: SyncState
    if (!online || hasError) state = 'offline'
    else if (metas.some((m) => !m)) state = 'connecting'
    else if (metas.some((m) => m!.fromCache)) state = lastSyncAt ? 'offline' : 'connecting'
    else if (metas.some((m) => m!.pending)) state = 'syncing'
    else state = 'online'
    return { state, lastSyncAt }
  }, [meta, online, hasError, lastSyncAt])

  const isOffline = () => syncStateRef.current === 'offline'

  // 非同期処理から最新の状態を参照するための ref
  const syncStateRef = useRef<SyncState>('connecting')
  useEffect(() => {
    syncStateRef.current = sync.state
  }, [sync.state])

  // ブラウザのオンライン/オフライン検知
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  // ── Firestore 購読（匿名認証後に開始）──
  useEffect(() => {
    if (!auth || !db) return
    const firebaseAuth = auth
    let unsubs: (() => void)[] = []

    const report = (key: ListenerKey, m: SnapshotMetadata) => {
      setMeta((prev) => ({ ...prev, [key]: { fromCache: m.fromCache, pending: m.hasPendingWrites } }))
      setHasError(false)
      if (!m.fromCache && !m.hasPendingWrites) setLastSyncAt(new Date())
    }
    const onError = (e: unknown) => {
      console.error('Firestore listener error', e)
      setHasError(true)
    }
    const opts = { includeMetadataChanges: true }

    const start = () => [
      onSnapshot(eventDoc('settings', 'app'), opts, (snap) => {
        const d = snap.data() ?? {}
        setShared((prev) => ({
          ...prev,
          showKisho: d.showKisho === true,
          discountEnabled: d.discountEnabled === true,
          eventDates: { ...DEFAULT_EVENT_DATES, ...(d.eventDates ?? {}) },
        }))
        report('app', snap.metadata)
      }, onError),

      onSnapshot(eventDoc('settings', 'prices'), opts, (snap) => {
        const d = snap.data() ?? {}
        const prices = { ...DEFAULT_PRICES }
        for (const [k, v] of Object.entries(d)) if (typeof v === 'number') prices[k] = v
        setShared((prev) => ({ ...prev, prices }))
        report('prices', snap.metadata)
      }, onError),

      onSnapshot(eventDoc('settings', 'security'), opts, (snap) => {
        const pin = snap.data()?.pin
        setAdminPin(typeof pin === 'string' && /^\d{4}$/.test(pin) ? pin : DEFAULT_PIN)
        report('security', snap.metadata)
      }, onError),

      onSnapshot(eventCol('discounts'), opts, (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, name: String(d.data().name ?? ''), amount: Number(d.data().amount ?? 0), order: Number(d.data().order ?? 0) }))
          .sort((a, b) => a.order - b.order)
          .map<Discount>(({ id, name, amount }) => ({ id, name, amount }))
        setShared((prev) => ({ ...prev, discounts: list }))
        report('discounts', snap.metadata)
      }, onError),

      onSnapshot(eventCol('inventory'), opts, (snap) => {
        const inv = buildDefaultInventory()
        for (const d of snap.docs) {
          if (!inv[d.id]) continue
          const data = d.data()
          inv[d.id] = {
            productId: d.id,
            stock: Math.max(0, Number(data.stock ?? 0)), // 同時会計で負になっても表示は0
            isSoldOut: data.isSoldOut === true,
          }
        }
        setInventory(inv)
        report('inventory', snap.metadata)
      }, onError),

      onSnapshot(eventCol('groups'), opts, (snap) => {
        const list = snap.docs
          .map<RawGroup>((d) => ({
            id: d.id,
            groupNumber: String(d.data().groupNumber ?? ''),
            mode: d.data().mode === 'test' ? 'test' : 'live',
            createdAt: toDate(d.data().createdAt),
          }))
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        setServerGroups(list)
        setPendingGroups((prev) => dropConfirmed(prev, list))
        report('groups', snap.metadata)
      }, onError),

      onSnapshot(eventCol('transactions'), opts, (snap) => {
        const list = snap.docs
          .map((d) => toTransaction(d.id, d.data()))
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        setServerTransactions(list)
        setPendingTransactions((prev) => dropConfirmed(prev, list))
        report('transactions', snap.metadata)
      }, onError),
    ]

    const unsubAuth = onAuthStateChanged(firebaseAuth, (user) => {
      unsubs.forEach((u) => u())
      unsubs = []
      if (!user) {
        signInAnonymously(firebaseAuth).catch((e) => onError(e))
        return
      }
      unsubs = start()
    })

    return () => {
      unsubAuth()
      unsubs.forEach((u) => u())
    }
  }, [])

  // ── サーバー値とローカル追加分の合成（スナップショットで置き換えられても消えない）──
  const rawGroups = useMemo(() => mergeById(serverGroups, pendingGroups), [serverGroups, pendingGroups])
  const transactions = useMemo(
    () => mergeById(serverTransactions, pendingTransactions),
    [serverTransactions, pendingTransactions]
  )

  // ── localStorage バックアップ（デバウンスして書き出し）──
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const backup: Backup = { shared, inventory, groups: rawGroups, transactions, pin: adminPin }
        localStorage.setItem(BACKUP_KEY, JSON.stringify(backup))
      } catch {
        // 容量超過等ではバックアップを諦める
      }
    }, 800)
    return () => clearTimeout(timer)
  }, [shared, inventory, rawGroups, transactions, adminPin])

  // ── 導出データ ──
  const groups = useMemo<Group[]>(() => {
    const byGroup = new Map<string, Transaction[]>()
    for (const t of transactions) {
      const list = byGroup.get(t.groupId)
      if (list) list.push(t)
      else byGroup.set(t.groupId, [t])
    }
    return rawGroups.map((g) => {
      const ts = byGroup.get(g.id) ?? []
      return { ...g, summary: buildGroupSummary(ts), transactions: ts.map((t) => t.id) }
    })
  }, [rawGroups, transactions])

  const regularProducts = useMemo<Product[]>(
    () => REGULAR_PRODUCTS.map((p) => ({ ...p, price: shared.prices[p.id] ?? p.price })),
    [shared.prices]
  )
  const kishoSetPrice = shared.prices[KISHO_SET_KEY] ?? DEFAULT_PRICES[KISHO_SET_KEY]

  // 書き込みエラーはログに出す（オフライン書き込みは復帰後に送信される）
  const fire = (p: Promise<unknown>) => {
    p.catch((e) => console.error('Firestore write error', e))
  }

  // ── 在庫 ──
  const setStock = (productId: string, stock: number) => {
    fire(setDoc(eventDoc('inventory', productId), { productId, stock: Math.max(0, Math.floor(stock)) }, { merge: true }))
  }
  const toggleSoldOut = (productId: string) => {
    fire(setDoc(eventDoc('inventory', productId), { productId, isSoldOut: !inventory[productId]?.isSoldOut }, { merge: true }))
  }

  // ── 設定 ──
  const toggleShowKisho = () => {
    fire(setDoc(eventDoc('settings', 'app'), { showKisho: !shared.showKisho }, { merge: true }))
  }
  const toggleDiscountEnabled = () => {
    fire(setDoc(eventDoc('settings', 'app'), { discountEnabled: !shared.discountEnabled }, { merge: true }))
  }
  const setEventDate = (key: 'day1' | 'day2', date: string) => {
    fire(setDoc(eventDoc('settings', 'app'), { eventDates: { [key]: date } }, { merge: true }))
  }
  const setPrice = (key: string, price: number) => {
    fire(setDoc(eventDoc('settings', 'prices'), { [key]: Math.max(0, Math.floor(price)) }, { merge: true }))
  }
  const setAdminPinValue = (pin: string) => {
    fire(setDoc(eventDoc('settings', 'security'), { pin }, { merge: true }))
  }

  // ── 割引 ──
  const addDiscount = (name: string, amount: number) => {
    const ref = doc(eventCol('discounts'))
    fire(setDoc(ref, { name, amount, order: Date.now() }))
  }
  const removeDiscount = (discountId: string) => {
    fire(deleteDoc(eventDoc('discounts', discountId)))
  }
  const updateDiscount = (discountId: string, name: string, amount: number) => {
    fire(setDoc(eventDoc('discounts', discountId), { name, amount }, { merge: true }))
  }

  // ── グループ作成（採番のためオンライン必須）──
  // 注意: runTransaction の書き込みは遅延補償（latency compensation）の対象外で、
  // ローカルの onSnapshot が即時発火しない。サーバー往復完了まで一覧へ反映されず、
  // 「別の操作後にようやく表示される」という症状になる。そのため作成成功時に
  // ローカル追加分 pendingGroups へ即時反映する（スナップショット到着後は自動で外れる）。
  const createGroup = async (mode: OperationMode): Promise<CreateGroupResult> => {
    if (isOffline()) return { ok: false, reason: 'offline' }
    const id = doc(eventCol('groups')).id
    try {
      const createdAt = Timestamp.now()
      let groupNumber = ''
      await runTransaction(requireDb(), async (tx) => {
        const counterRef = eventDoc('counters', mode)
        const snap = await tx.get(counterRef)
        const next = (Number(snap.data()?.group ?? 0) || 0) + 1
        groupNumber = formatGroupNumber(mode, next)
        tx.set(counterRef, { group: next }, { merge: true })
        tx.set(eventDoc('groups', id), {
          groupNumber,
          mode,
          createdAt,
        })
      })
      // 楽観的即時反映（ローカル追加分として保持。スナップショット到着時に自動で外れる）
      const created: RawGroup = { id, groupNumber, mode, createdAt: createdAt.toDate() }
      setPendingGroups((prev) => (prev.some((g) => g.id === id) ? prev : [...prev, created]))
      return { ok: true, id }
    } catch (e) {
      console.error('createGroup failed', e)
      return { ok: false, reason: isOffline() ? 'offline' : 'error' }
    }
  }

  // ── 会計の保存（会計番号採番 + 在庫減算を1トランザクションで）──
  // オフライン時は端末固有の仮番号で保存し、復帰後に自動送信される
  // 楽観的即時反映: 保存済み会計をローカル transactions へ即時追加する。
  // runTransaction は遅延補償されないため、これが無いとグループ累計の反映が遅れる。
  // onSnapshot が同じ id の正式値を受け取った時点でローカル追加分から外れる。
  const applyLocalTransaction = (t: Transaction) => {
    setPendingTransactions((prev) => (prev.some((x) => x.id === t.id) ? prev : [...prev, t]))
  }

  const addTransaction = async (draft: TransactionDraft, stockItems: StockItem[]): Promise<Transaction> => {
    const id = doc(eventCol('transactions')).id
    const createdAt = new Date()
    const merged: Record<string, number> = {}
    for (const { productId, quantity } of stockItems) merged[productId] = (merged[productId] ?? 0) + quantity

    const payload = (transactionNumber: string) => ({
      ...draft,
      transactionNumber,
      createdAt: Timestamp.fromDate(createdAt),
    })
    const done = (transactionNumber: string): Transaction => ({ ...draft, id, transactionNumber, createdAt })

    if (!isOffline()) {
      try {
        const number = await runTransaction(requireDb(), async (tx) => {
          const counterRef = eventDoc('counters', draft.mode)
          const snap = await tx.get(counterRef)
          const next = (Number(snap.data()?.transaction ?? 0) || 0) + 1
          const num = formatTransNumber(draft.mode, next)
          tx.set(counterRef, { transaction: next }, { merge: true })
          tx.set(eventDoc('transactions', id), payload(num))
          for (const [productId, qty] of Object.entries(merged)) {
            tx.set(eventDoc('inventory', productId), { productId, stock: increment(-qty) }, { merge: true })
          }
          return num
        })
        // 楽観的即時反映: runTransaction は遅延補償されず onSnapshot が即時発火しない。
        // グループ累計は transactions から導出するため、ここで即時追加しないと
        // 「次の会計」でグループ一覧・累計が古いまま表示される。
        const saved = done(number)
        applyLocalTransaction(saved)
        return saved
      } catch (e) {
        console.error('transaction failed, falling back to offline write', e)
      }
    }

    // オフライン用: 端末固有の仮番号（例: OF-AB1-001）
    const prefix = draft.mode === 'test' ? 'T-OF' : 'OF'
    const number = `${prefix}-${getDeviceTag()}-${pad3(nextOfflineSeq())}`
    const batch = writeBatch(requireDb())
    batch.set(eventDoc('transactions', id), payload(number))
    for (const [productId, qty] of Object.entries(merged)) {
      batch.set(eventDoc('inventory', productId), { productId, stock: increment(-qty) }, { merge: true })
    }
    fire(batch.commit())
    const saved = done(number)
    applyLocalTransaction(saved)
    return saved
  }

  // ── 会計取消 ──
  const cancelTransaction = (transId: string) => {
    // 未確定のローカル追加分にも取消を反映（サーバー値が届けばそちらが優先される）
    setPendingTransactions((prev) =>
      prev.some((t) => t.id === transId)
        ? prev.map((t) => (t.id === transId ? { ...t, isCancelled: true } : t))
        : prev
    )
    fire(updateDoc(eventDoc('transactions', transId), { isCancelled: true }))
  }

  // ── データ初期化（指定モードの会計・グループ・採番を削除。価格/割引/在庫/日程は保持）──
  const resetData = async (mode: OperationMode): Promise<ResetResult> => {
    if (isOffline()) {
      return { ok: false, message: 'オフラインのため初期化できません。接続を確認してください。' }
    }
    try {
      const database = requireDb()
      for (const name of ['transactions', 'groups']) {
        const snap = await getDocs(query(eventCol(name), where('mode', '==', mode)))
        for (let i = 0; i < snap.docs.length; i += 400) {
          const batch = writeBatch(database)
          snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref))
          await batch.commit()
        }
      }
      await setDoc(eventDoc('counters', mode), { group: 0, transaction: 0 })
      // 削除したモードの未確定ローカル追加分も破棄（残すと削除後も表示され続ける）
      setPendingGroups((prev) => prev.filter((g) => g.mode !== mode))
      setPendingTransactions((prev) => prev.filter((t) => t.mode !== mode))
      return { ok: true }
    } catch (e) {
      console.error('resetData failed', e)
      return { ok: false, message: '初期化に失敗しました。接続を確認してもう一度お試しください。' }
    }
  }

  return {
    shared,
    inventory,
    groups,
    transactions,
    adminPin,
    sync,
    regularProducts,
    kishoSetPrice,
    setStock,
    toggleSoldOut,
    toggleShowKisho,
    toggleDiscountEnabled,
    setEventDate,
    setPrice,
    setAdminPin: setAdminPinValue,
    addDiscount,
    removeDiscount,
    updateDiscount,
    createGroup,
    addTransaction,
    cancelTransaction,
    resetData,
  }
}
