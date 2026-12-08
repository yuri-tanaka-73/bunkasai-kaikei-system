import { useCallback, useState } from 'react'
import type { OperationMode } from '../types'

const MODE_KEY      = 'wacafe_device_mode'
const DEVICE_ID_KEY = 'wacafe_device_id'
const OFFLINE_SEQ_KEY = 'wacafe_offline_seq'

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // 保存不可の環境では無視
  }
}

/** 端末ごとに一意な短いID（オフライン時の仮会計番号に使用） */
export function getDeviceTag(): string {
  let id = readStorage(DEVICE_ID_KEY)
  if (!id) {
    id = Math.random().toString(36).slice(2, 5).toUpperCase().padEnd(3, 'X')
    writeStorage(DEVICE_ID_KEY, id)
  }
  return id
}

/** オフライン時の端末内連番 */
export function nextOfflineSeq(): number {
  const n = (parseInt(readStorage(OFFLINE_SEQ_KEY) ?? '0', 10) || 0) + 1
  writeStorage(OFFLINE_SEQ_KEY, String(n))
  return n
}

/**
 * 端末ごとの設定（クラウドと同期しない）
 * - 運営モード（本番/テスト）: 他端末の操作で切り替わらないよう端末内に保持
 */
export function useDeviceSettings() {
  const [operationMode, setModeState] = useState<OperationMode>(() =>
    readStorage(MODE_KEY) === 'test' ? 'test' : 'live'
  )

  const setOperationMode = useCallback((mode: OperationMode) => {
    setModeState(mode)
    writeStorage(MODE_KEY, mode)
  }, [])

  return { operationMode, setOperationMode }
}
