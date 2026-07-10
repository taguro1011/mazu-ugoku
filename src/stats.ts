import type { ActionRecord } from './types'

export interface Stats {
  total: number
  acted: number
  onHold: number
  noIssue: number
  averageElapsedMs: number | null
}

export function calculateStats(records: ActionRecord[]): Stats {
  const completed = records.filter((record) => record.status === 'acted' && record.elapsedMs !== null)
  const elapsedTotal = completed.reduce((total, record) => total + (record.elapsedMs ?? 0), 0)
  return {
    total: records.length,
    acted: records.filter((record) => record.status === 'acted').length,
    onHold: records.filter((record) => record.status === 'onHold').length,
    noIssue: records.filter((record) => record.result === 'noIssue').length,
    averageElapsedMs: completed.length ? elapsedTotal / completed.length : null,
  }
}

export function formatDuration(milliseconds: number | null): string {
  if (milliseconds === null) return '—'
  const totalMinutes = Math.max(0, Math.round(milliseconds / 60_000))
  if (totalMinutes < 60) return `${totalMinutes}分`
  const totalHours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (totalHours < 24) return `${totalHours}時間${minutes ? `${minutes}分` : ''}`
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  return `${days}日${hours ? `${hours}時間` : ''}`
}
