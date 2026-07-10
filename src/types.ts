export const SCHEMA_VERSION = 1 as const

export type Result = 'criticized' | 'noIssue' | 'unknown'
export type RecordStatus = 'acted' | 'onHold'
export type HoldReason = '他の人の回答待ち' | '必要な資料待ち' | '優先度が低い' | '体調上の理由' | 'その他'

export interface Draft {
  stoppedThing: string
  fear: string
  impact: string
  smallestAction: string
  createdAt: string | null
}

export interface ActiveTimer {
  startedAt: string
  endsAt: string
}

export interface ActionRecord extends Draft {
  id: string
  createdAt: string
  completedAt: string | null
  timerStartedAt: string | null
  elapsedMs: number | null
  timerUsed: boolean
  status: RecordStatus
  result: Result | null
  reflectionMemo: string
  holdReason: HoldReason | null
  holdMemo: string
}

export interface AppData {
  schemaVersion: typeof SCHEMA_VERSION
  records: ActionRecord[]
  currentDraft: Draft
  activeTimer: ActiveTimer | null
}

export interface BackupData {
  schemaVersion: typeof SCHEMA_VERSION
  exportedAt: string
  records: ActionRecord[]
}

export function emptyDraft(): Draft {
  return {
    stoppedThing: '',
    fear: '',
    impact: '',
    smallestAction: '',
    createdAt: null,
  }
}
