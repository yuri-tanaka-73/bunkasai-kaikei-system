import { useState } from 'react'

interface PinChangeModalProps {
  onChange: (pin: string) => void
  onClose: () => void
}

/** 管理画面PINの変更（4桁の数字） */
export function PinChangeModal({ onChange, onClose }: PinChangeModalProps) {
  const [pin, setPin] = useState('')
  const [confirm, setConfirm] = useState('')
  const [done, setDone] = useState(false)

  const valid = /^\d{4}$/.test(pin) && pin === confirm
  const clean = (v: string) => v.replace(/\D/g, '').slice(0, 4)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6">
      <div className="w-full max-w-sm bg-white rounded-2xl p-5 space-y-3 shadow-xl">
        <h2 className="text-base font-bold text-stone-800">PINを変更</h2>
        {done ? (
          <>
            <p className="text-sm text-emerald-700 font-bold">PINを変更しました。全端末に反映されます。</p>
            <button type="button" onClick={onClose} className="w-full py-2.5 rounded-xl bg-stone-800 text-white font-bold text-sm">
              閉じる
            </button>
          </>
        ) : (
          <>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(clean(e.target.value))}
              placeholder="新しいPIN（4桁）"
              aria-label="新しいPIN"
              className="w-full border border-stone-300 rounded-lg px-3 py-2 text-base outline-none"
            />
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={confirm}
              onChange={(e) => setConfirm(clean(e.target.value))}
              placeholder="もう一度入力"
              aria-label="新しいPIN（確認）"
              className="w-full border border-stone-300 rounded-lg px-3 py-2 text-base outline-none"
            />
            {confirm.length === 4 && pin !== confirm && (
              <p className="text-xs text-red-600 font-bold">PINが一致しません</p>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border-2 border-stone-300 text-stone-600 font-bold text-sm">
                キャンセル
              </button>
              <button
                type="button"
                disabled={!valid}
                onClick={() => {
                  onChange(pin)
                  setDone(true)
                }}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 text-white font-bold text-sm disabled:opacity-30 disabled:cursor-not-allowed"
              >
                変更
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
