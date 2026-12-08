/**
 * 文化祭日程のデフォルト（管理画面の「文化祭日程設定」で変更可能）
 * 統計画面の「1日目」「2日目」は会計日時とこの日付で自動判定する（形式: YYYY-MM-DD）
 */
import type { EventDates } from '../types'
export const DEFAULT_EVENT_DATES: EventDates = {
  day1: '2026-11-14',
  day2: '2026-11-15',
}

/** 日時をローカル日付の YYYY-MM-DD に変換する */
export function toDateKey(d: Date | string): string {
  const t = new Date(d)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`
}
