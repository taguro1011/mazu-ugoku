import { describe, expect, it } from 'vitest'
import { calculateStats, formatDuration } from '../src/stats'
import { makeRecord } from './helpers'

describe('履歴の統計', () => {
  it('0件でも安全に計算できる', () => {
    expect(calculateStats([])).toEqual({ total: 0, acted: 0, onHold: 0, noIssue: 0, averageElapsedMs: null })
  })

  it('ステータス・結果・平均着手時間を正しく数える', () => {
    const records = [
      makeRecord({ id: '1', elapsedMs: 10 * 60_000, result: 'noIssue' }),
      makeRecord({ id: '2', elapsedMs: 20 * 60_000, result: 'criticized' }),
      makeRecord({ id: '3', status: 'onHold', completedAt: null, elapsedMs: null, result: null, holdReason: '必要な資料待ち' }),
    ]
    expect(calculateStats(records)).toEqual({ total: 3, acted: 2, onHold: 1, noIssue: 1, averageElapsedMs: 15 * 60_000 })
  })

  it('時間を日本語で読みやすく整形する', () => {
    expect(formatDuration(8 * 60_000)).toBe('8分')
    expect(formatDuration(75 * 60_000)).toBe('1時間15分')
    expect(formatDuration((2 * 24 + 3) * 60 * 60_000)).toBe('2日3時間')
  })
})
