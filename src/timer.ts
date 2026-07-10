import type { ActiveTimer } from './types'

export const TIMER_DURATION_MS = 5 * 60 * 1000

export function startTimer(now = Date.now(), durationMs = TIMER_DURATION_MS): ActiveTimer {
  return {
    startedAt: new Date(now).toISOString(),
    endsAt: new Date(now + durationMs).toISOString(),
  }
}

export function remainingMs(timer: ActiveTimer, now = Date.now()): number {
  return Math.max(0, new Date(timer.endsAt).getTime() - now)
}

export function formatCountdown(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const minutesPart = Math.floor(seconds / 60).toString().padStart(2, '0')
  const secondsPart = (seconds % 60).toString().padStart(2, '0')
  return `${minutesPart}:${secondsPart}`
}
