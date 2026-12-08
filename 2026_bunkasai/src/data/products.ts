import type { Product } from '../types'

// 市販菓子セット価格（2個1セット）デフォルト
export const KISHO_SET_PRICE = 100

// 価格設定キー（市販菓子セット）
export const KISHO_SET_KEY = 'kishoSet'

// 通常商品
export const REGULAR_PRODUCTS: Product[] = [
  {
    id: 'matcha',
    name: '抹茶',
    shortLabel: '抹茶',   // レジ表示用（変更なし）
    shortName: 'ま',       // 累計用
    price: 200,
    category: 'regular',
  },
  {
    id: 'nerikiri',
    name: '練り切り',
    shortLabel: '練切',
    shortName: 'ね',
    price: 300,
    category: 'regular',
  },
  {
    id: 'kuzumanju',
    name: 'くずまんじゅう',
    shortLabel: 'くず',
    shortName: 'く',
    price: 300,
    category: 'regular',
  },
  {
    id: 'domyoji',
    name: '道明寺',
    shortLabel: '道明',
    shortName: 'ど',
    price: 300,
    category: 'regular',
  },
]

// 市販菓子（セットの選択肢）
export const KISHO_PRODUCTS: Product[] = [
  {
    id: 'momoyama',
    name: '桃山',
    shortLabel: '桃山',
    shortName: '桃',
    price: 0,
    category: 'kisho',
  },
  {
    id: 'kurimam',
    name: '栗まん',
    shortLabel: '栗まん',
    shortName: '栗',
    price: 0,
    category: 'kisho',
  },
  {
    id: 'nyuka',
    name: '乳菓',
    shortLabel: '乳菓',
    shortName: '乳',
    price: 0,
    category: 'kisho',
  },
  {
    id: 'matcha_manju',
    name: '抹茶まんじゅう',
    shortLabel: '抹茶まん',
    shortName: '抹',
    price: 0,
    category: 'kisho',
  },
  {
    id: 'soba_manju',
    name: 'そばまんじゅう',
    shortLabel: 'そばまん',
    shortName: 'そ',
    price: 0,
    category: 'kisho',
  },
]

// 全商品
export const ALL_PRODUCTS: Product[] = [...REGULAR_PRODUCTS, ...KISHO_PRODUCTS]

// デフォルト価格（管理画面で変更可能）
export const DEFAULT_PRICES: Record<string, number> = {
  ...Object.fromEntries(REGULAR_PRODUCTS.map((p) => [p.id, p.price])),
  [KISHO_SET_KEY]: KISHO_SET_PRICE,
}
