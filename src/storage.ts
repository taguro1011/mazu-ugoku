import { emptyDraft, SCHEMA_VERSION, type ActionRecord, type AppData, type Draft } from './types'

export const STORAGE_KEY = 'zero-second-start-data'

export function createInitialData(): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    records: [],
    currentDraft: emptyDraft(),
    activeTimer: null,
  }
}

function isText(value: unknown): value is string {
  return typeof value === 'string'
}

function isNullableText(value: unknown): value is string | null {
  return value === null || isText(value)
}

export function isDraft(value: unknown): value is Draft {
  if (!value || typeof value !== 'object') return false
  const draft = value as Record<string, unknown>
  return (
    isText(draft.stoppedThing) &&
    isText(draft.fear) &&
    isText(draft.impact) &&
    isText(draft.smallestAction) &&
    isNullableText(draft.createdAt)
  )
}

export function isActionRecord(value: unknown): value is ActionRecord {
  if (!value || typeof value !== 'object' || !isDraft(value)) return false
  const record = value as unknown as Record<string, unknown>
  return (
    isText(record.id) &&
    isText(record.createdAt) &&
    isNullableText(record.completedAt) &&
    isNullableText(record.timerStartedAt) &&
    (record.elapsedMs === null || (typeof record.elapsedMs === 'number' && Number.isFinite(record.elapsedMs) && record.elapsedMs >= 0)) &&
    typeof record.timerUsed === 'boolean' &&
    (record.status === 'acted' || record.status === 'onHold') &&
    (record.result === null || record.result === 'criticized' || record.result === 'noIssue' || record.result === 'unknown') &&
    isText(record.reflectionMemo) &&
    (record.holdReason === null || ['他の人の回答待ち', '必要な資料待ち', '優先度が低い', '体調上の理由', 'その他'].includes(String(record.holdReason))) &&
    isText(record.holdMemo)
  )
}

export function validateAppData(value: unknown): AppData | null {
  if (!value || typeof value !== 'object') return null
  const data = value as Record<string, unknown>
  if (data.schemaVersion !== SCHEMA_VERSION || !Array.isArray(data.records) || !data.records.every(isActionRecord)) return null
  if (!isDraft(data.currentDraft)) return null
  const timer = data.activeTimer
  if (
    timer !== null &&
    (!timer ||
      typeof timer !== 'object' ||
      !isText((timer as Record<string, unknown>).startedAt) ||
      !isText((timer as Record<string, unknown>).endsAt))
  ) {
    return null
  }
  return data as unknown as AppData
}

export function loadData(storage: Pick<Storage, 'getItem'> = localStorage): { data: AppData; warning: string | null } {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return { data: createInitialData(), warning: null }
    const parsed: unknown = JSON.parse(raw)
    const valid = validateAppData(parsed)
    if (!valid) {
      return { data: createInitialData(), warning: '保存データを読み込めなかったため、安全な初期状態で開きました。' }
    }
    return { data: valid, warning: null }
  } catch {
    return { data: createInitialData(), warning: '保存データを読み込めなかったため、安全な初期状態で開きました。' }
  }
}

export function saveData(data: AppData, storage: Pick<Storage, 'setItem'> = localStorage): string | null {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data))
    return null
  } catch {
    return '端末に保存できませんでした。Safariのストレージ設定をご確認ください。'
  }
}

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
