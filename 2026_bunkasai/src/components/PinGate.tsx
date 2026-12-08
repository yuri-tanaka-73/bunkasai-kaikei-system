import { useState } from 'react'

interface PinGateProps {
  pin: string
  onUnlock: () => void
  onCancel: () => void
}

/** 管理画面の4桁PIN認証 */
export function PinGate({ pin, onUnlock, onCancel }: PinGateProps) {
  const [input, setInput] = useState('')
  const [error, setError] = useState(false)

  const handleChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 4)
    setInput(digits)
    setError(false)
    if (digits.length === 4) {
      if (digits === pin) {
        onUnlock()
      } else {
        setError(true)
        setInput('')
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-800 px-6">
      <div className="w-full max-w-xs bg-white rounded-2xl p-6 space-y-4 shadow-xl text-center">
        <h1 className="text-base font-bold text-stone-800">管理画面</h1>
        <p className="text-sm text-stone-500">4桁のPINを入力してください</p>
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          maxLength={4}
          value={input}
          onChange={(e) => handleChange(e.target.value)}
          aria-label="PIN"
          placeholder="••••"
          className="w-full text-center text-3xl tracking-[0.5em] font-bold border-2 border-stone-300 rounded-xl py-3 outline-none focus:border-amber-500"
        />
        {error && <p className="text-sm text-red-600 font-bold">PINが違います</p>}
        <button
          type="button"
          onClick={onCancel}
          className="w-full py-3 rounded-xl border-2 border-stone-300 text-stone-600 font-bold text-sm"
        >
          レジに戻る
        </button>
      </div>
    </div>
  )
}
