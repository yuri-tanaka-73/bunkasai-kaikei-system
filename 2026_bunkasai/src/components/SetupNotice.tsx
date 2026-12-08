/** Firebase 設定（.env.local）が無い場合に表示する案内 */
export function SetupNotice() {
  return (
    <div className="min-h-svh flex items-center justify-center bg-stone-100 px-6">
      <div className="max-w-md bg-white rounded-2xl p-6 shadow space-y-3">
        <h1 className="text-lg font-bold text-stone-800">Firebase の設定が必要です</h1>
        <p className="text-sm text-stone-600">
          プロジェクト直下に <code className="bg-stone-100 px-1 rounded">.env.local</code> を作成し、
          <code className="bg-stone-100 px-1 rounded">.env.example</code> の項目に Firebase の設定値を入力してから、
          開発サーバーを再起動してください。
        </p>
        <pre className="text-xs bg-stone-50 border border-stone-200 rounded-lg p-3 overflow-x-auto">{`VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=`}</pre>
      </div>
    </div>
  )
}
