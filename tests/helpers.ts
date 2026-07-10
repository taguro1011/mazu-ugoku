import type { ActionRecord } from '../src/types'

export function makeRecord(overrides: Partial<ActionRecord> = {}): ActionRecord {
  return {
    id: 'record-1',
    stoppedThing: '申込書の提出',
    fear: '指摘されること',
    impact: '担当者',
    smallestAction: '確認を依頼する',
    createdAt: '2026-07-10T00:00:00.000Z',
    completedAt: '2026-07-10T00:08:00.000Z',
    timerStartedAt: null,
    elapsedMs: 8 * 60_000,
    timerUsed: false,
    status: 'acted',
    result: 'unknown',
    reflectionMemo: '',
    holdReason: null,
    holdMemo: '',
    ...overrides,
  }
}
