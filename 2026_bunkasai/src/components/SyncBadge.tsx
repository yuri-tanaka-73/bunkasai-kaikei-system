import type { SyncStatus } from '../types'

const pad = (n: number) => String(n).padStart(2, '0')
const formatTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/**
 * クラウド同期状態の表示
 * - 管理画面ヘッダー: 2行表示（状態 + 最終同期 / ローカル保存中）
 * - レジ画面ヘッダー: compact（アイコンのみ）
 */
export function SyncBadge({ sync, compact = false }: { sync: SyncStatus; compact?: boolean }) {
  const { state, lastSyncAt } = sync

  const icon = state === 'online' ? '✅' : state === 'syncing' ? '🔄' : state === 'offline' ? '⚠' : '⏳'
  const label =
    state === 'online' ? '接続中'
    : state === 'syncing' ? '同期中'
    : state === 'offline' ? 'オフライン'
    : '接続確認中'
  const detail =
    state === 'online' ? (lastSyncAt ? `最終同期 ${formatTime(lastSyncAt)}` : '')
    : state === 'syncing' ? '送信待ちのデータあり'
    : state === 'offline' ? 'ローカル保存中'
    : ''

  if (compact) {
    return (
      <span
        role="status"
        aria-label={`${label}${detail ? ` ${detail}` : ''}`}
        title={`${label}${detail ? ` ${detail}` : ''}`}
        className={`text-xs shrink-0 ${state === 'offline' ? 'bg-red-600 text-white px-1.5 py-0.5 rounded font-bold' : ''}`}
      >
        {icon}
        {state === 'offline' && <span className="ml-0.5">オフライン</span>}
      </span>
    )
  }

  return (
    <div role="status" className="text-right leading-tight shrink-0">
      <div className="text-xs font-bold">
        {icon} {label}
      </div>
      {detail && <div className="text-[10px] text-stone-300">{detail}</div>}
    </div>
  )
}
