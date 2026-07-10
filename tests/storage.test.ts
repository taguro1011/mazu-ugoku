import { describe, expect, it } from 'vitest'
import { createInitialData, loadData, saveData, STORAGE_KEY, validateAppData } from '../src/storage'
import { makeRecord } from './helpers'

describe('端末内保存', () => {
  it('データがない場合は初期状態を返す', () => {
    const result = loadData({ getItem: () => null })
    expect(result.data).toEqual(createInitialData())
    expect(result.warning).toBeNull()
  })

  it('壊れたJSONでも初期状態で開く', () => {
    const result = loadData({ getItem: () => '{broken' })
    expect(result.data.records).toEqual([])
    expect(result.warning).toContain('読み込めなかった')
  })

  it('形式が異なる保存データを拒否する', () => {
    expect(validateAppData({ schemaVersion: 1, records: '不正' })).toBeNull()
  })

  it('保存して再読み込みできる', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value) },
    }
    const data = createInitialData()
    data.records.push(makeRecord())
    expect(saveData(data, storage)).toBeNull()
    expect(values.has(STORAGE_KEY)).toBe(true)
    expect(loadData(storage).data.records).toHaveLength(1)
  })
})
