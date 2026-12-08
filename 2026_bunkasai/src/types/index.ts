// 商品カテゴリ
export type ProductCategory = 'regular' | 'kisho'

// 商品マスター
export interface Product {
  id: string
  name: string        // 正式名称（管理・履歴・統計で使用）
  shortLabel: string  // レジ表示用略称（会計入力画面のみ）
  shortName: string   // グループ累計用1〜2文字略号
  price: number
  category: ProductCategory
}

// カートアイテム
export interface CartItem {
  product: Product
  quantity: number
}

// 在庫（商品ごと）
export interface InventoryItem {
  productId: string
  stock: number       // 残数
  isSoldOut: boolean  // 売り切れフラグ（手動管理）
}

// 在庫全体（productId → InventoryItem）
export type Inventory = Record<string, InventoryItem>

// 運営モード（本番 / テスト）
export type OperationMode = 'live' | 'test'

// アプリ設定
export interface EventDates {
  day1: string // 1日目（YYYY-MM-DD）
  day2: string // 2日目（YYYY-MM-DD）
}

export interface AppSettings {
  eventDates: EventDates       // 文化祭日程
  operationMode: OperationMode // 運営モード
  showKisho: boolean  // 市販菓子販売開始フラグ
  discountEnabled: boolean  // 割引機能ON/OFF
  discounts: Discount[]     // 割引一覧
  prices: Record<string, number> // 価格設定（商品ID / 'kishoSet' → 円）
}

// 割引定義
export interface Discount {
  id: string
  name: string    // 例: お茶セット割
  amount: number  // 割引金額（正の整数, 例: 50 → -50円）
}

// 会計に適用された割引（履歴保存用）
export interface AppliedDiscount {
  id: string
  name: string
  amount: number  // 1回あたり割引額
  count: number   // 適用回数
}

/**
 * 市販菓子セット（2個1組 = 100円）
 * item1・item2 はそれぞれ独立した選択肢。同じ商品IDでも可。
 * 未選択は null。
 */
export interface KishoSet {
  id: string           // セットのUI用一意ID
  item1: string | null // 1個目の商品ID
  item2: string | null // 2個目の商品ID
}

/** 1会計内の市販菓子セット一覧（複数セット可） */
export type KishoSets = KishoSet[]

// グループ累計
export interface GroupSummary {
  matcha: number        // 抹茶
  nerikiri: number      // 練り切り
  kuzumanju: number     // くずまんじゅう
  domyoji: number       // 道明寺
  // 市販菓子（個別集計）productId → 個数
  kishoBreakdown: Record<string, number>
  kishoTotal: number    // 市販菓子合計セット数（後方互換）
  customerCount: number // 会計人数（取消除く）
  transactionCount: number // 会計件数（取消除く）
}

// グループ（注文票1枚に対応）
export interface Group {
  id: string
  groupNumber: string    // G001, G002, ...
  summary: GroupSummary  // 取消済みを除いた累計
  transactions: string[] // Transaction.id の配列
  mode: OperationMode    // 作成時の運営モード
  createdAt: Date
}

// 会計
export interface Transaction {
  id: string
  transactionNumber: string // No.001, No.002, ...
  groupId: string
  items: CartItem[]
  kishoSets: KishoSets     // 市販菓子セット一覧（空配列=なし）
  subtotalAmount: number   // 小計（割引前）
  kishoSetPrice: number        // 会計時の市販菓子セット価格
  appliedDiscounts: AppliedDiscount[] // 適用割引（名称・回数・金額）
  discountAmount: number       // 合計割引額（0=なし, 正の整数）
  totalAmount: number
  receivedAmount: number
  changeAmount: number
  isCancelled: boolean
  mode: OperationMode // 会計時の運営モード（testは集計・CSVから除外）
  createdAt: Date
}

// アプリ全体の画面状態
export type AppScreen = 'register' | 'admin'

// レジ画面内の状態
export type RegisterScreen = 'register' | 'groupSelect' | 'confirm' | 'complete'

// クラウド同期状態
export type SyncState = 'connecting' | 'online' | 'syncing' | 'offline'

export interface SyncStatus {
  state: SyncState
  lastSyncAt: Date | null // 最後にサーバーと同期が確認できた時刻
}
