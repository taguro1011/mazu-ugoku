import { describe, expect, it } from 'vitest'
import { formatCountdown, remainingMs, startTimer, TIMER_DURATION_MS } from '../src/timer'

describe('5分タイマー', () => {
  it('終了時刻を5分後に設定する', () => {
    const timer = startTimer(1_000)
    expect(new Date(timer.endsAt).getTime()).toBe(1_000 + TIMER_DURATION_MS)
  })

  it('現在時刻から残り時間を復元する', () => {
    const timer = startTimer(10_000)
    expect(remainingMs(timer, 11_000)).toBe(TIMER_DURATION_MS - 1_000)
  })

  it('終了後の残り時間は0になる', () => {
    const timer = startTimer(0, 1_000)
    expect(remainingMs(timer, 2_000)).toBe(0)
  })

  it('カウントダウンを読みやすく整形する', () => {
    expect(formatCountdown(299_001)).toBe('05:00')
    expect(formatCountdown(298_999)).toBe('04:59')
    expect(formatCountdown(0)).toBe('00:00')
  })
})
