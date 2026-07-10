import { isActionRecord } from './storage'
import { SCHEMA_VERSION, type ActionRecord, type BackupData } from './types'

export type BackupValidation =
  | { ok: true; data: BackupData }
  | { ok: false; message: string }

export function createBackup(records: ActionRecord[], now = new Date()): BackupData {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    records,
  }
}

export function backupFilename(now = new Date()): string {
  const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
  return `zero-second-start-backup-${date}.json`
}

export function validateBackupText(text: string): BackupValidation {
  if (!text.trim()) return { ok: false, message: 'ファイルが空です。別のバックアップを選んでください。' }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, message: 'JSONファイルとして読み込めませんでした。' }
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, message: 'バックアップのデータ形式が想定と異なります。' }
  const value = parsed as Record<string, unknown>
  if (!('schemaVersion' in value) || !('records' in value)) {
    return { ok: false, message: 'バックアップに必要な項目がありません。' }
  }
  if (value.schemaVersion !== SCHEMA_VERSION) {
    return { ok: false, message: 'このバージョンのバックアップには対応していません。' }
  }
  if (!Array.isArray(value.records) || !value.records.every(isActionRecord)) {
    return { ok: false, message: 'バックアップのデータ形式が想定と異なります。' }
  }
  if (typeof value.exportedAt !== 'string') {
    return { ok: false, message: 'バックアップに必要な項目がありません。' }
  }
  return { ok: true, data: value as unknown as BackupData }
}

export function mergeRecords(current: ActionRecord[], incoming: ActionRecord[]): ActionRecord[] {
  const byId = new Map(current.map((record) => [record.id, record]))
  for (const record of incoming) byId.set(record.id, record)
  return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
