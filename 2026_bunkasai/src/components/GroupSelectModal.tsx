import type { Group } from '../types'

interface GroupSelectModalProps {
  groups: Group[]
  onCreateNew: () => void
  onSelectExisting: (groupId: string) => void
  /** オフライン中は新規作成不可 */
  offline: boolean
  creating: boolean
  errorMessage: string | null
}

/**
 * グループ選択モーダル
 * - 新規グループ作成
 * - 既存グループへの追加（作成日時の降順・最新が上）
 */
export function GroupSelectModal({
  groups,
  onCreateNew,
  onSelectExisting,
  offline,
  creating,
  errorMessage,
}: GroupSelectModalProps) {
  // 作成日時の降順（最新が上）
  const sortedGroups = [...groups].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  )

  // 最新グループの id（一番上に表示されるもの）
  const latestGroupId = sortedGroups[0]?.id ?? null

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      {/* ヘッダー */}
      <header className="px-4 py-3 bg-amber-700 text-white shrink-0">
        <h1 className="text-base font-bold">グループを選択</h1>
        <p className="text-xs text-amber-200 mt-0.5">
          注文票1枚につき1グループ
        </p>
      </header>

      <div className="flex-1 overflow-y-auto">
        {/* 新規グループ作成ボタン */}
        <div className="px-4 pt-5 pb-4">
          <button
            type="button"
            onClick={onCreateNew}
            disabled={offline || creating}
            className="w-full py-5 rounded-2xl bg-amber-600 text-white font-bold text-lg flex items-center justify-center gap-3 active:bg-amber-700 transition-colors shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span className="text-2xl">＋</span>
            <span>{creating ? '作成中…' : '新規グループ'}</span>
          </button>
          {offline ? (
            <p className="text-xs text-red-600 font-bold text-center mt-2">
              ⚠ オフラインのため新規グループを作成できません（接続が必要です）
            </p>
          ) : errorMessage ? (
            <p className="text-xs text-red-600 font-bold text-center mt-2">{errorMessage}</p>
          ) : (
            <p className="text-xs text-stone-400 text-center mt-2">
              お客様が初めて来店した場合
            </p>
          )}
        </div>

        {/* 区切り */}
        {sortedGroups.length > 0 && (
          <>
            <div className="flex items-center gap-3 px-4 mb-3">
              <hr className="flex-1 border-stone-200" />
              <span className="text-xs text-stone-400 shrink-0">
                または既存グループへ追加
              </span>
              <hr className="flex-1 border-stone-200" />
            </div>

            {/* 既存グループ一覧（降順） */}
            <div className="px-4 pb-6 space-y-2">
              {sortedGroups.map((group) => {
                const isLatest = group.id === latestGroupId
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => onSelectExisting(group.id)}
                    className={`w-full px-4 py-4 rounded-xl border-2 text-left flex items-center gap-3 transition-colors ${
                      isLatest
                        ? 'border-amber-400 bg-amber-50 active:bg-amber-100'
                        : 'border-stone-200 bg-white active:bg-stone-50'
                    }`}
                  >
                    {/* グループ番号 ＋ 最新バッジ */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xl font-bold ${
                            isLatest ? 'text-amber-700' : 'text-stone-700'
                          }`}
                        >
                          {group.groupNumber}
                        </span>
                        {isLatest && (
                          <span className="text-xs font-bold bg-amber-500 text-white px-1.5 py-0.5 rounded-full leading-none">
                            最新
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-stone-500 mt-0.5">
                        {group.summary.transactionCount}会計 ／{' '}
                        {group.summary.customerCount}人
                      </div>
                    </div>

                    {/* 累計サマリー */}
                    <div className="flex gap-2.5 text-sm shrink-0">
                      {group.summary.matcha > 0 && (
                        <span className="text-stone-600">
                          ま<span className="font-bold text-amber-700 ml-0.5">{group.summary.matcha}</span>
                        </span>
                      )}
                      {group.summary.nerikiri > 0 && (
                        <span className="text-stone-600">
                          ね<span className="font-bold text-amber-700 ml-0.5">{group.summary.nerikiri}</span>
                        </span>
                      )}
                      {group.summary.kuzumanju > 0 && (
                        <span className="text-stone-600">
                          く<span className="font-bold text-amber-700 ml-0.5">{group.summary.kuzumanju}</span>
                        </span>
                      )}
                      {group.summary.domyoji > 0 && (
                        <span className="text-stone-600">
                          ど<span className="font-bold text-amber-700 ml-0.5">{group.summary.domyoji}</span>
                        </span>
                      )}
                      {group.summary.matcha === 0 &&
                        group.summary.nerikiri === 0 &&
                        group.summary.kuzumanju === 0 &&
                        group.summary.domyoji === 0 && (
                          <span className="text-stone-400 text-xs">注文なし</span>
                        )}
                    </div>

                    {/* 矢印 */}
                    <span
                      className={`text-lg shrink-0 ${
                        isLatest ? 'text-amber-400' : 'text-stone-300'
                      }`}
                    >
                      ›
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
