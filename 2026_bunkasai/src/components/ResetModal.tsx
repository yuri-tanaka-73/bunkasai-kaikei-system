import { useState } from 'react'

interface ResetModalProps {
  /** 対象の表示名（例: 本番データ / テストデータ） */
  targetLabel: string
  onExecute: () => Promise<{ ok: boolean; message?: string }>
  onClose: () => void
}

/**
 * 初期化の3段階確認
 * ① 確認ダイアログ → ② 「初期化」と入力 → ③ 実行
 */
export function ResetModal({ targetLabel, onExecute, onClose }: ResetModalProps) {
  const [step, setStep] = useState<1 | 2>(1)
  const [input, setInput] = useState('')
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6">
      <div className="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        {step === 1 ? (
          <>
            <h2 className="text-base font-bold text-stone-800">{targetLabel}を初期化しますか？</h2>
            <p className="text-sm text-stone-600">
              {targetLabel}の会計・グループがすべて削除されます。この操作は元に戻せません。
              価格設定・割引設定・在庫設定は保持されます。
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border-2 border-stone-300 text-stone-600 font-bold text-sm"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex-1 py-2.5 rounded-xl bg-red-600 text-white font-bold text-sm"
              >
                次へ
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="text-base font-bold text-stone-800">確認入力</h2>
            <p className="text-sm text-stone-600">
              実行するには「初期化」と入力してください。
            </p>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="初期化"
              aria-label="確認のため初期化と入力"
              className="w-full border border-stone-300 rounded-lg px-3 py-2 text-base outline-none"
            />
            {error && <p className="text-xs text-red-600 font-bold">{error}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border-2 border-stone-300 text-stone-600 font-bold text-sm"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={input !== '初期化' || running}
                onClick={async () => {
                  setRunning(true)
                  setError(null)
                  const result = await onExecute()
                  setRunning(false)
                  if (result.ok) onClose()
                  else setError(result.message ?? '初期化に失敗しました')
                }}
                className="flex-1 py-2.5 rounded-xl bg-red-600 text-white font-bold text-sm disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {running ? '実行中…' : '実行'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
