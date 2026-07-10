import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const projectRoot = resolve(import.meta.dirname, '..')

describe('PWA構成', () => {
  it('manifestの表示名と起動設定が正しい', () => {
    const manifest = JSON.parse(readFileSync(resolve(projectRoot, 'public/manifest.webmanifest'), 'utf8')) as Record<string, unknown>
    expect(manifest.name).toBe('0秒着手')
    expect(manifest.short_name).toBe('0秒着手')
    expect(manifest.lang).toBe('ja')
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('./')
  })

  it('必要なアイコンが存在する', () => {
    for (const name of ['apple-touch-icon.png', 'favicon-32.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) {
      expect(existsSync(resolve(projectRoot, 'public/icons', name)), name).toBe(true)
    }
  })

  it('iPhone向けメタタグと統一したタイトルがある', () => {
    const html = readFileSync(resolve(projectRoot, 'index.html'), 'utf8')
    expect(html).toContain('<title>0秒着手</title>')
    expect(html).toContain('apple-mobile-web-app-capable')
    expect(html).toContain('apple-mobile-web-app-title" content="0秒着手')
    expect(html).toContain('viewport-fit=cover')
  })

  it('Service Worker登録とバージョン付きキャッシュがある', () => {
    const main = readFileSync(resolve(projectRoot, 'src/main.ts'), 'utf8')
    const worker = readFileSync(resolve(projectRoot, 'public/sw.js'), 'utf8')
    expect(main).toContain('serviceWorker.register')
    expect(worker).toMatch(/CACHE_NAME = 'zero-second-start-v\d+'/)
  })
})
