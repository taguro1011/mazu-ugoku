import { backupFilename, createBackup, mergeRecords, validateBackupText } from './backup'
import { calculateStats, formatDuration } from './stats'
import { createInitialData, loadData, makeId, saveData } from './storage'
import { formatCountdown, remainingMs, startTimer } from './timer'
import { emptyDraft, type ActionRecord, type HoldReason, type Result } from './types'

type View = 'input' | 'action' | 'reflection' | 'history'

const resultLabels: Record<Result, string> = {
  criticized: '指摘された',
  noIssue: '問題にならなかった',
  unknown: 'まだ分からない',
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[character] ?? character)
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function contactTemplate(stoppedThing: string): string {
  const subject = stoppedThing.trim() || 'こちらの件'
  return `お疲れ様です。\n\n${subject}について、対応をお願いできますでしょうか。\n\n対応が遅くなってしまい申し訳ありません。\n早めに進めたく、ご確認をお願いいたします。`
}

export function startApp(root: HTMLDivElement | null): void {
  if (!root) return
  const appRoot = root

  const loaded = loadData()
  let data = loaded.data
  let warning = loaded.warning
  let view: View = data.activeTimer ? 'action' : 'input'
  let inputError = ''
  let pendingReflectionId: string | null = null
  let reflectionSaved = false
  let timerInterval: number | null = null

  function persist(): boolean {
    const error = saveData(data)
    if (error) {
      warning = error
      return false
    }
    return true
  }

  function navigate(next: View): void {
    view = next
    render()
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function toast(message: string): void {
    const toastElement = document.querySelector<HTMLElement>('#toast')
    if (!toastElement) return
    toastElement.textContent = message
    toastElement.hidden = false
    window.setTimeout(() => {
      toastElement.hidden = true
    }, 1800)
  }

  function header(): string {
    return `<header class="app-header">
      <img src="${import.meta.env.BASE_URL}icons/icon-192.png" alt="0秒着手のアイコン" width="44" height="44" />
      <div><p class="eyebrow">行動支援</p><p class="brand">0秒着手</p></div>
    </header>`
  }

  function nav(): string {
    const startActive = view !== 'history'
    return `<nav class="bottom-nav" aria-label="メインナビゲーション">
      <button type="button" data-nav="start" class="nav-button ${startActive ? 'active' : ''}" ${startActive ? 'aria-current="page"' : ''}>
        <span aria-hidden="true">▶</span><span>着手</span>
      </button>
      <button type="button" data-nav="history" class="nav-button ${view === 'history' ? 'active' : ''}" ${view === 'history' ? 'aria-current="page"' : ''}>
        <span aria-hidden="true">▤</span><span>履歴</span>
      </button>
    </nav>`
  }

  function inputPage(): string {
    const draft = data.currentDraft
    return `<section class="page input-page" aria-labelledby="input-title">
      <div class="hero compact">
        <p class="eyebrow">考え切る前に、ひとつ動く</p>
        <h1 id="input-title">0秒着手</h1>
        <p>止まっていることを整理して、最初の行動を決めます。</p>
      </div>
      ${inputError ? `<div class="error-banner" role="alert">${escapeHtml(inputError)}</div>` : ''}
      <form id="input-form" novalidate>
        <label class="field"><span>何が止まっている？ <em>必須</em></span>
          <textarea id="stoppedThing" rows="3" required placeholder="例：取引申込書の押印依頼">${escapeHtml(draft.stoppedThing)}</textarea>
        </label>
        <label class="field"><span>何を言われるのが怖い？ <small>任意</small></span>
          <textarea id="fear" rows="3" placeholder="例：クレジットカードにするのでは、と指摘されること">${escapeHtml(draft.fear)}</textarea>
        </label>
        <label class="field"><span>遅れると誰に影響する？ <small>任意</small></span>
          <textarea id="impact" rows="3" placeholder="例：購入担当者、開発担当者、取引先">${escapeHtml(draft.impact)}</textarea>
        </label>
        <label class="field"><span>今すぐできる最小の行動は？ <em>必須</em></span>
          <textarea id="smallestAction" rows="3" required placeholder="例：社長に押印依頼を送る">${escapeHtml(draft.smallestAction)}</textarea>
        </label>
        <button class="button primary sticky-action" type="submit">最初の行動を決める</button>
      </form>
    </section>`
  }

  function actionPage(): string {
    const draft = data.currentDraft
    const timer = data.activeTimer
    const remaining = timer ? remainingMs(timer) : null
    return `<section class="page action-page" aria-labelledby="action-title">
      <div class="hero action-hero">
        <p class="eyebrow">0秒着手</p>
        <h1 id="action-title">早く動けば、<br />早く修正できる。</h1>
      </div>
      <article class="card muted-card"><p class="card-label">止まっていること</p><p>${escapeHtml(draft.stoppedThing)}</p></article>
      <article class="card action-card"><p class="card-label">今すぐできる最小の行動</p><p>${escapeHtml(draft.smallestAction)}</p></article>
      ${draft.fear || draft.impact ? `<div class="support-info">
        ${draft.fear ? `<p><strong>怖いこと</strong>${escapeHtml(draft.fear)}</p>` : ''}
        ${draft.impact ? `<p><strong>影響する人</strong>${escapeHtml(draft.impact)}</p>` : ''}
      </div>` : ''}
      <div class="action-controls">
        ${timer ? `<div class="timer-panel" aria-live="polite">
          <p class="timer-label">5分だけ着手中</p>
          <p class="timer" id="timer-display">あと ${formatCountdown(remaining ?? 0)}</p>
          <p id="timer-finished" class="timer-finished" ${remaining ? 'hidden' : ''}>5分経ちました。続けるか、行動完了を記録しましょう。</p>
        </div>` : `<button id="start-timer" class="button primary" type="button">5分だけ着手する</button>`}
        <button id="complete-action" class="button success" type="button">行動した</button>
        <button id="make-message" class="button secondary" type="button">連絡文を作る</button>
        <button id="hold-action" class="button text-button" type="button">いったん保留する</button>
        <button id="edit-input" class="button text-button" type="button">入力を見直す</button>
      </div>
    </section>`
  }

  function reflectionPage(): string {
    const record = data.records.find((item) => item.id === pendingReflectionId)
    if (!record) return inputPage()
    if (reflectionSaved) {
      return `<section class="page completion-page" aria-labelledby="saved-title">
        <div class="completion-mark" aria-hidden="true">✓</div>
        <h1 id="saved-title">記録しました。</h1>
        <p>次も早めに動けます。</p>
        <div class="stack"><button id="new-entry" class="button primary">新しく登録する</button><button id="view-history" class="button secondary">履歴を見る</button></div>
      </section>`
    }
    const selected = record.result ?? 'unknown'
    return `<section class="page reflection-page" aria-labelledby="reflection-title">
      <div class="completion-mark" aria-hidden="true">✓</div>
      <h1 id="reflection-title">行動できました。</h1>
      <p class="lead">想像と実際を、短く見比べておきましょう。</p>
      <form id="reflection-form">
        <fieldset class="choice-group"><legend>実際の結果</legend>
          ${(['criticized', 'noIssue', 'unknown'] as Result[]).map((result) => `<label class="choice"><input type="radio" name="result" value="${result}" ${selected === result ? 'checked' : ''} /><span>${resultLabels[result]}</span></label>`).join('')}
        </fieldset>
        <label class="field"><span>実際はどうだった？ <small>任意</small></span>
          <textarea id="reflectionMemo" rows="4" placeholder="例：すぐに対応してもらえた。想像していたような指摘はなかった。">${escapeHtml(record.reflectionMemo)}</textarea>
        </label>
        <button class="button primary" type="submit">振り返りを保存</button>
      </form>
    </section>`
  }

  function recordCard(record: ActionRecord): string {
    const status = record.status === 'acted' ? '行動した' : '保留中'
    const result = record.result ? resultLabels[record.result] : '—'
    return `<button class="record-card" type="button" data-record-id="${escapeHtml(record.id)}" aria-label="${escapeHtml(record.stoppedThing)}の詳細を開く">
      <span class="record-top"><span class="status ${record.status}">${status}</span><time>${formatDate(record.createdAt)}</time></span>
      <strong>${escapeHtml(record.stoppedThing)}</strong>
      <span class="record-action">${escapeHtml(record.smallestAction)}</span>
      <span class="record-result">結果：${result}</span>
    </button>`
  }

  function historyPage(): string {
    const stats = calculateStats(data.records)
    const sorted = [...data.records].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return `<section class="page history-page" aria-labelledby="history-title">
      <div class="section-heading"><div><p class="eyebrow">積み重ね</p><h1 id="history-title">履歴</h1></div><span class="count-pill">${stats.total}件</span></div>
      <div class="stats-grid" aria-label="行動の統計">
        <article><strong>${stats.total}</strong><span>登録件数</span></article>
        <article><strong>${stats.acted}</strong><span>行動した</span></article>
        <article><strong>${stats.onHold}</strong><span>保留中</span></article>
        <article><strong>${stats.noIssue}</strong><span>問題なし</span></article>
        <article class="wide"><strong>${formatDuration(stats.averageElapsedMs)}</strong><span>平均着手時間</span></article>
      </div>
      <h2 class="subheading">記録一覧</h2>
      <div class="record-list">${sorted.length ? sorted.map(recordCard).join('') : `<div class="empty-state"><span aria-hidden="true">▶</span><p>まだ記録はありません。<br />止まっていることを1件登録してみましょう。</p><button id="empty-start" class="button secondary">着手する</button></div>`}</div>
      <section class="data-tools" aria-labelledby="data-title">
        <h2 id="data-title">バックアップ</h2>
        <p>記録はこの端末だけに保存されています。ときどき書き出しておくと安心です。</p>
        <button id="export-backup" class="button secondary" type="button">バックアップを書き出す</button>
        <label class="button secondary file-button">バックアップを読み込む<input id="import-backup" type="file" accept="application/json,.json" /></label>
        ${data.records.length ? `<button id="delete-all" class="danger-link" type="button">すべての記録を削除</button>` : ''}
      </section>
    </section>`
  }

  function render(): void {
    if (timerInterval !== null) window.clearInterval(timerInterval)
    timerInterval = null
    const content = view === 'input' ? inputPage() : view === 'action' ? actionPage() : view === 'reflection' ? reflectionPage() : historyPage()
    appRoot.innerHTML = `<div class="app-shell">${header()}${warning ? `<div class="warning-banner" role="status">${escapeHtml(warning)}<button id="close-warning" aria-label="メッセージを閉じる">×</button></div>` : ''}<main>${content}</main>${nav()}<div id="modal-root"></div><div id="toast" class="toast" role="status" hidden></div></div>`
    bindCommon()
    if (view === 'input') bindInput()
    if (view === 'action') bindAction()
    if (view === 'reflection') bindReflection()
    if (view === 'history') bindHistory()
  }

  function bindCommon(): void {
    document.querySelector('[data-nav="start"]')?.addEventListener('click', () => {
      const draft = data.currentDraft
      navigate(draft.createdAt && draft.stoppedThing && draft.smallestAction ? 'action' : 'input')
    })
    document.querySelector('[data-nav="history"]')?.addEventListener('click', () => navigate('history'))
    document.querySelector('#close-warning')?.addEventListener('click', () => {
      warning = null
      render()
    })
  }

  function bindInput(): void {
    const fields = ['stoppedThing', 'fear', 'impact', 'smallestAction'] as const
    for (const field of fields) {
      document.querySelector<HTMLTextAreaElement>(`#${field}`)?.addEventListener('input', (event) => {
        data.currentDraft[field] = (event.currentTarget as HTMLTextAreaElement).value
        persist()
      })
    }
    document.querySelector<HTMLFormElement>('#input-form')?.addEventListener('submit', (event) => {
      event.preventDefault()
      const stopped = data.currentDraft.stoppedThing.trim()
      const action = data.currentDraft.smallestAction.trim()
      if (!stopped || !action) {
        inputError = !stopped && !action ? '「何が止まっている？」と「今すぐできる最小の行動は？」を入力してください。' : !stopped ? '「何が止まっている？」を入力してください。' : '「今すぐできる最小の行動は？」を入力してください。'
        render()
        document.querySelector<HTMLElement>(!stopped ? '#stoppedThing' : '#smallestAction')?.focus()
        return
      }
      inputError = ''
      data.currentDraft.stoppedThing = stopped
      data.currentDraft.smallestAction = action
      data.currentDraft.fear = data.currentDraft.fear.trim()
      data.currentDraft.impact = data.currentDraft.impact.trim()
      data.currentDraft.createdAt ??= new Date().toISOString()
      persist()
      navigate('action')
    })
  }

  function updateTimer(): void {
    const timer = data.activeTimer
    if (!timer) return
    const left = remainingMs(timer)
    const display = document.querySelector('#timer-display')
    if (display) display.textContent = `あと ${formatCountdown(left)}`
    const finished = document.querySelector<HTMLElement>('#timer-finished')
    if (finished) finished.hidden = left > 0
    if (left === 0 && timerInterval !== null) {
      window.clearInterval(timerInterval)
      timerInterval = null
    }
  }

  function bindAction(): void {
    if (!data.currentDraft.createdAt || !data.currentDraft.stoppedThing || !data.currentDraft.smallestAction) {
      view = 'input'
      render()
      return
    }
    if (data.activeTimer) {
      updateTimer()
      if (remainingMs(data.activeTimer) > 0) timerInterval = window.setInterval(updateTimer, 500)
    }
    document.querySelector('#start-timer')?.addEventListener('click', () => {
      data.activeTimer = startTimer()
      persist()
      render()
    })
    document.querySelector('#edit-input')?.addEventListener('click', () => navigate('input'))
    document.querySelector('#make-message')?.addEventListener('click', showMessageDialog)
    document.querySelector('#hold-action')?.addEventListener('click', showHoldDialog)
    document.querySelector('#complete-action')?.addEventListener('click', completeAction)
  }

  function completeAction(): void {
    const now = new Date()
    const draft = data.currentDraft
    if (!draft.createdAt) return
    const record: ActionRecord = {
      ...draft,
      id: makeId(),
      createdAt: draft.createdAt,
      completedAt: now.toISOString(),
      timerStartedAt: data.activeTimer?.startedAt ?? null,
      elapsedMs: Math.max(0, now.getTime() - new Date(draft.createdAt).getTime()),
      timerUsed: data.activeTimer !== null,
      status: 'acted',
      result: 'unknown',
      reflectionMemo: '',
      holdReason: null,
      holdMemo: '',
    }
    data.records.push(record)
    data.currentDraft = emptyDraft()
    data.activeTimer = null
    pendingReflectionId = record.id
    reflectionSaved = false
    persist()
    navigate('reflection')
  }

  function showMessageDialog(): void {
    const modalRoot = document.querySelector<HTMLElement>('#modal-root')
    if (!modalRoot) return
    modalRoot.innerHTML = `<dialog class="dialog" aria-labelledby="message-title"><div class="dialog-body">
      <div class="dialog-heading"><h2 id="message-title">連絡文を作る</h2><button class="icon-button" data-close aria-label="閉じる">×</button></div>
      <label class="field"><span>必要に合わせて編集できます</span><textarea id="message-text" rows="9"></textarea></label>
      <div class="dialog-actions"><button id="copy-message" class="button primary">コピーする</button><button class="button secondary" data-close>閉じる</button></div>
    </div></dialog>`
    const dialog = modalRoot.querySelector<HTMLDialogElement>('dialog')
    const textarea = modalRoot.querySelector<HTMLTextAreaElement>('#message-text')
    if (textarea) textarea.value = contactTemplate(data.currentDraft.stoppedThing)
    dialog?.showModal()
    modalRoot.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => dialog?.close()))
    modalRoot.querySelector('#copy-message')?.addEventListener('click', async () => {
      if (!textarea) return
      try {
        await navigator.clipboard.writeText(textarea.value)
        toast('コピーしました')
      } catch {
        textarea.select()
        const copied = document.execCommand('copy')
        toast(copied ? 'コピーしました' : 'コピーできませんでした。文章を選択してコピーしてください。')
      }
    })
  }

  function showHoldDialog(): void {
    const reasons: HoldReason[] = ['他の人の回答待ち', '必要な資料待ち', '優先度が低い', '体調上の理由', 'その他']
    const modalRoot = document.querySelector<HTMLElement>('#modal-root')
    if (!modalRoot) return
    modalRoot.innerHTML = `<dialog class="dialog" aria-labelledby="hold-title"><form id="hold-form" class="dialog-body">
      <div class="dialog-heading"><h2 id="hold-title">いったん保留する</h2><button type="button" class="icon-button" data-close aria-label="閉じる">×</button></div>
      <fieldset class="choice-group"><legend>保留の理由</legend>${reasons.map((reason, index) => `<label class="choice"><input type="radio" name="holdReason" value="${reason}" ${index === 0 ? 'checked' : ''} /><span>${reason}</span></label>`).join('')}</fieldset>
      <label class="field"><span>保留メモ <small>任意</small></span><textarea id="holdMemo" rows="3" placeholder="待っている内容や再確認の目安など"></textarea></label>
      <div class="dialog-actions"><button class="button secondary" type="submit">保留を記録する</button><button type="button" class="button text-button" data-close>キャンセル</button></div>
    </form></dialog>`
    const dialog = modalRoot.querySelector<HTMLDialogElement>('dialog')
    dialog?.showModal()
    modalRoot.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => dialog?.close()))
    modalRoot.querySelector<HTMLFormElement>('#hold-form')?.addEventListener('submit', (event) => {
      event.preventDefault()
      const draft = data.currentDraft
      if (!draft.createdAt) return
      const form = new FormData(event.currentTarget as HTMLFormElement)
      data.records.push({
        ...draft,
        id: makeId(),
        createdAt: draft.createdAt,
        completedAt: null,
        timerStartedAt: data.activeTimer?.startedAt ?? null,
        elapsedMs: null,
        timerUsed: data.activeTimer !== null,
        status: 'onHold',
        result: null,
        reflectionMemo: '',
        holdReason: form.get('holdReason') as HoldReason,
        holdMemo: String(form.get('holdMemo') ?? '').trim(),
      })
      data.currentDraft = emptyDraft()
      data.activeTimer = null
      persist()
      navigate('history')
      toast('保留を記録しました')
    })
  }

  function bindReflection(): void {
    document.querySelector<HTMLFormElement>('#reflection-form')?.addEventListener('submit', (event) => {
      event.preventDefault()
      const record = data.records.find((item) => item.id === pendingReflectionId)
      if (!record) return
      const form = new FormData(event.currentTarget as HTMLFormElement)
      record.result = (form.get('result') as Result | null) ?? 'unknown'
      record.reflectionMemo = String(form.get('reflectionMemo') ?? '').trim()
      reflectionSaved = true
      persist()
      render()
    })
    document.querySelector('#new-entry')?.addEventListener('click', () => {
      pendingReflectionId = null
      reflectionSaved = false
      navigate('input')
    })
    document.querySelector('#view-history')?.addEventListener('click', () => navigate('history'))
  }

  function showRecordDetail(record: ActionRecord): void {
    const modalRoot = document.querySelector<HTMLElement>('#modal-root')
    if (!modalRoot) return
    const details: Array<[string, string]> = [
      ['止まっていたこと', record.stoppedThing],
      ['最小の行動', record.smallestAction],
      ['怖かったこと', record.fear || '—'],
      ['影響する人', record.impact || '—'],
      ['登録日時', formatDate(record.createdAt)],
      ['タイマー開始', formatDate(record.timerStartedAt)],
      ['行動完了日時', formatDate(record.completedAt)],
      ['登録から完了まで', formatDuration(record.elapsedMs)],
      ['タイマー', record.timerUsed ? '使用した' : '使用していない'],
      ['ステータス', record.status === 'acted' ? '行動した' : '保留中'],
      ['結果', record.result ? resultLabels[record.result] : '—'],
      ['振り返りメモ', record.reflectionMemo || '—'],
      ['保留理由', record.holdReason || '—'],
      ['保留メモ', record.holdMemo || '—'],
    ]
    modalRoot.innerHTML = `<dialog class="dialog detail-dialog" aria-labelledby="detail-title"><div class="dialog-body">
      <div class="dialog-heading"><h2 id="detail-title">記録の詳細</h2><button class="icon-button" data-close aria-label="閉じる">×</button></div>
      <dl class="detail-list">${details.map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl>
      <button id="delete-record" class="danger-button" type="button">この記録を削除</button>
      <button class="button secondary" data-close type="button">閉じる</button>
    </div></dialog>`
    const dialog = modalRoot.querySelector<HTMLDialogElement>('dialog')
    dialog?.showModal()
    modalRoot.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => dialog?.close()))
    modalRoot.querySelector('#delete-record')?.addEventListener('click', () => {
      if (!window.confirm('この記録を削除しますか？')) return
      data.records = data.records.filter((item) => item.id !== record.id)
      persist()
      dialog?.close()
      render()
      toast('記録を削除しました')
    })
  }

  function exportBackup(): void {
    const backup = createBackup(data.records)
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = backupFilename()
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function showRestoreDialog(records: ActionRecord[]): void {
    const modalRoot = document.querySelector<HTMLElement>('#modal-root')
    if (!modalRoot) return
    modalRoot.innerHTML = `<dialog class="dialog" aria-labelledby="restore-title"><div class="dialog-body">
      <div class="dialog-heading"><h2 id="restore-title">バックアップを読み込む</h2><button class="icon-button" data-cancel aria-label="閉じる">×</button></div>
      <p>${records.length}件の記録が見つかりました。読み込み方法を選んでください。</p>
      <div class="dialog-actions"><button id="restore-add" class="button primary">現在の記録に追加する</button><button id="restore-replace" class="button secondary">現在の記録を置き換える</button><button class="button text-button" data-cancel>キャンセル</button></div>
    </div></dialog>`
    const dialog = modalRoot.querySelector<HTMLDialogElement>('dialog')
    dialog?.showModal()
    modalRoot.querySelectorAll('[data-cancel]').forEach((button) => button.addEventListener('click', () => dialog?.close()))
    modalRoot.querySelector('#restore-add')?.addEventListener('click', () => {
      data.records = mergeRecords(data.records, records)
      persist()
      dialog?.close()
      render()
      toast('バックアップを追加しました')
    })
    modalRoot.querySelector('#restore-replace')?.addEventListener('click', () => {
      if (!window.confirm('現在の記録を置き換えます。既存の記録は失われます。よろしいですか？')) return
      data.records = [...records]
      persist()
      dialog?.close()
      render()
      toast('バックアップで置き換えました')
    })
  }

  function bindHistory(): void {
    document.querySelector('#empty-start')?.addEventListener('click', () => navigate('input'))
    document.querySelectorAll<HTMLElement>('[data-record-id]').forEach((element) => element.addEventListener('click', () => {
      const record = data.records.find((item) => item.id === element.dataset.recordId)
      if (record) showRecordDetail(record)
    }))
    document.querySelector('#export-backup')?.addEventListener('click', exportBackup)
    document.querySelector<HTMLInputElement>('#import-backup')?.addEventListener('change', async (event) => {
      const input = event.currentTarget as HTMLInputElement
      const file = input.files?.[0]
      if (!file) return
      try {
        const validation = validateBackupText(await file.text())
        if (!validation.ok) {
          warning = validation.message
          render()
          return
        }
        showRestoreDialog(validation.data.records)
      } catch {
        warning = 'ファイルを読み込めませんでした。別のバックアップを選んでください。'
        render()
      } finally {
        input.value = ''
      }
    })
    document.querySelector('#delete-all')?.addEventListener('click', () => {
      if (!window.confirm('すべての記録を削除します。この操作は取り消せません。')) return
      if (!window.confirm('本当にすべて削除しますか？')) return
      data = createInitialData()
      persist()
      render()
      toast('すべての記録を削除しました')
    })
  }

  render()
}
