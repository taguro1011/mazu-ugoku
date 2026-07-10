import { describe, expect, it } from 'vitest'
import { backupFilename, createBackup, mergeRecords, validateBackupText } from '../src/backup'
import { makeRecord } from './helpers'

describe('バックアップと復元', () => {
  it('日付入りのファイル名を作る', () => {
    expect(backupFilename(new Date(2026, 6, 10))).toBe('zero-second-start-backup-2026-07-10.json')
  })

  it('書き出したJSONを検証して読み込める', () => {
    const backup = createBackup([makeRecord()], new Date('2026-07-10T01:00:00.000Z'))
    const result = validateBackupText(JSON.stringify(backup))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.records).toHaveLength(1)
  })

  it('空ファイル、不正JSON、未対応バージョンを区別して拒否する', () => {
    expect(validateBackupText(' ').ok).toBe(false)
    expect(validateBackupText('{oops').ok).toBe(false)
    expect(validateBackupText(JSON.stringify({ schemaVersion: 999, exportedAt: '', records: [] })).ok).toBe(false)
  })

  it('不正な記録を拒否する', () => {
    const result = validateBackupText(JSON.stringify({ schemaVersion: 1, exportedAt: new Date().toISOString(), records: [{}] }))
    expect(result.ok).toBe(false)
  })

  it('追加時は同じIDを重複させない', () => {
    const oldRecord = makeRecord({ id: 'same', reflectionMemo: '古い' })
    const newRecord = makeRecord({ id: 'same', reflectionMemo: '新しい' })
    const added = makeRecord({ id: 'added', createdAt: '2026-07-11T00:00:00.000Z' })
    const result = mergeRecords([oldRecord], [newRecord, added])
    expect(result).toHaveLength(2)
    expect(result.find((record) => record.id === 'same')?.reflectionMemo).toBe('新しい')
  })
})
